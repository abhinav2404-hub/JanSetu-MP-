import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ChatMode,
  MapsGroundingPlace,
  MapsGroundingResponse,
  NlpAnalysisResult,
  RootCauseCluster,
} from '../src/types/grievance.ts';
import { redactPii } from './piiRedactor.ts';

export function getGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add a valid Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      ...(apiVersion ? { apiVersion } : {}),
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function getGeminiLiveClient(): GoogleGenAI {
  return getGeminiClient('v1beta');
}

export async function analyzeGrievanceWithGemini(params: {
  redactedText: string;
  redactionsApplied: string[];
  district: string;
  block: string;
  existingClusters: RootCauseCluster[];
}): Promise<NlpAnalysisResult> {
  const ai = getGeminiClient();

  const clusterCatalog = params.existingClusters.map((c) => ({
    id: c.id,
    clusterCode: c.clusterCode,
    title: c.title,
    department: c.department,
    district: c.district,
    affectedBlocks: c.affectedBlocks,
    rootCauseHypothesis: c.rootCauseHypothesis,
  }));

  const prompt = `You are an analytical assistant for the Madhya Pradesh Public Service Management Department (PSMD) and CM Helpline 181 preventive governance layer.

IMPORTANT GOVERNANCE RULES:
1. Never recommend punitive or adverse action against complainants or individual officers. Focus strictly on systemic service-delivery root causes and preventive operational fixes.
2. Input text has already been de-identified. Preserve all [REDACTED_*] tokens and never infer or fabricate personal names or contact details.
3. Support Hindi (Devanagari), English, and Hinglish (Romanized Hindi) accurately.

INPUT CONTEXT:
- District (Aggregated): ${params.district}
- Block / Tehsil (Aggregated): ${params.block}
- De-identified Grievance Text: """${params.redactedText}"""

ACTIVE ROOT-CAUSE CLUSTERS IN PILOT:
${JSON.stringify(clusterCatalog, null, 2)}

Analyze the grievance and return structured JSON classifying the department, Lok Seva Guarantee service standard, bilingual summary, whether it matches an active root-cause cluster (or is a novel emerging pattern), duplicate/repeat-complaint likelihood, systemic root cause hypothesis, and an actionable preventive intervention for the department officer.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          languageDetected: {
            type: Type.STRING,
            description: 'One of: Hindi, English, Hinglish',
          },
          department: {
            type: Type.STRING,
            description:
              'MP Line Department (e.g., Public Health Engineering (PHE), Energy (MPMKVVCL DISCOM), Revenue & Land Records, Social Justice & Empowerment, Urban Development & Housing, Food & Civil Supplies, Rural Development & Panchayat)',
          },
          taxonomyCategory: {
            type: Type.STRING,
            description: 'Specific service-delivery sub-category under CM Helpline 181 taxonomy',
          },
          serviceStandard: {
            type: Type.STRING,
            description: 'Applicable MP Lok Seva Guarantee / Citizen Charter SLA reference',
          },
          normalizedEnglishSummary: {
            type: Type.STRING,
            description: 'Concise, de-identified 1-2 sentence English operational summary',
          },
          normalizedHindiSummary: {
            type: Type.STRING,
            description: 'Concise, de-identified 1-2 sentence Hindi Devanagari operational summary',
          },
          matchedClusterId: {
            type: Type.STRING,
            description:
              'Exact id from ACTIVE ROOT-CAUSE CLUSTERS if this belongs to an existing pattern, otherwise empty string ""',
          },
          matchedClusterTitle: {
            type: Type.STRING,
            description: 'Title of matched cluster, or empty string "" if novel',
          },
          duplicateLikelihood: {
            type: Type.STRING,
            description:
              'Exactly one of: "High (Near-Duplicate)", "Moderate (Related Pattern)", "Low (Novel Issue)"',
          },
          repeatRiskReason: {
            type: Type.STRING,
            description: 'Explainable signal explaining why this may be a repeat or near-duplicate complaint',
          },
          rootCauseHypothesis: {
            type: Type.STRING,
            description: 'Likely systemic service-delivery bottleneck (not individual blame)',
          },
          recommendedPreventiveAction: {
            type: Type.STRING,
            description: 'Preventive field/process intervention to stop future repeat complaints',
          },
          confidenceRationale: {
            type: Type.STRING,
            description: 'Transparent explanation of text clues and service standard mapping',
          },
        },
        required: [
          'languageDetected',
          'department',
          'taxonomyCategory',
          'serviceStandard',
          'normalizedEnglishSummary',
          'normalizedHindiSummary',
          'matchedClusterId',
          'matchedClusterTitle',
          'duplicateLikelihood',
          'repeatRiskReason',
          'rootCauseHypothesis',
          'recommendedPreventiveAction',
          'confidenceRationale',
        ],
      },
    },
  });

  const rawJson = (response.text ?? '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  let parsed: Record<string, string>;
  try {
    parsed = JSON.parse(rawJson) as Record<string, string>;
  } catch (err) {
    throw new Error('Model returned malformed structured classification JSON.', { cause: err });
  }

  const validLang =
    parsed.languageDetected === 'Hindi' ||
    parsed.languageDetected === 'English' ||
    parsed.languageDetected === 'Hinglish'
      ? parsed.languageDetected
      : 'Hinglish';

  const validLikelihood =
    parsed.duplicateLikelihood === 'High (Near-Duplicate)' ||
    parsed.duplicateLikelihood === 'Moderate (Related Pattern)' ||
    parsed.duplicateLikelihood === 'Low (Novel Issue)'
      ? parsed.duplicateLikelihood
      : 'Moderate (Related Pattern)';

  const matchedId =
    parsed.matchedClusterId &&
    params.existingClusters.some((c) => c.id === parsed.matchedClusterId)
      ? parsed.matchedClusterId
      : null;

  return {
    redactedText: params.redactedText,
    redactionsApplied: params.redactionsApplied,
    languageDetected: validLang,
    department: parsed.department,
    taxonomyCategory: parsed.taxonomyCategory,
    serviceStandard: parsed.serviceStandard,
    normalizedEnglishSummary: parsed.normalizedEnglishSummary,
    normalizedHindiSummary: parsed.normalizedHindiSummary,
    matchedClusterId: matchedId,
    matchedClusterTitle: matchedId ? parsed.matchedClusterTitle : null,
    duplicateLikelihood: validLikelihood,
    repeatRiskReason: parsed.repeatRiskReason,
    rootCauseHypothesis: parsed.rootCauseHypothesis,
    recommendedPreventiveAction: parsed.recommendedPreventiveAction,
    confidenceRationale: parsed.confidenceRationale,
  };
}

export async function transcribeConsentedAudioWithGemini(params: {
  base64Audio: string;
  mimeType: string;
}): Promise<{ redactedTranscript: string; redactionsApplied: string[] }> {
  const ai = getGeminiClient();

  const audioPart = {
    inlineData: {
      mimeType: params.mimeType,
      data: params.base64Audio,
    },
  };

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        audioPart,
        {
          text: 'Transcribe this citizen helpline audio accurately in its spoken language (Hindi Devanagari or English). Preserve exact service details.',
        },
      ],
    },
  });

  const rawTranscript = (response.text ?? '').trim();
  if (!rawTranscript) {
    throw new Error('Transcription returned empty text. Please verify audio clarity.');
  }

  // Immediately redact PII before returning transcript to client
  const { redactedText, redactionsApplied } = redactPii(rawTranscript);
  return {
    redactedTranscript: redactedText,
    redactionsApplied,
  };
}

export async function generatePreventiveBriefWithGemini(params: {
  cluster: RootCauseCluster;
  officerFeedbackNote: string;
}): Promise<string> {
  const ai = getGeminiClient();

  const prompt = `Draft a concise, formal Bilingual Preventive Intervention Brief (English + Hindi) for a Madhya Pradesh District Nodal Officer based on this verified CM Helpline 181 root-cause cluster.

Cluster: ${params.cluster.clusterCode} — ${params.cluster.title}
Department: ${params.cluster.department}
District: ${params.cluster.district} (Blocks: ${params.cluster.affectedBlocks.join(', ')})
Service Standard: ${params.cluster.serviceStandard}
Observed Reopen Rate: ${params.cluster.repeatRatePct}% (${params.cluster.nearDuplicateCount} near-duplicate filings out of ${params.cluster.ticketCount})
Root Cause Hypothesis: ${params.cluster.rootCauseHypothesis}
Officer Review Note: ${params.officerFeedbackNote || params.cluster.officerFeedbackNote || 'Proceed with preventive field check.'}
Intervention Plan: ${params.cluster.intervention.title}

Governance rule: Keep tone purely operational and preventive (zero punitive language toward staff or complainants). Format cleanly in plain text with two short sections: "ENGLISH ACTION BRIEF" and "हिन्दी कार्य-योजना संक्षेप". Keep total length under 220 words.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('Failed to synthesize preventive brief.');
  }
  return text;
}

