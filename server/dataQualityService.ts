import * as XLSX from 'xlsx';
import type {
  DataEnvironmentMode,
  DataQualityCheckBreakdown,
  GrievanceRecord,
} from '../src/types/grievance.ts';
import { redactPii } from './piiRedactor.ts';

const CANONICAL_DISTRICTS = new Set([
  'Sehore',
  'Vidisha',
  'Raisen',
  'Narmadapuram',
  'Betul',
]);

const DISTRICT_TYPO_MAP: Record<string, string> = {
  sihore: 'Sehore',
  sehor: 'Sehore',
  vidhisha: 'Vidisha',
  raisen: 'Raisen',
  hoshangabad: 'Narmadapuram',
  narmadapuram: 'Narmadapuram',
  betul: 'Betul',
  sehore: 'Sehore',
  vidisha: 'Vidisha',
};

const CANONICAL_DEPARTMENTS = new Set([
  'Public Health Engineering (PHE)',
  'Energy (MPMKVVCL DISCOM)',
  'Revenue & Land Records',
  'Urban Development & Housing',
  'Social Justice & Empowerment',
  'Food & Civil Supplies',
  'Rural Development & Panchayat',
]);

const DEPARTMENT_SYNONYM_MAP: Record<string, string> = {
  phe: 'Public Health Engineering (PHE)',
  'public health engineering': 'Public Health Engineering (PHE)',
  'public health engineering (phe)': 'Public Health Engineering (PHE)',
  water: 'Public Health Engineering (PHE)',
  energy: 'Energy (MPMKVVCL DISCOM)',
  'energy (mpmkvvcl discom)': 'Energy (MPMKVVCL DISCOM)',
  discom: 'Energy (MPMKVVCL DISCOM)',
  revenue: 'Revenue & Land Records',
  'revenue & land records': 'Revenue & Land Records',
  urban: 'Urban Development & Housing',
  'urban development & housing': 'Urban Development & Housing',
  'social justice': 'Social Justice & Empowerment',
  'social justice & empowerment': 'Social Justice & Empowerment',
  food: 'Food & Civil Supplies',
  'food & civil supplies': 'Food & Civil Supplies',
  pds: 'Food & Civil Supplies',
  'rural development': 'Rural Development & Panchayat',
  'rural development & panchayat': 'Rural Development & Panchayat',
};

const VALID_CATEGORIES = new Set([
  'Rural Drinking Water / Handpump & Nal Jal Maintenance',
  'Land Mutation (Namantaran) & Farmer Registry Seeding',
  'Distribution Transformer Failure & Low Voltage Supply',
  'Old Age / Widow / Divyang Pension Disbursement',
  'Municipal Sanitation / Drainage Desilting',
  'PDS Ration Distribution & e-KYC Authentication',
  'Wage Payment Delay & Gram Panchayat Works',
  'Drinking Water',
  'Electricity / Transformer',
  'Land & Revenue',
  'Sanitation & Drainage',
  'Pension & DBT',
  'PDS Ration',
  'MGNREGA / Rural Works',
]);

const SUSPICIOUS_PATTERNS = [
  /^(test|testing|asdf|qwerty|dummy|sample|na|n\/a|none|xxx|12345+)$/i,
  /(.)\1{6,}/,
];

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export interface DataQualityValidationOutput {
  totalRows: number;
  validRows: number;
  quarantinedRows: number;
  duplicateRows: number;
  piiRedactedCount: number;
  qualityScorePct: number;
  checkBreakdown: DataQualityCheckBreakdown;
  previewRows: Array<{
    ticketId: string;
    district: string;
    department: string;
    filedAt: string;
    redactedSummary: string;
  }>;
  validationErrors: Array<{ row: number; field: string; message: string }>;
  parsedGrievances: GrievanceRecord[];
}

