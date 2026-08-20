"use client";
import { Badge, Card, Table } from "@proofpay/ui";
import { FormEvent, useEffect, useState } from "react";
type Item = { id: string; code: string; differenceAtomic: string | null; createdAt: string; resolvedAt: string | null; resolutionNote: string | null; settlement: { sourceTxHash: string } | null };
export default function ReconciliationPage() {
  const [items, setItems] = useState<Item[]>([]), [error, setError] = useState("");
  const load = () => fetch("/api/reconciliation").then(async r => { const b = await r.json(); if (!r.ok) throw new Error(b.error); setItems(b.exceptions); }).catch(e => setError(e.message));
  useEffect(() => { void load(); }, []);
  async function resolve(event: FormEvent<HTMLFormElement>, id: string) { event.preventDefault(); const note = String(new FormData(event.currentTarget).get("note") ?? ""); const r = await fetch("/api/reconciliation", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, note }) }); if (r.ok) load(); else setError((await r.json()).error); }
  return <main className="dashboard"><header className="page-heading"><div><p className="eyebrow">OPERATIONS / RECONCILIATION</p><h1>Exceptions</h1></div></header>{error && <p role="alert">{error}</p>}<Card><Table><thead><tr><th>Code</th><th>Difference</th><th>Transaction</th><th>Status / action</th></tr></thead><tbody>{items.map(item => <tr key={item.id}><td>{item.code}</td><td>{item.differenceAtomic ?? "—"}</td><td>{item.settlement?.sourceTxHash.slice(0, 12) ?? "—"}</td><td>{item.resolvedAt ? <Badge tone="success">Resolved</Badge> : <form onSubmit={e => resolve(e, item.id)} className="inline-action"><input name="note" required maxLength={500} aria-label={`Resolution note for ${item.code}`} /><button className="button button--secondary">Resolve</button></form>}</td></tr>)}</tbody></Table>{!items.length && !error && <p className="muted">No reconciliation exceptions.</p>}</Card></main>;
}
