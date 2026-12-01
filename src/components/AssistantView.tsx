import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Shield,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { ChatMode, ChatTurn } from '../types/grievance';
import { useFirebaseAuth } from './FirebaseProvider';
import { useLanguage } from './LanguageProvider';

const STARTER_PROMPTS = [
  'Why is PHE paper closure 93.4% while 30-day reopen rate stays 31.5% in Ashta?',
  'आष्टा और विदिशा में हैंडपंप रिपीट शिकायतें कम करने के लिए निवारक कार्य-योजना बताएं।',
  'Compare Bareli 11kV DISCOM feeder trips with Betul transformer delays.',
];

function pcmFloatToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export const AssistantView: React.FC = () => {
  const { user, authError, signInWithGoogle, getFreshIdToken } = useFirebaseAuth();
  const { language } = useLanguage();

  // Multi-turn Chatbot state
  const [mode, setMode] = useState<ChatMode>('general');
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [inputText, setInputText] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Live Voice Conversation state (gemini-3.8-live)
  const [voiceConsent, setVoiceConsent] = useState(false);
  const [liveStatus, setLiveStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'error'
  >('idle');
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveTranscripts, setLiveTranscripts] = useState<
    Array<{ speaker: 'Officer' | 'Advisor'; text: string }>
  >([]);
  const [voiceNudge, setVoiceNudge] = useState('');

  // Mutable refs for audio callbacks (prevent stale closures)
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const isMutedRef = useRef<boolean>(false);

  useEffect(() => {
    isMutedRef.current = isMicMuted;
  }, [isMicMuted]);

  const loadChatHistory = useCallback(async () => {
    if (!user) {
      setMessages([]);
      return;
    }
    setHistoryLoading(true);
    try {
      const token = await getFreshIdToken();
      if (!token) return;
      const res = await fetch('/api/chat/history', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages ?? []);
    } catch {
      // keep silent on initial history fetch failure
    } finally {
      setHistoryLoading(false);
    }
  }, [getFreshIdToken, user]);

  useEffect(() => {
    void loadChatHistory();
  }, [loadChatHistory]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, chatBusy]);

  const handleSendMessage = async (
    e?: React.FormEvent,
    overridePrompt?: string
  ) => {
    if (e) e.preventDefault();
    const raw = (overridePrompt ?? inputText).trim();
    if (raw.length < 2 || chatBusy) return;

    if (!user) {
      const signedUser = await signInWithGoogle();
      if (!signedUser) {
        setChatError(
          authError ||
            'Officer Google sign-in is required to chat with the JanSetu Advisor.'
        );
        return;
      }
    }

    setChatError(null);
    setChatBusy(true);
    const optimisticUserTurn: ChatTurn = {
      role: 'user',
      mode,
      content: raw,
    };
    const nextHistory = [...messages, optimisticUserTurn];
    setMessages(nextHistory);
    if (!overridePrompt) setInputText('');

    try {
      const token = await getFreshIdToken();
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: raw,
          mode,
          preferredLanguage: `${language.englishName} (${language.nativeName})`,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to get assistant reply.');
      }

      setMessages((prev) => {
        const updated = [...prev];
        // Update last user turn with redacted version stored server-side
        if (updated.length > 0 && data.userTextStored) {
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            content: data.userTextStored,
            redactionsApplied: data.redactionsApplied,
          };
        }
        updated.push({
          role: 'model',
          mode,
          content: data.reply,
        });
        return updated;
      });
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Failed to send message.'
      );
    } finally {
      setChatBusy(false);
    }
  };

  const handleClearHistory = async () => {
    if (!user) return;
    const token = await getFreshIdToken();
    if (!token) return;
    await fetch('/api/chat/history', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    setMessages([]);
  };

  const stopPlaybackQueue = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore already stopped
      }
    });
    activeSourcesRef.current.clear();
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    }
  }, []);

  const play24kPcmChunk = useCallback((base64Audio: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;

    const samples = base64PcmToFloat32(base64Audio);
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  }, []);

  const stopLiveVoice = useCallback(() => {
    stopPlaybackQueue();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close();
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      void outputAudioCtxRef.current.close();
      outputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore close
      }
      wsRef.current = null;
    }
    setLiveStatus('idle');
    setIsMicMuted(false);
  }, [stopPlaybackQueue]);

  useEffect(() => {
    return () => {
      stopLiveVoice();
    };
  }, [stopLiveVoice]);

  const startLiveVoice = async () => {
    if (!voiceConsent || liveStatus === 'connecting' || liveStatus === 'connected') {
      return;
    }
    setLiveError(null);
    setLiveStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          if (
            isMutedRef.current ||
            !wsRef.current ||
            wsRef.current.readyState !== WebSocket.OPEN
          ) {
            return;
          }
          const base64 = pcmFloatToBase64(event.inputBuffer.getChannelData(0));
          wsRef.current.send(JSON.stringify({ audio: base64 }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as {
          status?: string;
          audio?: string;
          inputTranscript?: string;
          outputTranscript?: string;
          interrupted?: boolean;
          error?: string;
        };

        if (msg.status === 'connected') {
          setLiveStatus('connected');
        }
        if (msg.error) {
          setLiveError(msg.error);
          setLiveStatus('error');
        }
        if (msg.interrupted) {
          stopPlaybackQueue();
        }
        if (msg.audio) {
          play24kPcmChunk(msg.audio);
        }
        if (msg.inputTranscript) {
          setLiveTranscripts((prev) => [
            ...prev.slice(-18),
            { speaker: 'Officer', text: msg.inputTranscript! },
          ]);
        }
        if (msg.outputTranscript) {
          setLiveTranscripts((prev) => [
            ...prev.slice(-18),
            { speaker: 'Advisor', text: msg.outputTranscript! },
          ]);
        }
      };

      ws.onerror = () => {
        setLiveError('Live WebSocket connection error.');
        stopLiveVoice();
      };

      ws.onclose = () => {
        stopLiveVoice();
      };
    } catch {
      setLiveError(
        'Microphone access unavailable or permission denied. Verify browser mic permissions.'
      );
      stopLiveVoice();
    }
  };

  const handleSendVoiceNudge = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = voiceNudge.trim();
    if (!trimmed || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }
    wsRef.current.send(JSON.stringify({ text: trimmed }));
    setLiveTranscripts((prev) => [...prev.slice(-18), { speaker: 'Officer', text: trimmed }]);
    setVoiceNudge('');
  };

  return (
    <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
      {/* Multi-turn Gemini Preventive Governance Chatbot */}
      <section className="civic-card flex h-[690px] flex-col rounded-2xl lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] px-6 py-4 dark:border-[#1E3B42]">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-slate-100">
              JanSetu MP Advisor ({language.nativeName})
            </h2>
            <p className="mt-0.5 text-xs text-[#5A6E72] dark:text-slate-400">
              Ask in any of India&apos;s 22 scheduled languages or English · PII auto-masked
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as ChatMode)}
              aria-label="Select reasoning mode"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="fast">Fast Triage (Flash-Lite)</option>
              <option value="general">Standard Advisor (Hydrogen)</option>
              <option value="deep">Deep Reasoning (Hydrogen High)</option>
            </select>

            {user && messages.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClearHistory()}
                title="Clear conversation history"
                className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Message Thread */}
        <div
          ref={chatScrollRef}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {!user ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm font-semibold text-slate-900">
                Sign in with Google to open persistent officer sessions
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                Your multi-turn advisory thread is stored securely per officer account in Cloud SQL with pre-LLM PII redaction.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="mt-4 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                Sign in with Google
              </button>
            </div>
          ) : historyLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-700" />
              Loading conversation history...
            </div>
          ) : messages.length === 0 ? (
            <div className="space-y-4 py-8">
              <p className="text-xs font-medium text-slate-600">
                Ask about recurring root-cause clusters, block-level intervention plans, or Lok Seva SLAs in Hindi or English:
              </p>
              <div className="space-y-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSendMessage(undefined, prompt)}
                    className="block w-full rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((turn, idx) => (
              <div
                key={`${turn.id ?? idx}-${turn.role}`}
                className={`flex ${
                  turn.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-4 py-3 text-xs leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-blue-700 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{turn.content}</div>
                  {turn.redactionsApplied && turn.redactionsApplied.length > 0 && (
                    <div className="mt-1.5 text-[10px] opacity-85">
                      Masked before model call: {turn.redactionsApplied.join(', ')}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {chatBusy && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
                <span>Analyzing active pilot clusters...</span>
              </div>
            </div>
          )}
        </div>

        {chatError && (
          <div className="mx-5 mb-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {chatError}
          </div>
        )}

        <form
          onSubmit={handleSendMessage}
          className="border-t border-slate-200 p-4"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={!user || chatBusy}
              placeholder={
                user
                  ? 'Ask in Hindi, Hinglish, or English (e.g., preventive plan for Bareli)...'
                  : 'Sign in with Google above to start chatting...'
              }
              className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={!user || chatBusy || inputText.trim().length < 2}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </button>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
            <Shield className="h-3 w-3 text-slate-400" />
            <span>
              Advisory analytics only · No automated punitive actions · PII masked server-side
            </span>
          </div>
        </form>
      </section>

      {/* Real-Time Voice Briefing (Gemini 3.8 Live) */}
      <section className="civic-card flex h-[690px] flex-col rounded-2xl lg:col-span-5">
        <div className="border-b border-[#E5E0D5] px-6 py-4 dark:border-[#1E3B42]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-white">
              Live Voice Briefing
            </h2>
            <span className="font-mono text-[11px] font-medium text-[#1B6B46] dark:text-emerald-300">
              16kHz → 24kHz PCM
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#5A6E72] dark:text-slate-400">
            Real-time spoken consultation for citizens &amp; nodal officers using consent-gated audio streaming.
          </p>
        </div>

        <div className="flex flex-1 flex-col justify-between p-5">
          <div className="space-y-4">
            {/* Consent Toggle */}
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-start gap-2.5">
                <input
                  id="live-voice-consent"
                  type="checkbox"
                  checked={voiceConsent}
                  disabled={liveStatus === 'connected' || liveStatus === 'connecting'}
                  onChange={(e) => setVoiceConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <label
                  htmlFor="live-voice-consent"
                  className="text-xs leading-relaxed text-slate-700"
                >
                  <span className="font-semibold text-slate-900">
                    Consent Gate:
                  </span>{' '}
                  Confirm live microphone session consent. Audio is streamed ephemerally with zero raw audio storage.
                </label>
              </div>
            </div>

            {/* Voice Session Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {liveStatus === 'idle' || liveStatus === 'error' ? (
                <button
                  type="button"
                  disabled={!voiceConsent}
                  onClick={() => void startLiveVoice()}
                  className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Start Live Voice Session</span>
                </button>
              ) : liveStatus === 'connecting' ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-2 rounded-md bg-slate-800 px-4 py-2 text-xs font-medium text-white"
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Connecting Voice Channel...</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setIsMicMuted((m) => !m)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-medium ${
                      isMicMuted
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {isMicMuted ? (
                      <MicOff className="h-3.5 w-3.5" />
                    ) : (
                      <Mic className="h-3.5 w-3.5 text-emerald-700" />
                    )}
                    <span>{isMicMuted ? 'Mic Muted' : 'Mute Mic'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={stopLiveVoice}
                    className="inline-flex items-center gap-1.5 rounded-md bg-red-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-800"
                  >
                    <PhoneOff className="h-3.5 w-3.5" />
                    <span>End Session</span>
                  </button>
                </>
              )}

              {liveStatus === 'connected' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <Volume2 className="h-3.5 w-3.5" />
                  Live Audio Active
                </span>
              )}
            </div>

            {liveError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {liveError}
              </div>
            )}

            {/* Live Transcript Feed */}
            <div className="flex h-[320px] flex-col rounded-md border border-slate-200 bg-slate-50">
              <div className="border-b border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-700">
                Live Redacted Voice Transcript
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-3 text-xs">
                {liveTranscripts.length === 0 ? (
                  <p className="py-10 text-center text-slate-400">
                    Transcript turns appear here once you begin speaking in Hindi or English.
                  </p>
                ) : (
                  liveTranscripts.map((entry, idx) => (
                    <div key={idx} className="leading-relaxed">
                      <span
                        className={`font-semibold ${
                          entry.speaker === 'Officer'
                            ? 'text-blue-800'
                            : 'text-slate-900'
                        }`}
                      >
                        {entry.speaker}:{' '}
                      </span>
                      <span className="text-slate-700">{entry.text}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Optional text prompt nudge while live voice is open */}
          <form onSubmit={handleSendVoiceNudge} className="mt-3 flex gap-2">
            <input
              type="text"
              value={voiceNudge}
              onChange={(e) => setVoiceNudge(e.target.value)}
              disabled={liveStatus !== 'connected'}
              placeholder="Send text context during live call..."
              className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={liveStatus !== 'connected' || !voiceNudge.trim()}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              Send Cue
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
