"use client";
import { useState } from "react";

/** Truncated hash/address chip with click-to-copy feedback. */
export function CopyChip({ value, href, hint }: { value: string; href?: string; hint?: string }) {
  const [copied, setCopied] = useState(false);
  const short = `${value.slice(0, 10)}…${value.slice(-8)}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  }
  return (
    <span className="chip-group">
      <button className="chip" onClick={copy} title={hint ?? value} type="button">
        <code>{short}</code>
        <span aria-hidden="true" className="chip__icon">{copied ? "✓" : "⧉"}</span>
        <span className="visually-hidden">{copied ? "Copied" : "Copy"}</span>
      </button>
      {href ? <a className="chip chip--link" href={href} rel="noreferrer" target="_blank">↗</a> : null}
    </span>
  );
}
