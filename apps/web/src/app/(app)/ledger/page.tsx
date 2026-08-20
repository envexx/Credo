"use client";
import { Card, Table } from "@proofpay/ui";
import { FormEvent, useState } from "react";
type Entry = { id: string; postedAt: string; description: string; settlement: { obligationKind: string; obligationId: string }; lines: { id: string; side: string; amountAtomic: string; account: { code: string } }[] };
export default function LedgerPage() {
  const [entries, setEntries] = useState<Entry[]>([]), [error, setError] = useState("");
  async function load(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const query = new URLSearchParams(new FormData(event.currentTarget) as never); query.set("format", "ledger"); const r = await fetch(`/api/reports?${query}`), body = await r.json(); r.ok ? setEntries(body.entries) : setError(body.error); }
  return <main className="dashboard"><header className="page-heading"><div><p className="eyebrow">FINANCE / LEDGER</p><h1>Journal</h1></div></header><PeriodForm onSubmit={load} />{error && <p role="alert">{error}</p>}<Card><Table><thead><tr><th>Posted</th><th>Reference</th><th>Account</th><th>Side</th><th>Amount</th></tr></thead><tbody>{entries.flatMap(entry => entry.lines.map(line => <tr key={line.id}><td>{entry.postedAt.slice(0, 10)}</td><td>{entry.settlement.obligationKind} / {entry.settlement.obligationId}</td><td>{line.account.code}</td><td>{line.side}</td><td>{line.amountAtomic}</td></tr>))}</tbody></Table></Card></main>;
}
function PeriodForm({ onSubmit }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void }) { return <form onSubmit={onSubmit} className="period-form"><label>From<input name="from" type="date" required /></label><label>To (exclusive)<input name="to" type="date" required /></label><button className="button button--secondary">Load</button></form>; }
