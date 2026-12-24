import type { AuditRecord } from '../domain/types.ts';

const COLUMNS = [
  'seq',
  'at',
  'actorRole',
  'actorName',
  'action',
  'subject',
  'detail',
  'prevHash',
  'hash',
] as const;

/** Spreadsheets run cells that start with these as formulas, and club names are typed by people. */
const LOOKS_LIKE_FORMULA = /^[=+\-@\t\r]/;

const cell = (value: string | number) => {
  const text = String(value);
  return `"${(LOOKS_LIKE_FORMULA.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

export function auditCsv(records: AuditRecord[]): string {
  const rows = records.map((record) => COLUMNS.map((column) => cell(record[column])).join(','));
  return [COLUMNS.join(','), ...rows].join('\r\n');
}
