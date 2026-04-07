"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  value: number;
  onSave: (next: number) => void | Promise<void>;
  disabled?: boolean;
  min?: number;
  step?: number;
  className?: string;
  inputClassName?: string;
};

export function InlineEditableNumber({
  value,
  onSave,
  disabled,
  min = 0,
  step = 0.01,
  className = "",
  inputClassName = "",
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const parse = (raw: string) => {
    const n = Number.parseFloat(raw);
    return Number.isFinite(n) ? n : value;
  };

  const finish = async (commit: boolean) => {
    if (!commit) {
      setDraft(String(value));
      setEditing(false);
      return;
    }
    const next = parse(draft);
    if (next === value) {
      setEditing(false);
      return;
    }
    try {
      await onSave(next);
      setEditing(false);
    } catch {
      /* parent */
    }
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="number"
        min={min}
        step={step}
        className={
          "w-full min-w-[4rem] rounded-md border border-emerald-500 bg-white px-2 py-0.5 font-sans text-sm font-medium tabular-nums tracking-normal outline-none ring-1 ring-emerald-500/30 dark:bg-zinc-950 " +
          inputClassName
        }
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        disabled={disabled}
        onBlur={() => void finish(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void finish(true);
          }
          if (e.key === "Escape") {
            e.preventDefault();
            void finish(false);
          }
        }}
      />
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!disabled) setEditing(true);
      }}
      className={
        "inline-block border-b border-dashed border-zinc-300 font-sans text-sm font-medium tabular-nums tracking-normal hover:border-emerald-500 disabled:opacity-50 dark:border-zinc-600 " +
        className
      }
    >
      {value}
    </button>
  );
}
