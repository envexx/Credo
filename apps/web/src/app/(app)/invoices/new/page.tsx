"use client";
import { Button, Card } from "@proofpay/ui";
import { useRef, useState, type FormEvent } from "react";
export default function NewInvoicePage() {
  const [error, setError] = useState("");
  const key = useRef("");
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setError(""); key.current ||= crypto.randomUUID(); const body = { ...Object.fromEntries(new FormData(event.currentTarget)), idempotencyKey: key.current }; const response = await fetch("/api/invoices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const result = await response.json(); if (!response.ok) return setError(result.error); location.href = `/invoices/${result.invoice.id}`; }
  return <main className="dashboard"><header className="page-heading"><div><p className="eyebrow">INVOICES / NEW</p><h1>Create invoice</h1></div></header><Card><form className="operation-form" onSubmit={submit}><label>Token address<input required name="token" pattern="0x[0-9a-fA-F]{40}" /></label><label>Receiver address<input required name="receiver" pattern="0x[0-9a-fA-F]{40}" /></label><label>Amount in atomic units<input required name="amountAtomic" inputMode="numeric" pattern="[0-9]+" /></label><label>Expires at<input required name="expiresAt" type="datetime-local" /></label><Button type="submit">Create draft</Button>{error && <p role="alert">{error}</p>}</form></Card></main>;
}
