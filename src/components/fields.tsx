'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import type { Problem } from '@/domain/commands';

/** Moves to the field that needs fixing, so nobody has to hunt for it on a small screen. */
export function useProblemFocus(problem: Problem | null) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!problem) return;
    const selector = problem.field ? `[data-field="${problem.field}"]` : '[role="alert"]';
    const target = form.current?.querySelector<HTMLElement>(selector);
    target?.scrollIntoView({ block: 'center' });
    target?.querySelector<HTMLElement>('input, select')?.focus({ preventScroll: true });
  }, [problem]);
  return form;
}

interface FieldProps {
  name: string;
  label: string;
  hint?: ReactNode;
  problem: Problem | null;
}

const messageFor = (problem: Problem | null, name: string) =>
  problem?.field === name ? problem.message : null;

export function TextField({
  name,
  label,
  hint,
  problem,
  value,
  onChange,
  prefix,
  numeric,
}: FieldProps & {
  value: string;
  onChange: (value: string) => void;
  prefix?: string;
  numeric?: boolean;
}) {
  const id = useId();
  const error = messageFor(problem, name);
  return (
    <div className="field" data-field={name}>
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <div className="input">
        {prefix && <span aria-hidden="true">{prefix}</span>}
        <input
          id={id}
          type="text"
          inputMode={numeric ? 'numeric' : 'text'}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${hint ? `${id}-hint ` : ''}${error ? `${id}-error` : ''}`.trim() || undefined}
        />
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function SelectField({
  name,
  label,
  problem,
  value,
  onChange,
  options,
}: FieldProps & {
  value: string;
  onChange: (value: string) => void;
  options: [value: string, label: string][];
}) {
  const id = useId();
  const error = messageFor(problem, name);
  return (
    <div className="field" data-field={name}>
      <label htmlFor={id}>{label}</label>
      <div className="input select">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        >
          {options.map(([option, text]) => (
            <option key={option} value={option}>
              {text}
            </option>
          ))}
        </select>
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** Tap-to-choose options. One choice unless `many` is set. */
export function Chips<T extends string>({
  name,
  label,
  hint,
  problem,
  options,
  chosen,
  onChange,
  many,
}: FieldProps & {
  options: [value: T, label: ReactNode][];
  chosen: readonly T[];
  onChange: (chosen: T[]) => void;
  many?: boolean;
}) {
  const id = useId();
  const error = messageFor(problem, name);
  const toggle = (value: T) => {
    if (!many) return onChange([value]);
    onChange(chosen.includes(value) ? chosen.filter((v) => v !== value) : [...chosen, value]);
  };
  return (
    <fieldset
      className="field"
      data-field={name}
      aria-describedby={`${hint ? `${id}-hint ` : ''}${error ? `${id}-error` : ''}`.trim() || undefined}
    >
      <legend>{label}</legend>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <div className="chips">
        {options.map(([value, text]) => (
          <label key={value} className="chip">
            <input
              type={many ? 'checkbox' : 'radio'}
              name={`${id}-${name}`}
              checked={chosen.includes(value)}
              onChange={() => toggle(value)}
            />
            <span>{text}</span>
          </label>
        ))}
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </fieldset>
  );
}

/** A number with big minus and plus buttons, for thumbs. */
export function Stepper({
  name,
  label,
  hint,
  problem,
  value,
  onChange,
  min,
  max,
}: FieldProps & { value: string; onChange: (value: string) => void; min: number; max: number }) {
  const id = useId();
  const error = messageFor(problem, name);
  const number = /^\d+$/.test(value) ? Number(value) : min;
  const step = (by: number) => onChange(String(Math.min(max, Math.max(min, number + by))));
  return (
    <div className="field" data-field={name}>
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <div className="stepper">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label={`One fewer: ${label}`}
          disabled={number <= min}
        >
          −
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${hint ? `${id}-hint ` : ''}${error ? `${id}-error` : ''}`.trim() || undefined}
        />
        <button
          type="button"
          onClick={() => step(1)}
          aria-label={`One more: ${label}`}
          disabled={number >= max}
        >
          +
        </button>
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function Tick({
  name,
  children,
  problem,
  checked,
  onChange,
}: {
  name: string;
  children: ReactNode;
  problem: Problem | null;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  const error = messageFor(problem, name);
  return (
    <div className="field" data-field={name}>
      <label className="tick">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <span>{children}</span>
      </label>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function FieldError({ id, message }: { id: string; message: string | null }) {
  return message ? (
    <p className="error" id={id} role="alert">
      {message}
    </p>
  ) : null;
}

/** A problem that doesn't belong to one field. */
export function FormError({ problem }: { problem: Problem | null }) {
  return problem && !problem.field ? (
    <p className="error" role="alert">
      {problem.message}
    </p>
  ) : null;
}
