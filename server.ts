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
import { redactPii, sanitizeInputText } from './server/piiRedactor.ts';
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

const serverRateWindows = new Map<string, { count: number; resetAt: number }>();

function apiRateLimit(maxPerMinute: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const key = `${req.ip || 'local'}:${req.baseUrl || ''}${req.path}`;
    const now = Date.now();
    const entry = serverRateWindows.get(key);
    if (!entry || now > entry.resetAt) {
      serverRateWindows.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (entry.count >= maxPerMinute) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait briefly before retrying.',
      });
      return;
    }
    entry.count += 1;
    next();
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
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
  app.post('/api/nlp/transcribe', apiRateLimit(15), async (req, res) => {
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
            ? sanitizeInputText(actorRole, 80)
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
  app.post('/api/nlp/analyze', apiRateLimit(30), async (req, res) => {
    try {
      const { rawText, district, block, actorRole } = req.body ?? {};
      if (typeof rawText !== 'string' || rawText.trim().length < 8) {
        res.status(400).json({
          error:
            'Please enter a grievance text of at least 8 characters in Hindi, Hinglish, or English.',
        });
        return;
      }
      if (rawText.length > 10000) {
        res.status(400).json({
          error: 'Grievance text exceeds maximum allowed length of 10,000 characters.',
        });
        return;
      }

      const sanitizedText = sanitizeInputText(rawText, 10000);
      const pilotState = await loadPilotStateFromDb();
      const safeDistrict =
        typeof district === 'string' &&
        pilotState.districts.some((d) => d.name === district)
          ? district
          : 'Sehore';
      const safeBlock =
        typeof block === 'string' && block.trim()
          ? sanitizeInputText(block.trim(), 80)
          : 'Ashta';

      const { redactedText, redactionsApplied } = redactPii(sanitizedText);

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
  app.post('/api/pilot/commit-grievance', requireAuth, apiRateLimit(30), async (req: AuthRequest, res) => {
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

      const safeActor =
        typeof actorRole === 'string' && actorRole
          ? sanitizeInputText(actorRole, 80)
          : 'Nodal Officer — PSMD';

      const nextState = await commitAnalyzedGrievanceInDb({
        analysis,
        district: district || 'Sehore',
        block: block || 'Ashta',
        actorRole: safeActor,
        actorUid: req.user?.uid,
      });

      res.json(nextState);
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // Officer review decision persistence (Authenticated)
  app.post('/api/clusters/:id/review', requireAuth, apiRateLimit(30), async (req: AuthRequest, res) => {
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

      const safeNote =
        typeof officerFeedbackNote === 'string'
          ? sanitizeInputText(officerFeedbackNote, 2000)
          : '';
      const safeActor =
        typeof actorRole === 'string' && actorRole.trim()
          ? sanitizeInputText(actorRole.trim(), 80)
          : 'Nodal Officer — PSMD';

      const nextState = await saveClusterReviewInDb({
        clusterId: id,
        decision,
        officerFeedbackNote: safeNote,
        actorRole: safeActor,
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
  app.post('/api/clusters/:id/override', requireAuth, apiRateLimit(30), async (req: AuthRequest, res) => {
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

      const safeDept = sanitizeInputText(department, 120);
      const safeCat = sanitizeInputText(taxonomyCategory, 120);
      const safeHypo = sanitizeInputText(rootCauseHypothesis, 2000);
      const safeReason = typeof reason === 'string' ? sanitizeInputText(reason, 500) : 'Officer classification correction';
      const safeActor =
        typeof actorRole === 'string' && actorRole.trim()
          ? sanitizeInputText(actorRole.trim(), 80)
          : 'Nodal Officer — PSMD';

      const nextState = await overrideClusterClassificationInDb({
        clusterId: id,
        department: safeDept,
        taxonomyCategory: safeCat,
        rootCauseHypothesis: safeHypo,
        reason: safeReason,
        actorRole: safeActor,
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
  app.post('/api/clusters/:id/brief', requireAuth, apiRateLimit(20), async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const { officerFeedbackNote, actorRole } = req.body ?? {};
      const cluster = await getClusterByIdFromDb(id);
      if (!cluster) {
        res.status(404).json({ error: 'Cluster not found.' });
        return;
      }

      const safeNote =
        typeof officerFeedbackNote === 'string'
          ? sanitizeInputText(officerFeedbackNote, 2000)
          : '';
      const safeActor =
        typeof actorRole === 'string' && actorRole
          ? sanitizeInputText(actorRole, 80)
          : 'Nodal Officer — PSMD';

      const memo = await generatePreventiveBriefWithGemini({
        cluster,
        officerFeedbackNote: safeNote,
      });

      const nextState = await savePreventiveMemoInDb({
        clusterId: id,
        memo,
        actorRole: safeActor,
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
    apiRateLimit(30),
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

        const safeNotes = typeof notes === 'string' ? sanitizeInputText(notes, 2000) : '';
        const safeActor =
          typeof actorRole === 'string' && actorRole
            ? sanitizeInputText(actorRole, 80)
            : 'Nodal Officer — PSMD';

        const nextState = await saveInterventionStatusInDb({
          clusterId,
          status,
          notes: safeNotes,
          actorRole: safeActor,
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
  app.post('/api/maps/grounding', apiRateLimit(30), async (req, res) => {
    try {
      const { query, district, lat, lng } = req.body ?? {};
      if (typeof query !== 'string' || query.trim().length < 3) {
        res
          .status(400)
          .json({ error: 'Please enter a service location query (min 3 chars).' });
        return;
      }
      if (query.length > 500) {
        res.status(400).json({ error: 'Query exceeds 500 characters limit.' });
        return;
      }

      const safeLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : 23.2032;
      const safeLng = typeof lng === 'number' && Number.isFinite(lng) ? lng : 77.0844;
      const safeDistrict =
        typeof district === 'string' && district.trim() ? sanitizeInputText(district.trim(), 80) : 'Sehore';
      const safeQuery = sanitizeInputText(query.trim(), 500);

      const result = await groundServiceLocationsWithMaps({
        query: safeQuery,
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

  app.post('/api/translate', apiRateLimit(30), async (req, res) => {
    try {
      const { text, targetLanguage } = req.body ?? {};
      if (typeof text !== 'string' || !text.trim() || typeof targetLanguage !== 'string') {
        res.status(400).json({ error: 'text and targetLanguage are required.' });
        return;
      }
      if (text.length > 5000) {
        res.status(400).json({ error: 'Text exceeds 5,000 characters limit.' });
        return;
      }
      const safeText = sanitizeInputText(text, 5000);
      const safeLang = sanitizeInputText(targetLanguage, 80);
      const translatedText = await translateTextWithGemini({
        text: safeText,
        targetLanguage: safeLang,
      });
      res.json({ translatedText });
    } catch (err) {
      const { status, message } = extractHttpStatus(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/chat', requireAuth, apiRateLimit(30), async (req: AuthRequest, res) => {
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
      if (message.length > 5000) {
        res.status(400).json({ error: 'Message exceeds 5,000 characters limit.' });
        return;
      }

      const safeMessage = sanitizeInputText(message.trim(), 5000);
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
            .map((h) => ({
              role: h.role,
              content: sanitizeInputText(h.content, 4000),
            }))
        : [];

      const { reply, redactionsApplied, modelUsed } = await chatWithGemini({
        history: safeHistory,
        message: safeMessage,
        mode: safeMode,
        clusters: pilotState.clusters,
        preferredLanguage:
          typeof preferredLanguage === 'string' ? sanitizeInputText(preferredLanguage, 60) : undefined,
      });

      const redactedPrompt = redactPii(safeMessage).redactedText;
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
    app.use(
      express.static(distPath, {
        maxAge: '1y',
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          }
        },
      })
    );
    app.use((_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      next();
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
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
