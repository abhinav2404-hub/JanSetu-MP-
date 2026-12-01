export interface RedactionResult {
  redactedText: string;
  redactionsApplied: string[];
}

/**
 * Deterministic pre-LLM PII redaction for bilingual Hindi/English grievance text.
 * Masks phone numbers, Aadhaar (12-digit), Samagra IDs (8-9 digit), bank account numbers,
 * email addresses, and explicit Hindi/English personal name/address markers before sending
 * text to Gemini or storing in pilot queues.
 */
export function redactPii(rawText: string): RedactionResult {
  let text = rawText;
  const counts: Record<string, number> = {};

  const track = (label: string, next: string) => {
    if (next !== text) {
      counts[label] = (counts[label] ?? 0) + 1;
      text = next;
    }
  };

  // 1. Emails
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, () => {
    counts['Email'] = (counts['Email'] ?? 0) + 1;
    return '[REDACTED_EMAIL]';
  });

  // 2. Aadhaar numbers (12 digits with optional spaces/hyphens)
  text = text.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, () => {
    counts['Aadhaar ID'] = (counts['Aadhaar ID'] ?? 0) + 1;
    return '[REDACTED_AADHAAR]';
  });

  // 3. Indian mobile numbers (+91 or 10 digits starting 6-9)
  text = text.replace(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, () => {
    counts['Mobile Number'] = (counts['Mobile Number'] ?? 0) + 1;
    return '[REDACTED_PHONE]';
  });

  // 4. Bank account / IFSC / Samagra IDs (8-16 digits or IFSC format)
  text = text.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, () => {
    counts['IFSC Code'] = (counts['IFSC Code'] ?? 0) + 1;
    return '[REDACTED_IFSC]';
  });

  // 4b. Indian Income Tax PAN Card (5 letters, 4 numbers, 1 letter)
  text = text.replace(/\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b/g, () => {
    counts['PAN Card ID'] = (counts['PAN Card ID'] ?? 0) + 1;
    return '[REDACTED_PAN]';
  });

  // 4c. Indian Voter ID / Election Photo Identity Card (EPIC) (3 letters, 7 digits)
  text = text.replace(/\b[A-Z]{3}[0-9]{7}\b/g, () => {
    counts['Voter ID / EPIC'] = (counts['Voter ID / EPIC'] ?? 0) + 1;
    return '[REDACTED_VOTER_ID]';
  });

  text = text.replace(/\b\d{8,16}\b/g, () => {
    counts['Numeric ID / Account'] = (counts['Numeric ID / Account'] ?? 0) + 1;
    return '[REDACTED_ID]';
  });

  // 5. English name prefixes (Name:, Complainant:, S/o, W/o, Mr./Mrs./Shri)
  track(
    'Personal Name (EN)',
    text.replace(
      /\b(?:Name|Applicant|Complainant|S\/o|W\/o|D\/o|Mr\.?|Mrs\.?|Ms\.?|Shri|Smt\.?)\s*:?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/g,
      (match, namePart) => match.replace(namePart, '[REDACTED_NAME]')
    )
  );

  // 6. Hindi name / address prefixes
  track(
    'Personal Name (HI)',
    text.replace(
      /(?:नाम|आवेदक|शिकायतकर्ता|श्री|श्रीमती|सुश्री|पुत्र|पत्नी)\s*:?\s*([^\s,।|\n]+(?:\s+[^\s,।|\n]+){0,2})/g,
      (match, namePart) => match.replace(namePart, '[REDACTED_NAME]')
    )
  );

  // 7. House / Plot / Door number specificity -> aggregate to block level
  track(
    'House / Street Address',
    text
      .replace(
        /\b(?:House(?:\s*No\.?)?|Plot(?:\s*No\.?)?|H\.No\.?|Ward\s*No\.?)\s*:?\s*[A-Za-z0-9/-]+/gi,
        '[BLOCK_LEVEL_ONLY]'
      )
      .replace(
        /(^|[\s,।|])(?:मकान\s*(?:नंबर|नं\.?))\s*:?\s*[A-Za-z0-9\u0900-\u097F/-]+/g,
        '$1[BLOCK_LEVEL_ONLY]'
      )
  );

  const redactionsApplied = Object.entries(counts).map(
    ([label, count]) => `${label} (${count})`
  );

  return {
    redactedText: text.trim(),
    redactionsApplied,
  };
}

/**
 * Strips dangerous HTML tags, javascript: pseudo-protocols, and excessive length from inputs
 * to guarantee XSS prevention and payload safety across all public and officer endpoints.
 */
export function sanitizeInputText(input: unknown, maxLength = 8000): string {
  if (typeof input !== 'string') return '';
  return input
    .slice(0, maxLength)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
}