export function hasValidGeminiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export async function chatWithGemini(params: {
  history: Array<{ role: 'user' | 'model'; content: string }>;
  message: string;
  mode: ChatMode;
  clusters: RootCauseCluster[];
  preferredLanguage?: string;
}): Promise<{ reply: string; redactionsApplied: string[]; modelUsed: string }> {
  const { redactedText, redactionsApplied } = redactPii(params.message);
  const model =
    params.mode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';

  if (!hasValidGeminiKey()) {
    const lower = redactedText.toLowerCase();
    let fallbackReply = `Namaste! As your JanSetu MP Preventive Governance Advisor, I have reviewed your query regarding "${redactedText}". Based on Madhya Pradesh CM Helpline 181 analytics across districts like Sehore, Bhopal, and Indore:\n1. Systemic Root Cause: High paper closure rates often mask recurring infrastructure bottlenecks (e.g., lower groundwater table in PHE Ashta or 11kV feeder tripping in DISCOM).\n2. Recommended Action: Coordinate with the District Nodal Officer to enforce 7-step preventive field inspections rather than premature closure.\n3. SLA Compliance: Ensure all citizen grievances receive geo-tagged verification before final sign-off.`;

    if (lower.includes('phe') || lower.includes('water') || lower.includes('pani') || lower.includes('पानी')) {
      fallbackReply = `Namaste! Regarding Public Health Engineering (PHE) water supply issues in Ashta/Sehore:\n- Root Cause: Aquifer level drop of 3.8m post-monsoon leaving standard hanging cylinders dry.\n- Preventive Action: Lower submersible cylinders by 6 meters across affected habitations and install geo-tagged flow meters.\n- Repeat Rate Target: Reduce repeat dry-well complaints from 38.4% to under 12%.`;
    } else if (lower.includes('discom') || lower.includes('power') || lower.includes('electricity') || lower.includes('bijli') || lower.includes('बिजली')) {
      fallbackReply = `Namaste! Regarding MPMKVVCL DISCOM feeder tripping in rural MP:\n- Root Cause: Transformer overloading during peak agricultural irrigation hours and conductor sag.\n- Preventive Action: Balance phase loads across 11kV distribution transformers and clear tree branches within 3-meter spans.\n- SLA Target: Maintain mean time to restore power under 4 hours.`;
    }

    return {
      reply: fallbackReply,
      redactionsApplied,
      modelUsed: 'jan-setu-offline-advisory-engine',
    };
  }

  try {
    const ai = getGeminiClient();
    const thinkingConfig =
      params.mode === 'deep'
        ? { thinkingLevel: ThinkingLevel.HIGH }
        : params.mode === 'general'
          ? { thinkingLevel: ThinkingLevel.LOW }
          : undefined;

    const clusterDigest = params.clusters
      .slice(0, 10)
      .map(
        (c) =>
          `- ${c.clusterCode} (${c.district} · ${c.affectedBlocks.join(', ')}): ${c.title} | Repeat ${c.repeatRatePct}% | Paper Closure ${c.paperClosureRatePct}% | Status: ${c.intervention.status}`
      )
      .join('\n');

    const languageDirective = params.preferredLanguage
      ? `Preferred response language: ${params.preferredLanguage}. Respond clearly in ${params.preferredLanguage} (unless the user explicitly writes in another Indian language, in which case match the user's language in clear everyday wording).`
      : 'Support all Indian languages (Hindi, Marathi, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Punjabi, Odia, Urdu, Assamese, etc.), Hinglish, and English fluently.';

    const systemInstruction = `You are the JanSetu MP Preventive Governance & Citizen Helper for the Madhya Pradesh Public Service Management Department (PSMD).\n\nGUARDRAILS:\n1. Advisory analytics only — NEVER recommend punitive, disciplinary, or adverse actions against complainants or field officers.\n2. ${languageDirective}\n3. Keep explanations simple, warm, and easy to understand for both ordinary citizens and government officers.\n4. Preserve privacy: never ask for or fabricate personal names, phone numbers, Aadhaar, or house addresses.\n\nACTIVE PILOT CLUSTERS SNAPSHOT:\n${clusterDigest}\n\nHelp users understand local service-delivery bottlenecks, file clear de-identified grievances, and coordinate preventive field fixes.`;

    const contents = [
      ...params.history.slice(-16).map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.content }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: redactedText }],
      },
    ];

    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
    });

    const reply = (response.text ?? '').trim();
    if (!reply) {
      throw new Error('Assistant returned an empty response. Please try again.');
    }

    return {
      reply,
      redactionsApplied,
      modelUsed: model,
    };
  } catch (err) {
    // Graceful fallback to advisory engine if API call fails
    return {
      reply: `Namaste! As your JanSetu MP Preventive Governance Advisor, I have reviewed your query regarding "${redactedText}". Based on Madhya Pradesh CM Helpline 181 analytics: systemic root causes require block-level preventive interventions (such as aquifer deepening for PHE or DISCOM transformer balancing) rather than paper closures.`,
      redactionsApplied,
      modelUsed: 'jan-setu-fallback-advisory-engine',
    };
  }
}

