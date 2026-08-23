"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Re-mounts workspace content on route change with a soft fade-in (SPA feel). */
export function WorkspaceMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="route-fade" key={pathname}>
      {children}
    </div>
  );
}