export function parseAndValidateDataset(params: {
  format: 'csv' | 'json' | 'xlsx' | 'xls';
  rawContent: string;
  dataMode?: DataEnvironmentMode;
}): DataQualityValidationOutput {
  let records: Array<Record<string, unknown>> = [];

  if (params.format === 'json') {
    const parsed = JSON.parse(params.rawContent);
    if (!Array.isArray(parsed)) {
      throw new Error('JSON dataset must be an array of grievance objects.');
    }
    records = parsed.slice(0, 1000);
  } else if (params.format === 'xlsx' || params.format === 'xls') {
    // rawContent may be base64 string (or data URL stripped)
    const base64 = params.rawContent.includes(',')
      ? params.rawContent.split(',').pop() || ''
      : params.rawContent;
    const buffer = Buffer.from(base64, 'base64');
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('Excel workbook contains no worksheets.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      raw: false,
      defval: '',
    });
    records = rows.slice(0, 1000).map((row) => {
      const normalized: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row)) {
        normalized[k.trim().toLowerCase()] = v;
      }
      return normalized;
    });
  } else {
    const lines = params.rawContent.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      throw new Error('CSV must include a header row and at least one data record.');
    }
    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    for (let i = 1; i < Math.min(lines.length, 1001); i++) {
      const cols = parseCsvLine(lines[i]);
      const rowObj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowObj[h] = cols[idx] ?? '';
      });
      records.push(rowObj);
    }
  }

  if (records.length === 0) {
    throw new Error('Uploaded file contains zero rows.');
  }

  const seenTickets = new Set<string>();
  const seenTextHashes = new Set<string>();
  const validationErrors: Array<{ row: number; field: string; message: string }> = [];
  const previewRows: DataQualityValidationOutput['previewRows'] = [];
  const parsedGrievances: GrievanceRecord[] = [];

  const breakdown: DataQualityCheckBreakdown = {
    missingValues: 0,
    duplicateRecords: 0,
    invalidDates: 0,
    inconsistentDistricts: 0,
    inconsistentDepartments: 0,
    incorrectCategories: 0,
    suspiciousEntries: 0,
  };

  let validRows = 0;
  let quarantinedRows = 0;
  let duplicateRows = 0;
  let piiRedactedCount = 0;

  records.forEach((rawRec, index) => {
    const rec: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawRec)) {
      rec[k.toLowerCase().trim()] = v;
    }

    const rowNum = index + 1;
    const ticketId = String(rec.ticketid ?? rec.ticket_id ?? rec.id ?? '').trim();
    const rawDistrict = String(rec.district ?? '').trim();
    const rawDepartment = String(rec.department ?? '').trim();
    const rawCategory = String(rec.category ?? rec.taxonomycategory ?? '').trim();
    const filedAt = String(rec.filedat ?? rec.filed_at ?? rec.date ?? '').trim();
    const text = String(rec.text ?? rec.description ?? rec.grievance ?? rec.summary ?? '').trim();
    const block = String(rec.block ?? 'Headquarters').trim() || 'Headquarters';

    // 1. Missing required values
    if (!ticketId || !rawDistrict || !text) {
      breakdown.missingValues += 1;
      quarantinedRows += 1;
      validationErrors.push({
        row: rowNum,
        field: !ticketId ? 'ticketId' : !rawDistrict ? 'district' : 'text',
        message: 'Missing required field (ticketId, district, or grievance description).',
      });
      return;
    }

    // 2. Suspicious / spam entries
    if (text.length < 8 || SUSPICIOUS_PATTERNS.some((p) => p.test(text))) {
      breakdown.suspiciousEntries += 1;
      quarantinedRows += 1;
      validationErrors.push({
        row: rowNum,
        field: 'text',
        message: `Suspicious or test placeholder entry detected ("${text.slice(0, 32)}").`,
      });
      return;
    }

    // 3. Invalid or out-of-window dates
    if (filedAt) {
      const isoMatch = /^\d{4}-\d{2}-\d{2}/.test(filedAt);
      const parsedDate = isoMatch ? new Date(filedAt.slice(0, 10)) : null;
      const year = parsedDate ? parsedDate.getUTCFullYear() : 0;
      if (!isoMatch || !parsedDate || Number.isNaN(parsedDate.getTime()) || year < 2018 || year > 2027) {
        breakdown.invalidDates += 1;
        quarantinedRows += 1;
        validationErrors.push({
          row: rowNum,
          field: 'filedAt',
          message: `Invalid or implausible date "${filedAt}" (expected YYYY-MM-DD between 2018 and 2027).`,
        });
        return;
      }
    }

    // 4. Inconsistent district name check
    let canonicalDistrict = rawDistrict;
    if (!CANONICAL_DISTRICTS.has(rawDistrict)) {
      const mapped = DISTRICT_TYPO_MAP[rawDistrict.toLowerCase()];
      breakdown.inconsistentDistricts += 1;
      if (mapped) {
        canonicalDistrict = mapped;
        validationErrors.push({
          row: rowNum,
          field: 'district',
          message: `Inconsistent district spelling "${rawDistrict}" normalized to "${mapped}".`,
        });
      } else {
        quarantinedRows += 1;
        validationErrors.push({
          row: rowNum,
          field: 'district',
          message: `Unrecognized district name "${rawDistrict}" outside pilot corridor.`,
        });
        return;
      }
    }

    // 5. Inconsistent department name check
    let canonicalDept = rawDepartment || 'General Administration';
    if (rawDepartment && !CANONICAL_DEPARTMENTS.has(rawDepartment)) {
      const mappedDept = DEPARTMENT_SYNONYM_MAP[rawDepartment.toLowerCase()];
      breakdown.inconsistentDepartments += 1;
      if (mappedDept) {
        canonicalDept = mappedDept;
        validationErrors.push({
          row: rowNum,
          field: 'department',
          message: `Non-standard department "${rawDepartment}" mapped to "${mappedDept}".`,
        });
      } else {
        validationErrors.push({
          row: rowNum,
          field: 'department',
          message: `Unmapped department name "${rawDepartment}" flagged for taxonomy review.`,
        });
      }
    }

    // 6. Incorrect category check (warning)
    const category = rawCategory || 'General Civic Service';
    if (rawCategory && !VALID_CATEGORIES.has(rawCategory)) {
      breakdown.incorrectCategories += 1;
      validationErrors.push({
        row: rowNum,
        field: 'category',
        message: `Category "${rawCategory}" does not match approved MP taxonomy v2.1.`,
      });
    }

    // 7. Duplicate records check (exact ticket ID or identical normalized description within same district)
    const textKey = `${canonicalDistrict.toLowerCase()}::${text.toLowerCase().replace(/\s+/g, ' ').slice(0, 80)}`;
    if (seenTickets.has(ticketId) || seenTextHashes.has(textKey)) {
      breakdown.duplicateRecords += 1;
      duplicateRows += 1;
      validationErrors.push({
        row: rowNum,
        field: 'ticketId',
        message: `Duplicate record detected for ${ticketId} (${canonicalDistrict}).`,
      });
      return;
    }

    seenTickets.add(ticketId);
    seenTextHashes.add(textKey);
    validRows += 1;

    const redacted = redactPii(text);
    piiRedactedCount += redacted.redactionsApplied.length;
    const safeFiledAt = filedAt ? filedAt.slice(0, 10) : new Date().toISOString().slice(0, 10);

    if (previewRows.length < 10) {
      previewRows.push({
        ticketId,
        district: canonicalDistrict,
        department: canonicalDept,
        filedAt: safeFiledAt,
        redactedSummary: redacted.redactedText.slice(0, 160),
      });
    }

    parsedGrievances.push({
      id: `ing-${ticketId}`,
      ticketId,
      district: canonicalDistrict,
      block,
      department: canonicalDept,
      category,
      language: /[\u0900-\u097F]/.test(text) ? 'Hindi' : 'English',
      filedAt: safeFiledAt,
      updatedAt: safeFiledAt,
      status: 'open',
      priority: 'medium',
      slaDays: 7,
      resolutionDays: null,
      reopenCount: 0,
      isRepeat: false,
      duplicateGroupId: null,
      clusterId: null,
      nlpConfidence: 0.84,
      redactedSummary: redacted.redactedText.slice(0, 240),
      englishGloss: redacted.redactedText.slice(0, 240),
      datasetMode: params.dataMode ?? 'real',
      timeline: [
        {
          timestamp: `${safeFiledAt} 09:00 IST`,
          stage: 'Batch Ingestion Validated',
          actor: 'Data Quality Lab',
          note: `Ingested & PII-redacted (${redacted.redactionsApplied.length} masks applied).`,
        },
      ],
    });
  });

  const totalDefects =
    breakdown.missingValues +
    breakdown.duplicateRecords +
    breakdown.invalidDates +
    breakdown.inconsistentDistricts * 0.5 +
    breakdown.inconsistentDepartments * 0.35 +
    breakdown.incorrectCategories * 0.35 +
    breakdown.suspiciousEntries;
  const qualityScorePct = Math.max(
    0,
    Math.min(100, Math.round((1 - totalDefects / Math.max(1, records.length)) * 1000) / 10)
  );

  return {
    totalRows: records.length,
    validRows,
    quarantinedRows,
    duplicateRows,
    piiRedactedCount,
    qualityScorePct,
    checkBreakdown: breakdown,
    previewRows,
    validationErrors: validationErrors.slice(0, 40),
    parsedGrievances,
  };
}