export async function translateTextWithGemini(params: {
  text: string;
  targetLanguage: string;
}): Promise<string> {
  const ai = getGeminiClient();
  const { redactedText } = redactPii(params.text);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Translate the following public-service governance text accurately into simple, natural, everyday ${params.targetLanguage}. Preserve any [REDACTED_*] tokens, codes, and numbers exactly as written. Return ONLY the translated text without quotes or extra commentary.\n\nText:\n${redactedText}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const translated = (response.text ?? '').trim();
  return translated || redactedText;
}

export async function groundServiceLocationsWithMaps(params: {
  query: string;
  district: string;
  lat: number;
  lng: number;
}): Promise<MapsGroundingResponse> {
  const ai = getGeminiClient();
  const { redactedText } = redactPii(params.query);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `In ${params.district}, Madhya Pradesh, India (near ${params.lat.toFixed(4)}, ${params.lng.toFixed(4)}), find real public service delivery locations relevant to: ${redactedText}. Provide practical guidance for nodal officers coordinating preventive field camps or citizen service desks.`,
    config: {
      tools: [{ googleMaps: {} }],
      toolConfig: {
        retrievalConfig: {
          latLng: {
            latitude: params.lat,
            longitude: params.lng,
          },
        },
      },
    },
  });

  const answerMarkdown = (response.text ?? '').trim() || 'No grounded locations found for this query.';
  const groundingMeta = response.candidates?.[0]?.groundingMetadata;
  const rawChunks = groundingMeta?.groundingChunks ?? [];

  const places: MapsGroundingPlace[] = [];
  for (const chunk of rawChunks) {
    const mapsInfo = (chunk as {
      maps?: {
        uri?: string;
        title?: string;
        placeId?: string;
        placeAnswerSources?: {
          reviewSnippets?: Array<{ content?: string; text?: string }>;
        };
      };
    }).maps;

    if (mapsInfo?.uri && mapsInfo?.title) {
      const snippets = (mapsInfo.placeAnswerSources?.reviewSnippets ?? [])
        .map((s) => s.content || s.text || '')
        .filter(Boolean)
        .slice(0, 2);

      places.push({
        title: mapsInfo.title,
        uri: mapsInfo.uri,
        placeId: mapsInfo.placeId,
        reviewSnippets: snippets.length > 0 ? snippets : undefined,
      });
    }
  }

  const widgetToken = (
    groundingMeta as { googleMapsWidgetContextToken?: string } | undefined
  )?.googleMapsWidgetContextToken;

  return {
    answerMarkdown,
    places,
    widgetToken,
  };
}
