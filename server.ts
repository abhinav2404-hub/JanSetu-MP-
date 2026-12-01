import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  ChatMode,
  InterventionStatus,
  NlpAnalysisResult,
  ReviewDecision,
} from './src/types/grievance.ts';
import {
  analyzeGrievanceWithGemini,
  chatWithGemini,
  generatePreventiveBriefWithGemini,
  groundServiceLocationsWithMaps,
  transcribeConsentedAudioWithGemini,
  translateTextWithGemini,
} from './server/geminiService.ts';
import { attachLiveWebSocket } from './server/liveBridge.ts';
import { redactPii } from './server/piiRedactor.ts';
import { createV1Router } from './server/v1Router.ts';
import {
  addAuditEntryInDb,
  appendChatTurnInDb,
  clearChatHistoryInDb,
  commitAnalyzedGrievanceInDb,
  getAuditLogsForExport,
  getChatHistoryFromDb,
  getClusterByIdFromDb,
  loadPilotStateFromDb,
  overrideClusterClassificationInDb,
  saveClusterReviewInDb,
  saveInterventionStatusInDb,
  savePreventiveMemoInDb,
} from './src/db/pilotRepo.ts';
import { getOrCreateUser } from './src/db/users.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function extractHttpStatus(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : 'Unexpected server error';
  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 503, message: msg };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
    return {
      status: 400,
      message: 'Configured Gemini API key is invalid. Please verify Settings > Secrets.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message:
        'Gemini API key permission denied. Please verify your key in Settings > Secrets.',
    };
  }
  if (msg.includes('404') || msg.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'Requested Gemini model or resource was not found.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please retry shortly.',
    };
  }
  return { status: 500, message: msg };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api/v1', createV1Router());

  // Public Google Maps browser key accessor (returns empty string if not configured)
  app.get('/api/maps/client-config', (_req, res) => {
    const mapsApiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    res.json({ mapsApiKey });
  });

  // Synchronize authenticated Firebase user into Cloud SQL users table
  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { role } = req.body ?? {};
      const synced = await getOrCreateUser(
        req.user.uid,
        req.user.email || `${req.user.uid}@psmd.mp.gov.in`,
        typeof req.user.name === 'string' ? req.user.name : null,
        typeof role === 'string' ? role : undefined
      );
      res.json({ user: synced });
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Read-only aggregated & de-identified pilot analytics state from Cloud SQL
  app.get('/api/pilot/state', async (_req, res) => {
    try {
      const state = await loadPilotStateFromDb();
      res.json(state);
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Consented Speech-to-Text + immediate PII redaction
  app.post('/api/nlp/transcribe', async (req, res) => {
    try {
      const { base64Audio, mimeType, consentConfirmed, actorRole } = req.body ?? {};
      if (consentConfirmed !== true) {
        res.status(400).json({
          error:
            'Explicit citizen verbal consent must be confirmed before speech-to-text processing.',
        });
        return;
      }
      if (
        typeof base64Audio !== 'string' ||
        base64Audio.length < 16 ||
        typeof mimeType !== 'string' ||
        !mimeType.startsWith('audio/')
      ) {
        res.status(400).json({
          error: 'Valid audio payload and audio/* MIME type are required.',
        });
        return;
      }

      const result = await transcribeConsentedAudioWithGemini({
        base64Audio,
        mimeType,
      });

      await addAuditEntryInDb({
        actorRole:
          typeof actorRole === 'string' && actorRole
            ? actorRole
            : 'Pilot Intake Desk',
        eventType: 'CONSENTED_STT',
        targetId: `AUDIO-${Date.now().toString().slice(-5)}`,
        summary: `Consented voice grievance transcribed and redacted (${result.redactionsApplied.length} PII patterns masked). Raw audio discarded.`,
        guardrailCheck:
          'Consent verified; zero audio retention; immediate PII masking enforced.',
      });

      res.json(result);
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Bilingual Hindi/English NLP classification & root-cause matching
  app.post('/api/nlp/analyze', async (req, res) => {
    try {
      const { rawText, district, block, actorRole } = req.body ?? {};
      if (typeof rawText !== 'string' || rawText.trim().length < 8) {
        res.status(400).json({
          error:
            'Please enter a grievance text of at least 8 characters in Hindi, Hinglish, or English.',
        });
        return;
      }

      const pilotState = await loadPilotStateFromDb();
      const safeDistrict =
        typeof district === 'string' &&
        pilotState.districts.some((d) => d.name === district)
          ? district
          : 'Sehore';
      const safeBlock =
        typeof block === 'string' && block.trim() ? block.trim() : 'Ashta';

      const { redactedText, redactionsApplied } = redactPii(rawText);

      const analysis = await analyzeGrievanceWithGemini({
        redactedText,
        redactionsApplied,
        district: safeDistrict,
        block: safeBlock,
        existingClusters: pilotState.clusters,
      });

      await addAuditEntryInDb({
        actorRole:
          typeof actorRole === 'string' && actorRole
            ? actorRole
            : 'Nodal Officer — PSMD',
        eventType: 'NLP_TAXONOMY_CLUSTER',
        targetId: analysis.matchedClusterId ?? 'NEW-CANDIDATE',
        summary: `Analyzed ${analysis.languageDetected} grievance in ${safeDistrict}/${safeBlock} -> ${analysis.department} (${analysis.duplicateLikelihood}).`,
        guardrailCheck:
          redactionsApplied.length > 0
            ? `PII redacted prior to model call: ${redactionsApplied.join(', ')}`
            : 'No raw PII detected; aggregated to block level only.',
      });

      res.json(analysis);
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Commit officer-confirmed grievance to Cloud SQL (Authenticated)
  app.post('/api/pilot/commit-grievance', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { analysis, district, block, actorRole } = req.body as {
        analysis?: NlpAnalysisResult;
        district?: string;
        block?: string;
        actorRole?: string;
      };

      if (!analysis || typeof analysis.redactedText !== 'string') {
        res.status(400).json({ error: 'Valid analyzed grievance result is required.' });
        return;
      }

      if (req.user) {
        await getOrCreateUser(
          req.user.uid,
          req.user.email || `${req.user.uid}@psmd.mp.gov.in`,
          typeof req.user.name === 'string' ? req.user.name : null,
          actorRole
        );
      }

      const nextState = await commitAnalyzedGrievanceInDb({
        analysis,
        district: district || 'Sehore',
        block: block || 'Ashta',
        actorRole: actorRole || 'Nodal Officer — PSMD',
        actorUid: req.user?.uid,
      });

      res.json(nextState);
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Officer review decision persistence (Authenticated)
  app.post('/api/clusters/:id/review', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const { decision, officerFeedbackNote, actorRole } = req.body ?? {};
      const validDecisions: ReviewDecision[] = [
        'accepted',
        'refined',
        'rejected',
        'pending',
      ];
      if (!validDecisions.includes(decision)) {
        res.status(400).json({ error: 'Invalid review decision.' });
        return;
      }

      const nextState = await saveClusterReviewInDb({
        clusterId: id,
        decision,
        officerFeedbackNote:
          typeof officerFeedbackNote === 'string' ? officerFeedbackNote.trim() : '',
        actorRole:
          typeof actorRole === 'string' && actorRole.trim()
            ? actorRole.trim()
            : 'Nodal Officer — PSMD',
        actorUid: req.user?.uid,
      });

      if (!nextState) {
        res.status(404).json({ error: 'Root-cause cluster not found.' });
        return;
      }

      res.json(nextState);
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Officer AI classification & root-cause override (Authenticated)
  app.post('/api/clusters/:id/override', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const { department, taxonomyCategory, rootCauseHypothesis, reason, actorRole } =
        req.body ?? {};
      if (
        typeof department !== 'string' ||
        !department.trim() ||
        typeof taxonomyCategory !== 'string' ||
        !taxonomyCategory.trim() ||
        typeof rootCauseHypothesis !== 'string' ||
        rootCauseHypothesis.trim().length < 10
      ) {
        res.status(400).json({
          error:
            'Department, taxonomy category, and updated root-cause explanation (min 10 chars) are required.',
        });
        return;
      }

      const nextState = await overrideClusterClassificationInDb({
        clusterId: id,
        department,
        taxonomyCategory,
        rootCauseHypothesis,
        reason: typeof reason === 'string' ? reason : 'Officer classification correction',
        actorRole:
          typeof actorRole === 'string' && actorRole.trim()
            ? actorRole.trim()
            : 'Nodal Officer — PSMD',
        actorUid: req.user?.uid,
      });

      if (!nextState) {
        res.status(404).json({ error: 'Root-cause cluster not found.' });
        return;
      }

      res.json(nextState);
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Generate & store bilingual preventive memo (Authenticated)
  app.post('/api/clusters/:id/brief', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const { officerFeedbackNote, actorRole } = req.body ?? {};
      const cluster = await getClusterByIdFromDb(id);
      if (!cluster) {
        res.status(404).json({ error: 'Cluster not found.' });
        return;
      }

      const memo = await generatePreventiveBriefWithGemini({
        cluster,
        officerFeedbackNote:
          typeof officerFeedbackNote === 'string' ? officerFeedbackNote : '',
      });

      const nextState = await savePreventiveMemoInDb({
        clusterId: id,
        memo,
        actorRole:
          typeof actorRole === 'string' && actorRole
            ? actorRole
            : 'Nodal Officer — PSMD',
        actorUid: req.user?.uid,
      });

      res.json({ memo, state: nextState });
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Update intervention status (Authenticated)
  app.post(
    '/api/interventions/:clusterId/status',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const clusterId = String(req.params.clusterId);
        const { status, notes, actorRole } = req.body ?? {};
        const validStatuses: InterventionStatus[] = [
          'proposed',
          'in_progress',
          'verified_closed',
        ];
        if (!validStatuses.includes(status)) {
          res.status(400).json({ error: 'Invalid intervention status.' });
          return;
        }

        const nextState = await saveInterventionStatusInDb({
          clusterId,
          status,
          notes: typeof notes === 'string' ? notes.trim() : '',
          actorRole:
            typeof actorRole === 'string' && actorRole
              ? actorRole
              : 'Nodal Officer — PSMD',
          actorUid: req.user?.uid,
        });

        if (!nextState) {
          res.status(404).json({ error: 'Cluster not found.' });
          return;
        }

        res.json(nextState);
      } catch (err) {
        const { status, message } = extractHttpStatus(err);
        res.status(status).json({ error: message });
      }
    }
  );

  // Google Maps Grounding endpoint for MP service centres & infrastructure offices
  app.post('/api/maps/grounding', async (req, res) => {
    try {
      const { query, district, lat, lng } = req.body ?? {};
      if (typeof query !== 'string' || query.trim().length < 3) {
        res
          .status(400)
          .json({ error: 'Please enter a service location query (min 3 chars).' });
        return;
      }

      const safeLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : 23.2032;
      const safeLng = typeof lng === 'number' && Number.isFinite(lng) ? lng : 77.0844;
      const safeDistrict =
        typeof district === 'string' && district.trim() ? district.trim() : 'Sehore';

      const result = await groundServiceLocationsWithMaps({
        query: query.trim(),
        district: safeDistrict,
        lat: safeLat,
        lng: safeLng,
      });

      res.json(result);
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Multi-turn Chatbot endpoints (persisted to Cloud SQL per authenticated officer)
  app.get('/api/chat/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const rows = await getChatHistoryFromDb(req.user.uid);
      res.json({
        messages: rows.map((r) => ({
          id: r.id,
          role: r.role,
          mode: r.mode,
          content: r.content,
          createdAt: r.createdAt?.toISOString(),
        })),
      });
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  app.delete('/api/chat/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      await clearChatHistoryInDb(req.user.uid);
      res.json({ cleared: true });
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/translate', async (req, res) => {
    try {
      const { text, targetLanguage } = req.body ?? {};
      if (typeof text !== 'string' || !text.trim() || typeof targetLanguage !== 'string') {
        res.status(400).json({ error: 'text and targetLanguage are required.' });
        return;
      }
      const translatedText = await translateTextWithGemini({
        text: text.slice(0, 3000),
        targetLanguage: targetLanguage.slice(0, 80),
      });
      res.json({ translatedText });
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/chat', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { message, mode, history, preferredLanguage } = req.body ?? {};
      if (typeof message !== 'string' || message.trim().length < 2) {
        res.status(400).json({ error: 'Please enter a message.' });
        return;
      }
      const safeMode: ChatMode =
        mode === 'fast' || mode === 'deep' ? mode : 'general';

      const pilotState = await loadPilotStateFromDb();
      const safeHistory = Array.isArray(history)
        ? history
            .filter(
              (h): h is { role: 'user' | 'model'; content: string } =>
                Boolean(h) &&
                (h.role === 'user' || h.role === 'model') &&
                typeof h.content === 'string'
            )
            .slice(-16)
        : [];

      const { reply, redactionsApplied, modelUsed } = await chatWithGemini({
        history: safeHistory,
        message: message.trim(),
        mode: safeMode,
        clusters: pilotState.clusters,
        preferredLanguage:
          typeof preferredLanguage === 'string' ? preferredLanguage : undefined,
      });

      const redactedPrompt = redactPii(message.trim()).redactedText;
      await appendChatTurnInDb({
        userUid: req.user.uid,
        mode: safeMode,
        userText: redactedPrompt,
        modelText: reply,
      });

      res.json({
        reply,
        redactionsApplied,
        modelUsed,
        userTextStored: redactedPrompt,
      });
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/audit/export', async (_req, res) => {
    try {
      const rowsData = await getAuditLogsForExport();
      const header = [
        'Audit ID',
        'Timestamp',
        'Actor Role',
        'Event Type',
        'Target ID',
        'Summary',
        'Guardrail Check',
      ];
      const rows = rowsData.map((entry) =>
        [
          entry.id,
          entry.timestamp,
          entry.actorRole,
          entry.eventType,
          entry.targetId,
          entry.summary,
          entry.guardrailCheck,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      const csv = [header.map(escapeCsvCell).join(','), ...rows].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="jansetu_mp_audit_log.csv"'
      );
      res.send(csv);
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  const isProd =
    process.env.NODE_ENV === 'production' &&
    fs.existsSync(path.join(__dirname, 'dist'));
  if (isProd) {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  attachLiveWebSocket(httpServer);

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`JanSetu MP server running at http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
