"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type Props = {
  value: string;
  onSave: (next: string) => void | Promise<void>;
  disabled?: boolean;
  multiline?: boolean;
  /** Shown when value is empty (display mode). */
  emptyHint?: string;
  className?: string;
  inputClassName?: string;
};

export function InlineEditableText({
  value,
  onSave,
  disabled,
  multiline,
  emptyHint = "Click to edit",
  className = "",
  inputClassName = "",
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      if ("select" in inputRef.current) inputRef.current.select();
    }
  }, [editing]);

  const finish = async (commit: boolean) => {
    if (!commit) {
      setDraft(value);
      setEditing(false);
      return;
    }
    const next = draft;
    if (next === value) {
      setEditing(false);
      return;
    }
    try {
      await onSave(next);
      setEditing(false);
    } catch {
      /* parent shows error */
    }
  };

  if (editing) {
    const baseInput =
      "w-full rounded-md border border-emerald-500 bg-white px-2 py-1 font-sans text-sm font-medium text-zinc-900 outline-none ring-1 ring-emerald-500/30 dark:bg-zinc-950 dark:text-zinc-100 " +
      inputClassName;
    if (multiline) {
      return (
        <textarea
          ref={inputRef as RefObject<HTMLTextAreaElement>}
          rows={4}
          className={baseInput}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={disabled}
          onBlur={() => void finish(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              void finish(false);
            }
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void finish(true);
            }
          }}
        />
      );
    }
    return (
      <input
        ref={inputRef as RefObject<HTMLInputElement>}
        type="text"
        className={baseInput}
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

  const display = value.trim() ? value : emptyHint;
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
        "inline-block max-w-full text-left font-sans font-medium transition-colors hover:text-emerald-700 disabled:opacity-50 dark:hover:text-emerald-400 " +
        (!value.trim()
          ? "italic text-zinc-400 dark:text-zinc-500 "
          : "border-b border-dashed border-zinc-300 hover:border-emerald-500 dark:border-zinc-600 ") +
        className
      }
    >
      {display}
    </button>
  );
}
