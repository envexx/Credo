import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";

type Tone = "primary" | "secondary" | "quiet";

export function Button({ className = "", tone = "primary", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return <button className={`button button--${tone} ${className}`} {...props} />;
}

export function ButtonLink({ className = "", tone = "primary", ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { tone?: Tone }) {
  return <a className={`button button--${tone} ${className}`} {...props} />;
}
