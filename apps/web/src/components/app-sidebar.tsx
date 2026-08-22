import { WalletSession } from "./wallet-session";

const destinations = ["Overview", "Invoices", "Payroll", "Reconciliation", "Ledger", "Reports", "Settings"];

export function AppSidebar() {
  return (
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="Credo home"><img className="brand-mark brand-mark-img" src="/logo.png" alt="Credo logo" width="36" height="36" /><span>Credo<small>VERIFIABLE SETTLEMENT</small></span></a>
      <p className="sidebar__label">OPERATIONS</p>
      <nav aria-label="Workspace">
        {destinations.map((name, index) => <a href={`/${name.toLowerCase()}`} key={name}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{name}</a>)}
      </nav>
      <WalletSession />
    </aside>
  );
}
