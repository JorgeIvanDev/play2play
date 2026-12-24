'use client';

import { useState } from 'react';
import { findTampering } from '@/domain/audit';
import type { AuditRecord } from '@/domain/types';
import { auditCsv } from '@/lib/csv';
import { formatDate } from '@/lib/format';

const FIRST_PAGE = 15;

export function AuditLog({ records }: { records: AuditRecord[] }) {
  const [showsAll, setShowsAll] = useState(false);
  const broken = findTampering(records);
  const newestFirst = records.toReversed();
  const shown = showsAll ? newestFirst : newestFirst.slice(0, FIRST_PAGE);

  const download = () => {
    const url = URL.createObjectURL(new Blob([auditCsv(records)], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'play2play-audit-log.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section>
      <h2>{broken === null ? `${records.length} records, all intact` : `Record ${broken} was changed`}</h2>
      <p className="small">
        Each record carries a fingerprint of the one before it, so an edited or missing record shows.
      </p>
      <div className="actions">
        <button type="button" className="button is-quiet" onClick={download}>
          Download as CSV
        </button>
      </div>
      <ol className="log">
        {shown.map((record) => (
          <li key={record.seq}>
            <p>{record.detail}</p>
            <p className="small">
              {record.actorName}, {formatDate(record.at)}. Record {record.seq},{' '}
              <span title={record.hash}>fingerprint {record.hash.slice(0, 8)}</span>
            </p>
          </li>
        ))}
      </ol>
      {!showsAll && records.length > FIRST_PAGE && (
        <button type="button" className="link" onClick={() => setShowsAll(true)}>
          Show all {records.length}
        </button>
      )}
    </section>
  );
}
