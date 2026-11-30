import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileAudio,
  FileUp,
  Loader2,
  Mic,
  Shield,
  Square,
  XCircle,
} from 'lucide-react';
import type {
  AnalyticsContract,
  IngestionBatchRecord,
  NlpAnalysisResult,
  PilotDistrict,
} from '../types/grievance';
import { ChartCardFrame, exportRowsCsv } from './AnalyticsCharts';
import { useLanguage } from './LanguageProvider';

interface IntakeViewProps {
  districts: PilotDistrict[];
  actorRole: string;
  batches: IngestionBatchRecord[];
  dataQualityContract?: AnalyticsContract<
    Array<{ metric: string; scorePct: number; targetPct: number }>
  >;
  onUploadBatch: (payload: {
    fileName: string;
    format: 'csv' | 'json';
    rawContent: string;
  }) => Promise<void>;
  onApproveBatch: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
  onCommitGrievance: (
    analysis: NlpAnalysisResult,
    district: string,
    block: string
  ) => Promise<void>;
}

const SAMPLE_CSV_DATASET = `ticketId,district,department,filedAt,text
MP-DEMO-901,Sehore,Public Health Engineering,2026-11-26,"Name: Ramesh Verma, Mobile 9826543210. Ashta handpump dry again after 2 days of repair."
MP-DEMO-902,Raisen,Energy / MPMKVVCL,2026-11-27,"Bareli feeder no 4 transformer tripped 3 times this week. Contact 9425011223."
MP-DEMO-902,Raisen,Energy / MPMKVVCL,2026-11-27,"Duplicate filing for Bareli feeder no 4 transformer trip."
,Vidisha,Revenue,2026-11-25,"Missing ticketId should be quarantined for data steward review."
MP-DEMO-904,Betul,Social Justice & Empowerment,28-11-2026,"Invalid non-ISO date format should be quarantined."`;

const SAMPLE_PRESETS = [
  {
    id: 'hindi-phe',
    label: 'Hindi · Ashta Handpump Repeat (with sample PII)',
    district: 'Sehore',
    block: 'Ashta',
    text: 'मेरा नाम रामेश्वर वर्मा है, समग्र आईडी 145829301, मोबाइल 9826543210। ग्राम पंचायत आष्टा के मुख्य चौक का हैंडपंप पिछले 15 दिन में दो बार बंद कर दिया गया बताया गया, पर दो दिन चलकर फिर सूख जाता है। पाइप बढ़ाने और सिलेंडर बदलने की आवश्यकता है।',
  },
  {
    id: 'hinglish-eng',
    label: 'Hinglish · Bareli 11kV Feeder Trip',
    district: 'Raisen',
    block: 'Bareli',
    text: 'Sir Bareli feeder no 4 ka transformer 10 din me 3 baar jal gaya. Lineman sirf fuse wire jod kar CM Helpline ticket close kar dete hain. Name: Suresh Patel, Phone 9425011223. Please load check karwake 63kVA transformer lagwaye.',
  },
  {
    id: 'english-soc',
    label: 'English · Pension DBT IFSC Rejection',
    district: 'Betul',
    block: 'Amla',
    text: 'Applicant Smt. Kamla Devi (Aadhaar 4521 8832 1094, IFSC SBIN0004321). Old-age pension has not reached bank account for 3 months, though portal marks grievance resolved as Payment Initiated.',
  },
];

