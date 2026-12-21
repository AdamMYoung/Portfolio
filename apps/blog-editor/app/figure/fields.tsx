"use client";

import { COLORS, type Color } from "@portfolio/blog/figure";
import { type ReactNode, useEffect, useState } from "react";

/** The inspector's small controls. */

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is always passed as children
    <label className="fb-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function TextField({
  label,
  value,
  onChange,
  rows,
  main,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  /** More than one line. */
  rows?: number;
  /** The field a double click on the block goes to. */
  main?: boolean;
  placeholder?: string;
}) {
  const props = {
    value,
    placeholder,
    "data-main": main || undefined,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };
  return (
    <Field label={label}>
      {rows ? <textarea rows={rows} {...props} /> : <input type="text" {...props} />}
    </Field>
  );
}

/** A number box that lets you type freely ("-", "1.") and only reports numbers. */
export function NumberInput({
  value,
  onChange,
  step = 1,
  min,
  max,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  label: string;
}) {
  const [draft, setDraft] = useState(String(value));
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!typing) setDraft(String(Math.round(value * 100) / 100));
  }, [value, typing]);
  const send = (n: number) =>
    onChange(
      Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? Number.NEGATIVE_INFINITY, n))
    );
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      value={draft}
      onFocus={(e) => {
        setTyping(true);
        e.target.select();
      }}
      onBlur={() => setTyping(false)}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value.trim() && Number.isFinite(n)) send(n);
      }}
      onKeyDown={(e) => {
        const by = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
        if (!by) return;
        e.preventDefault();
        const n = Math.round((value + by * (e.shiftKey ? 10 : 1)) * 100) / 100;
        send(n);
        setDraft(String(n));
      }}
    />
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="fb-choice">
      <legend>{label}</legend>
      {options.map(([v, name]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {name}
        </button>
      ))}
    </fieldset>
  );
}

export function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="fb-toggle">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function Swatches({
  value,
  onChange,
  label = "Colour",
}: {
  value: Color;
  onChange: (c: Color) => void;
  label?: string;
}) {
  return (
    <fieldset className="fb-swatches">
      <legend>{label}</legend>
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          title={c}
          aria-label={c}
          aria-pressed={c === value}
          style={{ background: `var(--fig-${c})` }}
          onClick={() => onChange(c)}
        />
      ))}
    </fieldset>
  );
}
