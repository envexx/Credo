"use client";
import { Card } from "@proofpay/ui";
import { FormEvent, useState } from "react";
type Summary = { totals: { receivablesSettledAtomic: string; payrollPaidAtomic: string } };
export default function ReportsPage() {
  const [summary, setSummary] = useState<Summary | null>(null), [query, setQuery] = useState(""), [error, setError] = useState("");
  async function load(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const next = new URLSearchParams(new FormData(event.currentTarget) as never).toString(); const r = await fetch(`/api/reports?${next}`), body = await r.json(); if (r.ok) { setSummary(body); setQuery(next); } else setError(body.error); }
  return <main className="dashboard"><header className="page-heading"><div><p className="eyebrow">FINANCE / REPORTS</p><h1>Period report</h1></div></header><form onSubmit={load} className="period-form"><label>From<input name="from" type="date" required /></label><label>To (exclusive)<input name="to" type="date" required /></label><button className="button button--secondary">Build report</button>{query && <a className="button button--quiet" href={`/api/reports?${query}&format=csv`}>Export CSV</a>}</form>{error && <p role="alert">{error}</p>}{summary && <section className="metric-grid"><Card><small>RECEIVABLES SETTLED</small><strong>{summary.totals.receivablesSettledAtomic}</strong><span>atomic units</span></Card><Card><small>PAYROLL PAID</small><strong>{summary.totals.payrollPaidAtomic}</strong><span>atomic units</span></Card></section>}</main>;
}
