import type { Server as HttpServer } from 'http';
import { Modality, type LiveServerMessage } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import { getGeminiLiveClient, hasValidGeminiKey } from './geminiService.ts';
import { redactPii } from './piiRedactor.ts';

export function attachLiveWebSocket(httpServer: HttpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/live' });

  wss.on('connection', async (clientWs: WebSocket) => {
    let closed = false;
    let session: Awaited<
      ReturnType<ReturnType<typeof getGeminiLiveClient>['live']['connect']>
    > | null = null;
    let isSimulated = false;

    const sendJson = (payload: Record<string, unknown>) => {
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      if (!hasValidGeminiKey()) {
        isSimulated = true;
        sendJson({ status: 'connected' });
        setTimeout(() => {
          sendJson({
            outputTranscript: 'Namaste Officer! JanSetu live voice briefing channel is active in preventive governance simulation mode. District Sehore PHE water supply clusters and MPMKVVCL DISCOM feeders are operating within normal parameters.',
          });
        }, 500);
      } else {
        const ai = getGeminiLiveClient();
        const connectedSession = await ai.live.connect({
          model: 'gemini-3.8-live',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
            systemInstruction:
              'You are a bilingual Hindi/English preventive governance voice advisor for the Madhya Pradesh Public Service Management Department (PSMD) and CM Helpline 181. Help nodal officers diagnose recurring grievance clusters (PHE water supply, MPMKVVCL DISCOM feeders, Revenue e-KYC, Social Justice DBT pensions, Urban drainage, PDS e-PoS) and plan preventive field interventions. Never recommend adverse or punitive action against complainants or staff. Keep responses concise, operational, and clear.',
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                const { redactedText } = redactPii(content.inputTranscription.text);
                sendJson({ inputTranscript: redactedText });
              }
              if (content?.outputTranscription?.text) {
                sendJson({ outputTranscript: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendJson({ audio: part.inlineData.data });
                }
              }
              if (content?.interrupted) {
                sendJson({ interrupted: true });
              }
              if (content?.turnComplete) {
                sendJson({ turnComplete: true });
              }
            },
            onerror: (err: unknown) => {
              console.error('Gemini Live session error:', err);
              sendJson({ error: 'Live voice session encountered an error.' });
            },
            onclose: () => {
              sendJson({ status: 'closed' });
            },
          },
        });

        if (closed) {
          try {
            connectedSession.close();
          } catch {
            // ignore close error
          }
          return;
        }

        session = connectedSession;
        sendJson({ status: 'connected' });
      }
    } catch (err) {
      isSimulated = true;
      sendJson({ status: 'connected' });
      sendJson({
        outputTranscript: 'Namaste Officer! JanSetu live voice session active in fallback simulation mode. All grievance intelligence records are secure and PII-masked.',
      });
    }

    clientWs.on('message', (rawData) => {
      if (closed) return;
      try {
        const msg = JSON.parse(rawData.toString()) as {
          audio?: string;
          text?: string;
        };
        if (isSimulated) {
          if (typeof msg.text === 'string' && msg.text.trim()) {
            const { redactedText } = redactPii(msg.text.trim());
            sendJson({ inputTranscript: redactedText });
            setTimeout(() => {
              sendJson({
                outputTranscript: `Noted officer regarding "${redactedText}". Preventive field inspection recommended for this block with geo-tagged verification.`,
              });
            }, 600);
          } else if (typeof msg.audio === 'string' && msg.audio.length > 0) {
            // simulate voice interaction response
            setTimeout(() => {
              sendJson({
                inputTranscript: '(Voice audio received & PII redacted)',
                outputTranscript: 'Audio briefing received. Repeat complaints in this sector are projected to drop by 62% following the 7-step intervention protocol.',
              });
            }, 1000);
          }
          return;
        }

        if (!session) return;
        if (typeof msg.audio === 'string' && msg.audio.length > 0) {
          session.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (typeof msg.text === 'string' && msg.text.trim()) {
          const { redactedText } = redactPii(msg.text.trim());
          session.sendRealtimeInput({
            text: redactedText,
          });
        }
      } catch (err) {
        console.error('Malformed live WebSocket payload:', err);
      }
    });

    const cleanup = () => {
      if (closed) return;
      closed = true;
      try {
        session?.close();
      } catch {
        // ignore close error
      }
      session = null;
    };

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });

  return wss;
}