export const IntakeView: React.FC<IntakeViewProps> = ({
  districts,
  actorRole,
  batches,
  dataQualityContract,
  onUploadBatch,
  onApproveBatch,
  onCommitGrievance,
}) => {
  const { audienceMode } = useLanguage();
  const [subTab, setSubTab] = useState<'ingestion' | 'nlp'>(
    audienceMode === 'citizen' ? 'nlp' : 'ingestion'
  );

  // Batch Ingestion state
  const [batchFileName, setBatchFileName] = useState('mp_demo_staging_nov26.csv');
  const [batchFormat, setBatchFormat] = useState<'csv' | 'json'>('csv');
  const [batchRaw, setBatchRaw] = useState(SAMPLE_CSV_DATASET);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string>(batches[0]?.id ?? '');
  const datasetInputRef = useRef<HTMLInputElement | null>(null);

  // Single Bilingual NLP + Voice state
  const [districtName, setDistrictName] = useState(districts[0]?.name ?? 'Sehore');
  const activeDistrict =
    districts.find((d) => d.name === districtName) ?? districts[0];
  const [blockName, setBlockName] = useState(
    activeDistrict?.blocks[0]?.name ?? 'Ashta'
  );

  const [rawText, setRawText] = useState(SAMPLE_PRESETS[0].text);
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);

  const [sttRedactions, setSttRedactions] = useState<string[]>([]);
  const [analysis, setAnalysis] = useState<NlpAnalysisResult | null>(null);
  const [commitSuccessMsg, setCommitSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeBatch = batches.find((b) => b.id === selectedBatchId) ?? batches[0];
  const qualitySeries = dataQualityContract?.series ?? [];

  const handleDatasetFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const isJson = file.name.toLowerCase().endsWith('.json');
    setBatchFileName(file.name);
    setBatchFormat(isJson ? 'json' : 'csv');
    setBatchRaw(text);
    e.target.value = '';
  };

  const handleStageBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBatchBusy(true);
    setBatchError(null);
    try {
      await onUploadBatch({
        fileName: batchFileName,
        format: batchFormat,
        rawContent: batchRaw,
      });
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Batch upload failed.');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchDecision = async (id: string, decision: 'approved' | 'rejected') => {
    setBatchBusy(true);
    setBatchError(null);
    try {
      await onApproveBatch(id, decision);
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Batch approval failed.');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrictName(nextDistrict);
    const found = districts.find((d) => d.name === nextDistrict);
    if (found?.blocks[0]) {
      setBlockName(found.blocks[0].name);
    }
  };

  const applyPreset = (preset: (typeof SAMPLE_PRESETS)[number]) => {
    setDistrictName(preset.district);
    setBlockName(preset.block);
    setRawText(preset.text);
    setAnalysis(null);
    setCommitSuccessMsg(null);
    setErrorMsg(null);
    setSttRedactions([]);
  };

  const sendAudioToTranscribe = async (blob: Blob) => {
    setErrorMsg(null);
    setIsTranscribing(true);
    try {
      const arrayBuffer = await blob.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64Audio = btoa(binary);

      const res = await fetch('/api/nlp/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Audio,
          mimeType: blob.type || 'audio/webm',
          consentConfirmed,
          actorRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Transcription failed.');
      }
      setRawText(data.redactedTranscript);
      setSttRedactions(data.redactionsApplied ?? []);
      setAnalysis(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to transcribe audio.'
      );
    } finally {
      setIsTranscribing(false);
    }
  };

  const startRecording = async () => {
    if (!consentConfirmed) return;
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        void sendAudioToTranscribe(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorMsg(
        'Microphone access unavailable or denied. You can upload a consented audio clip or enter grievance text directly.'
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !consentConfirmed) return;
    void sendAudioToTranscribe(file);
    e.target.value = '';
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCommitSuccessMsg(null);
    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/nlp/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText,
          district: districtName,
          block: blockName,
          actorRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'NLP analysis failed.');
      }
      setAnalysis(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'NLP analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCommit = async () => {
    if (!analysis) return;
    setIsCommitting(true);
    setErrorMsg(null);
    try {
      await onCommitGrievance(analysis, districtName, blockName);
      setCommitSuccessMsg(
        `De-identified grievance logged to ${districtName} (${blockName}) pilot queue and audited.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to log grievance.'
      );
    } finally {
      setIsCommitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {audienceMode === 'citizen' && (
        <div className="civic-callout-warm rounded-2xl p-4 text-xs text-[#142A2E] dark:text-slate-200">
          <div className="font-bold text-[#0F353A] dark:text-teal-100">
            Simple Citizen Intake Guide
          </div>
          <p className="mt-1 leading-relaxed text-[#4F5D5A] dark:text-slate-300">
            Type or speak your service issue in Hindi, English, Hinglish, or your regional language. Phone numbers and Aadhaar IDs are automatically masked before review.
          </p>
        </div>
      )}

      {/* Sub-view switcher */}
      <div className="civic-toolbar-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-2.5">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setSubTab('ingestion')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === 'ingestion'
                ? 'bg-[#0F353A] text-white dark:bg-[#1B6B46]'
                : 'text-[#5A6E72] hover:text-[#0F353A] dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            <span>CSV / JSON Dataset Staging &amp; Data Quality</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('nlp')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === 'nlp'
                ? 'bg-[#0F353A] text-white dark:bg-[#1B6B46]'
                : 'text-[#5A6E72] hover:text-[#0F353A] dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Single Grievance PII Redaction &amp; Voice NLP</span>
          </button>
        </div>
        <span className="px-2 font-mono text-[11px] font-semibold text-[#D9823B]">
          ILLUSTRATIVE DEMO DATA · PII MASKED BEFORE STORAGE
        </span>
      </div>

      {subTab === 'ingestion' ? (
        <div className="space-y-8">
          {/* Graph 14: Data Quality & Completeness */}
          <ChartCardFrame
            contract={dataQualityContract}
            tableHeaders={['Quality Check', 'Score %', 'Target %', 'Status']}
            tableRows={qualitySeries.map((q) => [
              q.metric,
              `${q.scorePct}%`,
              `${q.targetPct}%`,
              q.scorePct >= q.targetPct ? 'Pass' : 'Monitor',
            ])}
            onExportCsv={() =>
              exportRowsCsv(
                'jansetu_data_quality.csv',
                ['Metric', 'Score %', 'Target %'],
                qualitySeries.map((q) => [q.metric, q.scorePct, q.targetPct])
              )
            }
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {qualitySeries.map((item) => (
                <div key={item.metric} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#263746] dark:text-slate-200">
                      {item.metric}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#287A59] dark:text-emerald-400">
                      {item.scorePct}% (Target ≥ {item.targetPct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full bg-[#287A59]"
                      style={{ width: `${item.scorePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </ChartCardFrame>

          {/* Batch Upload & Steward Quarantine Review */}
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
            <form
              onSubmit={handleStageBatch}
              className="civic-card space-y-4 rounded-2xl p-6 lg:col-span-6"
            >
              <div className="flex items-center justify-between border-b border-[#EAE5D8] pb-3 dark:border-[#1E3B42]">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-slate-100">
                    Stage De-Identified CSV / JSON Dataset
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5A6E72] dark:text-slate-400">
                    Validates required fields, checks ISO dates, flags duplicates, quarantines malformed rows, and redacts PII server-side.
                  </p>
                </div>
                <input
                  ref={datasetInputRef}
                  type="file"
                  accept=".csv,.json"
                  onChange={(e) => void handleDatasetFileUpload(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => datasetInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white px-3 py-1.5 text-xs font-semibold text-[#142A2E] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200 whitespace-nowrap"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  Load File
                </button>
              </div>

              {batchError && (
                <div className="rounded-xl border border-[#B54747]/40 bg-red-50 px-3 py-2 text-xs text-[#B54747] dark:bg-red-950/30 dark:text-rose-300">
                  {batchError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={batchFileName}
                  onChange={(e) => setBatchFileName(e.target.value)}
                  className="sm:col-span-2 rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 font-mono text-xs dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
                />
                <select
                  value={batchFormat}
                  onChange={(e) => setBatchFormat(e.target.value as 'csv' | 'json')}
                  className="rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 font-mono text-xs dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
                >
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                </select>
              </div>

              <textarea
                rows={8}
                value={batchRaw}
                onChange={(e) => setBatchRaw(e.target.value)}
                className="w-full rounded-xl border border-[#DDD7C8] bg-white p-3 font-mono text-xs leading-relaxed text-[#142A2E] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={batchBusy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B6B46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#145338] disabled:opacity-50"
                >
                  {batchBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Validate, Redact &amp; Stage Batch</span>
                </button>
              </div>
            </form>

            {/* Staged Batches & Data Steward Approval */}
            <section className="civic-card space-y-4 rounded-2xl p-6 lg:col-span-6">
              <h2 className="font-display text-base font-semibold text-[#153653] dark:text-slate-100">
                Staged Ingestion Batches ({batches.length})
              </h2>
              <div className="space-y-2">
                {batches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBatchId(b.id)}
                    className={`w-full rounded border p-3 text-left text-xs transition-colors ${
                      activeBatch?.id === b.id
                        ? 'border-[#176B87] bg-[#176B87]/5 dark:border-sky-500 dark:bg-sky-950/30'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-[#153653] dark:text-slate-100">
                        {b.fileName}
                      </span>
                      <span
                        className={`uppercase font-semibold ${
                          b.status === 'approved'
                            ? 'text-[#287A59]'
                            : b.status === 'rejected'
                              ? 'text-[#B54747]'
                              : 'text-[#D99A2B]'
                        }`}
                      >
                        {b.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[#667987] tabular-nums dark:text-slate-400">
                      Valid {b.validRows}/{b.totalRows} · Quarantined {b.quarantinedRows} · Dups{' '}
                      {b.duplicateRows} · PII Redacted {b.piiRedactedCount}
                    </div>
                  </button>
                ))}
              </div>

              {activeBatch && (
                <div className="space-y-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#153653] dark:text-slate-200">
                      Data Steward Verification ({activeBatch.fileName})
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={batchBusy}
                        onClick={() => void handleBatchDecision(activeBatch.id, 'approved')}
                        className="inline-flex items-center gap-1 rounded bg-[#287A59] px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Batch
                      </button>
                      <button
                        type="button"
                        disabled={batchBusy}
                        onClick={() => void handleBatchDecision(activeBatch.id, 'rejected')}
                        className="inline-flex items-center gap-1 rounded border border-[#B54747]/40 px-3 py-1.5 text-xs font-medium text-[#B54747] hover:bg-red-50 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>

                  {activeBatch.validationErrors.length > 0 && (
                    <div className="rounded border border-[#D99A2B]/40 bg-amber-50/60 p-3 dark:bg-amber-950/20">
                      <div className="font-semibold text-[#D99A2B]">
                        Quarantined Validation Errors ({activeBatch.validationErrors.length})
                      </div>
                      <ul className="mt-1 space-y-1 font-mono text-[11px] text-[#263746] dark:text-slate-300">
                        {activeBatch.validationErrors.map((err, i) => (
                          <li key={i}>
                            Row {err.row} ({err.field}): {err.message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeBatch.previewRows.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-semibold text-[#153653] dark:text-slate-200">
                        Redacted Preview Rows
                      </div>
                      {activeBatch.previewRows.map((row) => (
                        <div
                          key={row.ticketId}
                          className="rounded border border-slate-200 bg-[#F4F7FA] p-2.5 dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div className="font-mono text-[11px] text-[#667987] dark:text-slate-400">
                            {row.ticketId} · {row.district} · {row.department} · {row.filedAt}
                          </div>
                          <div className="mt-0.5 text-[#263746] dark:text-slate-200">
                            {row.redactedSummary}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Left Input & Consent Gate */}
          <form
            onSubmit={handleAnalyze}
            className="civic-card space-y-5 rounded-2xl p-6 lg:col-span-6"
          >
            <div className="border-b border-[#EAE5D8] pb-4 dark:border-[#1E3B42]">
              <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-slate-100">
                Bilingual Grievance Intake &amp; PII Redaction
              </h2>
              <p className="mt-1 text-xs text-[#5A6E72] dark:text-slate-400">
                Phone numbers, Aadhaar/Samagra IDs, IFSC codes, and personal names are masked server-side before Gemini NLP classification and cluster matching.
              </p>
            </div>

            {/* Presets */}
            <div>
              <div className="text-xs font-medium text-[#263746] dark:text-slate-300">
                Test Sample Grievances (Simulated De-identified / Mock PII)
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {SAMPLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="rounded-md border border-slate-300 bg-[#F4F7FA] px-3 py-1.5 text-xs font-medium text-[#263746] transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Aggregated Location */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="intake-district"
                  className="block text-xs font-medium text-[#263746] dark:text-slate-300"
                >
                  District (Aggregated)
                </label>
                <select
                  id="intake-district"
                  value={districtName}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#263746] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.hindiName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="intake-block"
                  className="block text-xs font-medium text-[#263746] dark:text-slate-300"
                >
                  Block / Tehsil (Minimum Spatial Unit)
                </label>
                <select
                  id="intake-block"
                  value={blockName}
                  onChange={(e) => setBlockName(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#263746] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {(activeDistrict?.blocks ?? []).map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Consented Speech-to-Text Box */}
            <div className="rounded-md border border-slate-200 bg-[#F4F7FA] p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start gap-2.5">
                <input
                  id="stt-consent-checkbox"
                  type="checkbox"
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#176B87]"
                />
                <label
                  htmlFor="stt-consent-checkbox"
                  className="text-xs leading-relaxed text-[#263746] dark:text-slate-300"
                >
                  <span className="font-semibold text-[#153653] dark:text-white">
                    Consent-Gated Speech-to-Text:
                  </span>{' '}
                  I confirm the citizen provided explicit verbal consent for voice transcription. Raw audio is discarded immediately after redacted text extraction.
                </label>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {!isRecording ? (
                  <button
                    type="button"
                    disabled={!consentConfirmed || isTranscribing}
                    onClick={startRecording}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#263746] transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Mic className="h-3.5 w-3.5 text-[#176B87]" />
                    <span>Record Consented Audio</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#B54747] px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800"
                  >
                    <Square className="h-3.5 w-3.5" />
                    <span>Stop &amp; Transcribe</span>
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleAudioUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={!consentConfirmed || isTranscribing || isRecording}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#263746] transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <FileAudio className="h-3.5 w-3.5 text-[#667987]" />
                  <span>Upload Audio Clip</span>
                </button>

                {isTranscribing && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#176B87]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Transcribing &amp; masking PII...
                  </span>
                )}
              </div>

              {sttRedactions.length > 0 && (
                <div className="mt-2.5 text-[11px] text-[#287A59] dark:text-emerald-400">
                  Audio transcript redacted prior to display: {sttRedactions.join(', ')}
                </div>
              )}
            </div>

            {/* Grievance Text Area */}
            <div>
              <label
                htmlFor="grievance-text"
                className="block text-xs font-medium text-[#263746] dark:text-slate-300"
              >
                Grievance Text (Hindi Devanagari, Hinglish, or English)
              </label>
              <textarea
                id="grievance-text"
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste or transcribe citizen grievance text..."
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm leading-relaxed text-[#263746] placeholder:text-slate-400 focus:border-[#176B87] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-md border border-[#B54747]/40 bg-red-50 px-4 py-3 text-xs font-medium text-[#B54747] dark:bg-red-950/30 dark:text-rose-300"
              >
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
              <span className="flex items-center gap-1.5 text-xs text-[#667987] dark:text-slate-400">
                <Shield className="h-3.5 w-3.5" />
                Server-side PII redaction + Gemini NLP
              </span>
              <button
                type="submit"
                disabled={isAnalyzing || rawText.trim().length < 8}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1B6B46] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#145338] disabled:opacity-60"
              >
                {isAnalyzing && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAnalyzing ? 'Analyzing...' : 'Run De-Identified NLP'}</span>
              </button>
            </div>
          </form>

          {/* Right Explainable Analysis Output */}
          <section className="civic-card rounded-2xl p-6 lg:col-span-6">
            <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-[#153653] dark:text-slate-100">
                Explainable Taxonomy, Duplicate &amp; Root-Cause Output
              </h2>
              <p className="mt-1 text-xs text-[#667987] dark:text-slate-400">
                Advisory classification and preventive action recommendation requiring officer confirmation.
              </p>
            </div>

            {!analysis ? (
              <div className="py-16 text-center">
                <p className="text-sm font-medium text-[#153653] dark:text-slate-100">
                  No grievance analyzed yet in this session
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#667987] dark:text-slate-400">
                  Select a bilingual sample preset or enter grievance text on the left and run de-identified NLP to inspect PII masking, taxonomy mapping, duplicate detection, and root-cause matching.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#153653] dark:text-slate-100">
                      1. Redacted Text Sent to Model
                    </span>
                    <span className="font-mono text-[#287A59] dark:text-emerald-400">
                      {analysis.redactionsApplied.length > 0
                        ? `Masked: ${analysis.redactionsApplied.join(', ')}`
                        : 'No PII tokens found'}
                    </span>
                  </div>
                  <p className="mt-1.5 rounded-md border border-slate-200 bg-[#F4F7FA] p-3 text-xs leading-relaxed text-[#263746] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                    {analysis.redactedText}
                  </p>
                </div>

                <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div className="text-xs font-semibold text-[#153653] dark:text-slate-100">
                    2. Taxonomy &amp; Service Standard Mapping
                  </div>
                  <dl className="mt-2.5 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-[#667987] dark:text-slate-400">Detected Language</dt>
                      <dd className="mt-0.5 font-medium text-[#263746] dark:text-slate-100">
                        {analysis.languageDetected}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#667987] dark:text-slate-400">Line Department</dt>
                      <dd className="mt-0.5 font-medium text-[#263746] dark:text-slate-100">
                        {analysis.department}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-[#667987] dark:text-slate-400">Taxonomy Category</dt>
                      <dd className="mt-0.5 font-medium text-[#263746] dark:text-slate-100">
                        {analysis.taxonomyCategory}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-[#667987] dark:text-slate-400">Service Standard Reference</dt>
                      <dd className="mt-0.5 font-medium text-[#263746] dark:text-slate-200">
                        {analysis.serviceStandard}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <div>
                      <span className="font-medium text-[#263746] dark:text-slate-200">
                        English Summary:{' '}
                      </span>
                      <span className="text-[#667987] dark:text-slate-400">
                        {analysis.normalizedEnglishSummary}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-[#263746] dark:text-slate-200">
                        हिन्दी सारांश:{' '}
                      </span>
                      <span className="text-[#667987] dark:text-slate-400">
                        {analysis.normalizedHindiSummary}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#153653] dark:text-slate-100">
                      3. Near-Duplicate &amp; Root-Cause Cluster Match
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#D99A2B]">
                      {analysis.duplicateLikelihood}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-medium text-[#263746] dark:text-slate-200">
                    {analysis.matchedClusterTitle
                      ? `Matched Active Cluster: ${analysis.matchedClusterTitle}`
                      : 'Novel Emerging Pattern (No Exact Active Cluster Match)'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#667987] dark:text-slate-400">
                    {analysis.repeatRiskReason}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#263746] dark:text-slate-300">
                    <span className="font-medium text-[#153653] dark:text-white">
                      Root-Cause Hypothesis:{' '}
                    </span>
                    {analysis.rootCauseHypothesis}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#667987] dark:text-slate-400">
                    <span className="font-medium text-[#263746] dark:text-slate-300">
                      Explainable Rationale:{' '}
                    </span>
                    {analysis.confidenceRationale}
                  </p>
                </div>

                <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div className="text-xs font-semibold text-[#153653] dark:text-slate-100">
                    4. Recommended Preventive Action (Advisory Only)
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#263746] dark:text-slate-300">
                    {analysis.recommendedPreventiveAction}
                  </p>

                  {commitSuccessMsg && (
                    <div className="mt-3 flex items-center gap-2 rounded-md border border-[#287A59]/40 bg-emerald-50 px-3 py-2 text-xs font-medium text-[#287A59] dark:bg-emerald-950/30 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{commitSuccessMsg}</span>
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      disabled={isCommitting}
                      onClick={handleCommit}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#153653] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#176B87] disabled:opacity-60"
                    >
                      {isCommitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Confirm &amp; Log to Pilot Queue</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
