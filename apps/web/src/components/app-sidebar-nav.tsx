"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const destinations = ["Overview", "Invoices", "Payroll", "Reconciliation", "Ledger", "Reports", "Settings"];

/**
 * SPA workspace nav: Next.js client-side routing (no page reloads),
 * active-route highlight, and a thin progress bar while navigating.
 */
export function AppSidebarNav() {
  const pathname = usePathname() ?? "";
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    // Route change completed -> hide progress bar.
    setNavigating(false);
  }, [pathname]);

  return (
    <>
      <p className="sidebar__label">OPERATIONS</p>
      <nav aria-label="Workspace">
        {destinations.map((name, index) => {
          const href = `/${name.toLowerCase()}`;
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={active ? "is-active" : ""}
              href={href}
              key={name}
              onClick={() => setNavigating(!active)}
            >
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              {name}
            </Link>
          );
        })}
      </nav>
      <div aria-hidden="true" className={navigating ? "route-progress is-active" : "route-progress"} />
    </>
  );
}
