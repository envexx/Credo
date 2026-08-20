const destinations = ["Overview", "Invoices", "Payroll", "Reconciliation", "Ledger", "Reports", "Settings"];

export function AppSidebar() {
  return (
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="ProofPay home"><span>PP</span>ProofPay</a>
      <nav aria-label="Workspace">
        {destinations.map((name) => (
          <a href={`/${name.toLowerCase()}`} key={name}>{name}<span aria-hidden="true">↗</span></a>
        ))}
      </nav>
      <div className="sidebar__org"><small>ORGANIZATION</small><strong>Acme Operations</strong><span>0x7A2…91F</span></div>
    </aside>
  );
}
