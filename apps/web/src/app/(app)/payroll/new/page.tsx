"use client";
import { Button, Card } from "@proofpay/ui";
import { useRef, useState, type FormEvent } from "react";
export default function NewPayRunPage() {
  const [error, setError] = useState(""); const key = useRef("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); key.current ||= crypto.randomUUID(); const values = Object.fromEntries(new FormData(event.currentTarget));
    const items = String(values.items).split(/\r?\n/).filter(Boolean).map((line) => { const [receiver, amountAtomic] = line.split(",").map((part) => part.trim()); return { receiver, amountAtomic }; });
    const response = await fetch("/api/payruns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: values.token, expiresAt: values.expiresAt, items, idempotencyKey: key.current }) }); const result = await response.json(); if (!response.ok) return setError(result.error); location.href = `/payroll/${result.payRun.id}`;
  }
  return <main className="dashboard"><header className="page-heading"><div><p className="eyebrow">PAYROLL / NEW</p><h1>Create pay run</h1></div></header><Card><form className="operation-form" onSubmit={submit}><label>Token address<input required name="token" pattern="0x[0-9a-fA-F]{40}" /></label><label>Recipients (one address,amount per line)<textarea required name="items" rows={6} placeholder="0x123…,1000000" /></label><label>Expires at<input required name="expiresAt" type="datetime-local" /></label><Button type="submit">Create draft</Button>{error && <p role="alert">{error}</p>}</form></Card></main>;
}
