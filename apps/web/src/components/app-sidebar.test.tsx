import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppSidebar } from "./app-sidebar";

it("links every operations destination", () => {
  const html = renderToStaticMarkup(<AppSidebar />);
  for (const name of ["Overview", "Invoices", "Payroll", "Reconciliation", "Ledger", "Reports", "Settings"]) expect(html).toContain(`>${name}<`);
});
