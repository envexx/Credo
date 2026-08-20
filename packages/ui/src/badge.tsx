import type { HTMLAttributes } from "react";

type Tone = "neutral" | "success" | "warning" | "danger";

export function Badge({ className = "", tone = "neutral", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={`badge badge--${tone} ${className}`} {...props} />;
}
