const destinations = ["Overview", "Invoices", "Payroll", "Reconciliation", "Ledger", "Reports", "Settings"];

export function AppSidebar() {
  return (
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="ProofPay home"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>ProofPay<small>SETTLEMENT OS</small></span></a>
      <p className="sidebar__label">OPERATIONS</p>
      <nav aria-label="Workspace">
        {destinations.map((name, index) => <a href={`/${name.toLowerCase()}`} key={name}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{name}</a>)}
      </nav>
      <div className="sidebar__org"><small>CONNECTED WORKSPACE</small><strong>Acme Operations</strong><span><i aria-hidden="true" />0x7A2…91F</span></div>
    </aside>
  );
}
