/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import {
  MAX_UPLOAD_BYTES,
  parseRemediationCsv,
  stripCampaignMetadata,
  validateRemediationFile,
  validateRemediationRows,
} from './remediationUpload';

// The shape the IGA-4705 export produces: preamble, header, data rows.
const EXPORT_SHAPED_CSV = [
  '###Campaign Name: Q3 Access Review###',
  '###Campaign ID: 1234-abcd###',
  '###DO NOT MODIFY the data above this line###',
  'Task ID,Identity,Application,Account,Remediation Status,Completion Date,Remediation Comments,Evidence Reference',
  'task-1,jdoe,App A,acct-1,complete,2026-11-01,Removed via ticket,TICKET-42',
  'task-2,asmith,App A,acct-2,failed,2026-11-02,Account locked,SNOW-7',
];

function csvFile(text, name = 'remediation.csv') {
  return { name, size: text.length, text: async () => text };
}

describe('stripCampaignMetadata', () => {
  it('removes all three metadata rows while preserving the CSV header and data', () => {
    expect(stripCampaignMetadata(EXPORT_SHAPED_CSV.join('\n'))).toBe(EXPORT_SHAPED_CSV.slice(3).join('\n'));
  });

  it('handles a UTF-8 BOM and CRLF metadata rows', () => {
    const bomCsv = `${String.fromCharCode(0xfeff)}${EXPORT_SHAPED_CSV.join('\r\n')}`;
    expect(stripCampaignMetadata(bomCsv)).toBe(EXPORT_SHAPED_CSV.slice(3).join('\r\n'));
  });

  it('leaves a plain CSV unchanged', () => {
    const plainCsv = EXPORT_SHAPED_CSV.slice(3).join('\n');
    expect(stripCampaignMetadata(plainCsv)).toBe(plainCsv);
  });
});

describe('parseRemediationCsv', () => {
  it('skips ### preamble lines and returns header plus data rows', () => {
    const rows = parseRemediationCsv(EXPORT_SHAPED_CSV.join('\n'));
    expect(rows).toHaveLength(3);
    expect(rows[0][0]).toBe('Task ID');
    expect(rows[1][0]).toBe('task-1');
  });

  it('handles commas inside quoted cells', () => {
    const rows = parseRemediationCsv('Task ID,Remediation Comments\ntask-1,"Removed, then verified"');
    expect(rows[1][1]).toBe('Removed, then verified');
  });

  it('handles doubled quotes inside quoted cells', () => {
    const rows = parseRemediationCsv('Task ID,Remediation Comments\ntask-1,"Said ""do not modify"""');
    expect(rows[1][1]).toBe('Said "do not modify"');
  });

  it('keeps newlines inside quoted cells on one row', () => {
    const rows = parseRemediationCsv('Task ID,Remediation Comments\ntask-1,"line one\nline two"\ntask-2,ok');
    expect(rows).toHaveLength(3);
    expect(rows[1][1]).toBe('line one\nline two');
    expect(rows[2][0]).toBe('task-2');
  });

  it('handles CRLF line endings', () => {
    const rows = parseRemediationCsv(EXPORT_SHAPED_CSV.join('\r\n'));
    expect(rows).toHaveLength(3);
    expect(rows[2][0]).toBe('task-2');
  });

  it('drops a trailing empty line', () => {
    const rows = parseRemediationCsv(`${EXPORT_SHAPED_CSV.join('\n')}\n`);
    expect(rows).toHaveLength(3);
  });

  it('returns an empty array for a preamble-only file', () => {
    const rows = parseRemediationCsv('###Campaign Name: X###\n');
    expect(rows).toHaveLength(0);
  });
});

describe('validateRemediationRows', () => {
  it('accepts an export-shaped file with the five required columns', () => {
    const rows = parseRemediationCsv(EXPORT_SHAPED_CSV.join('\n'));
    const result = validateRemediationRows(rows);
    expect(result.valid).toBe(true);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toEqual({
      taskId: 'task-1',
      remediationStatus: 'complete',
      completionDate: '2026-11-01',
      comments: 'Removed via ticket',
      evidence: 'TICKET-42',
    });
  });

  it('flags an empty file', () => {
    expect(validateRemediationRows([]).errorKey).toBe('emptyFile');
  });

  it('flags missing required columns regardless of order of the present ones', () => {
    const rows = parseRemediationCsv('Task ID,Identity\ntask-1,jdoe');
    expect(validateRemediationRows(rows).errorKey).toBe('missingColumns');
  });

  it('accepts required columns in a different order with context columns interleaved', () => {
    const header = 'Remediation Status,Identity,Task ID,Evidence Reference,Application,Remediation Comments,Completion Date';
    const rows = parseRemediationCsv(`${header}\ncomplete,jdoe,task-9,REF,App,done,2026-11-03`);
    const result = validateRemediationRows(rows);
    expect(result.valid).toBe(true);
    expect(result.rows[0].taskId).toBe('task-9');
    expect(result.rows[0].comments).toBe('done');
  });

  it('flags a file with only a header', () => {
    const rows = parseRemediationCsv(EXPORT_SHAPED_CSV.slice(0, 4).join('\n'));
    expect(validateRemediationRows(rows).errorKey).toBe('noDataRows');
  });

  it('flags a data row with an empty Task ID', () => {
    const rows = parseRemediationCsv(`${EXPORT_SHAPED_CSV.join('\n')}\n,bspencer,App B,acct-3,complete,,,`);
    expect(validateRemediationRows(rows).errorKey).toBe('emptyTaskId');
  });
});

describe('validateRemediationFile', () => {
  it('validates an export-shaped file end to end', async () => {
    const result = await validateRemediationFile(csvFile(EXPORT_SHAPED_CSV.join('\n')));
    expect(result.valid).toBe(true);
    expect(result.rows).toHaveLength(2);
  });

  it('validates a BOM-prefixed export-shaped file end to end', async () => {
    const bomCsv = `${String.fromCharCode(0xfeff)}${EXPORT_SHAPED_CSV.join('\r\n')}`;
    const result = await validateRemediationFile(csvFile(bomCsv));
    expect(result.valid).toBe(true);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].taskId).toBe('task-1');
  });

  it('rejects an oversized file before reading it', async () => {
    const file = { name: 'big.csv', size: MAX_UPLOAD_BYTES + 1, text: async () => { throw new Error('should not be read'); } };
    const result = await validateRemediationFile(file);
    expect(result.valid).toBe(false);
    expect(result.errorKey).toBe('fileTooLarge');
  });
});
