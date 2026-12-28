/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

/**
 * IGA-4706 — client-side validation for the remediation decisions upload.
 *
 * The uploaded file is the IGA-4705 "Download revokes" CSV with the four
 * editable columns filled in. The round trip guarantees `Task ID` plus those
 * four columns in every download (context columns vary with the template
 * configuration), so the upload validates only those five by name — order
 * and extra context columns are not enforced.
 *
 * Full validation (status values, signed-off state, line-item existence) is
 * the server's; this module only catches what would make the request
 * pointless — wrong file, missing columns, no usable rows — synchronously,
 * before the multipart POST.
 */

/** Upload cap matches the backend's multer limit precedent (activity uploads). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Columns the upload cannot proceed without, by exact header name. */
export const REQUIRED_UPLOAD_COLUMNS = Object.freeze([
  'Task ID',
  'Remediation Status',
  'Completion Date',
  'Remediation Comments',
  'Evidence Reference',
]);

/**
 * Reads one CSV data line into cells, honoring double-quoted cells
 * (RFC4180): a quoted cell may contain commas and doubled `""` escapes;
 * a quote may also span newlines, which is why splitting cannot be naive.
 * @param {string} line - one raw CSV line
 * @returns {Array<string>} cell values, quotes resolved
 */
function parseCsvLine(line) {
  const cells = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell);
  return cells;
}

/**
 * Splits CSV text into raw lines, keeping newlines inside quoted cells
 * attached to their logical row.
 * @param {string} text - the whole file's text
 * @returns {Array<string>} raw lines (physical rows merged across quoted newlines)
 */
function splitCsvRows(text) {
  const rows = [];
  let row = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') {
      // the quote stays in the row — parseCsvLine re-reads it to resolve
      // quoted cells and doubled-"" escapes
      inQuotes = !inQuotes;
      row += char;
    } else if (!inQuotes && (char === '\n' || char === '\r')) {
      rows.push(row);
      row = '';
    } else {
      row += char;
    }
  }
  if (row.length > 0) rows.push(row);
  return rows;
}

/**
 * Removes a complete campaign metadata preamble so extraction sees the CSV header first.
 * @param {String} text - uploaded CSV text
 * @returns {String} unchanged CSV text or the text following the three metadata rows
 */
export function stripCampaignMetadata(text) {
  const csvText = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  return csvText.replace(/^###Campaign Name:[^\r\n]*\r?\n###Campaign ID:[^\r\n]*\r?\n###DO NOT MODIFY[^\r\n]*(?:\r?\n|$)/, '');
}

/**
 * Parses CSV text into row arrays, skipping the `###...###` preamble lines
 * the revokes export writes above the header.
 * @param {string} text - the whole file's text
 * @returns {Array<Array<string>>} rows (header first), preamble removed
 */
export function parseRemediationCsv(text) {
  const csvText = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rawRows = splitCsvRows(csvText);
  const rows = [];
  rawRows.forEach((rawRow) => {
    const trimmed = rawRow.trim();
    // ### preamble lines from the revokes export, plus the blank line a CRLF
    // file leaves between the two row breaks of one line ending
    if (trimmed.startsWith('###') || trimmed === '') return;
    rows.push(parseCsvLine(rawRow));
  });
  return rows;
}

/**
 * Validates a parsed remediation CSV's structure.
 * @param {Array<Array<string>>} rows - parsed rows, header first
 * @returns {{ valid: boolean, errorKey: string|null, taskIdIndex: number|null, rows: Array<Object> }}
 *   errorKey is a `governance.certificationDetails.uploadRevocationDecisionsErrors.*` key;
 *   rows are `{ taskId, remediationStatus, completionDate, comments, evidence }` when valid.
 */
export function validateRemediationRows(rows) {
  if (!rows || rows.length === 0) {
    return {
      valid: false,
      errorKey: 'emptyFile',
      taskIdIndex: null,
      rows: [],
    };
  }
  const [header, ...dataRows] = rows;
  const missing = REQUIRED_UPLOAD_COLUMNS.filter((column) => !header.includes(column));
  if (missing.length > 0) {
    return {
      valid: false,
      errorKey: 'missingColumns',
      taskIdIndex: null,
      rows: [],
    };
  }
  const taskIdIndex = header.indexOf('Task ID');
  const statusIndex = header.indexOf('Remediation Status');
  const dateIndex = header.indexOf('Completion Date');
  const commentsIndex = header.indexOf('Remediation Comments');
  const evidenceIndex = header.indexOf('Evidence Reference');
  const parsed = dataRows.map((cells) => ({
    taskId: (cells[taskIdIndex] || '').trim(),
    remediationStatus: (cells[statusIndex] || '').trim(),
    completionDate: (cells[dateIndex] || '').trim(),
    comments: (cells[commentsIndex] || '').trim(),
    evidence: (cells[evidenceIndex] || '').trim(),
  }));
  if (parsed.length === 0) {
    return {
      valid: false,
      errorKey: 'noDataRows',
      taskIdIndex,
      rows: [],
    };
  }
  if (parsed.some((row) => row.taskId === '')) {
    return {
      valid: false,
      errorKey: 'emptyTaskId',
      taskIdIndex,
      rows: [],
    };
  }
  return {
    valid: true,
    errorKey: null,
    taskIdIndex,
    rows: parsed,
  };
}

/**
 * One-shot validation for the upload modal: reads the file as text, parses
 * and validates it.
 * @param {File} file - the chosen file
 * @returns {Promise<{ valid: boolean, errorKey: string|null, rows: Array<Object> }>}
 */
export async function validateRemediationFile(file) {
  if (file.size > MAX_UPLOAD_BYTES) {
    return { valid: false, errorKey: 'fileTooLarge', rows: [] };
  }
  const text = await file.text();
  const rows = parseRemediationCsv(text);
  const result = validateRemediationRows(rows);
  return { valid: result.valid, errorKey: result.errorKey, rows: result.rows };
}
