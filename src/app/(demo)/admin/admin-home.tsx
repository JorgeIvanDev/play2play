'use client';

import { useState } from 'react';
import { useDemo } from '@/lib/use-demo';
import { AuditLog } from './audit-log';
import { Books } from './books';
import { ToDo } from './to-do';

const VIEWS = [
  { id: 'todo', label: 'To do' },
  { id: 'books', label: 'Books' },
  { id: 'audit', label: 'Audit log' },
] as const;

export function AdminHome() {
  const { state } = useDemo();
  const [view, setView] = useState<(typeof VIEWS)[number]['id']>('todo');

  return (
    <>
      <div className="title">
        <h1>Admin</h1>
        <p>Check clubs, approve grants and release payments. Every step is signed and logged.</p>
      </div>
      <div className="switch" role="group" aria-label="Admin views">
        {VIEWS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>
      {view === 'todo' && <ToDo state={state} />}
      {view === 'books' && <Books state={state} />}
      {view === 'audit' && <AuditLog records={state.audit} />}
    </>
  );
}
