"use client";

import { Button, Card } from "@proofpay/ui";
import { useCallback, useEffect, useState, type FormEvent } from "react";

const roles = ["OWNER", "ADMIN", "APPROVER", "ACCOUNTANT", "VIEWER"] as const;
type Role = (typeof roles)[number];
type Member = { id: string; walletAddress: string; role: Role; createdAt: string };
type Workspace = { organization: { receiverAddress: string }; member: { role: Role } };

export default function SettingsPage() {
  const [workspace, setWorkspace] = useState<Workspace>();
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const [workspaceResponse, membersResponse] = await Promise.all([fetch("/api/organizations/current"), fetch("/api/organizations/current/members")]);
    const workspaceBody = await workspaceResponse.json(); const membersBody = await membersResponse.json();
    if (!workspaceResponse.ok || !membersResponse.ok) throw new Error(workspaceBody.error ?? membersBody.error);
    setWorkspace(workspaceBody); setMembers(membersBody.members);
  }, []);
  useEffect(() => { load().catch((reason) => setError(reason.message)); }, [load]);
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy("add"); const form = event.currentTarget;
    const response = await fetch("/api/organizations/current/members", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const body = await response.json(); setBusy(""); if (!response.ok) return setError(body.error); form.reset(); await load();
  }
  async function change(memberId: string, role: Role) {
    setError(""); setBusy(memberId); const response = await fetch("/api/organizations/current/members", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ memberId, role }) });
    const body = await response.json(); setBusy(""); if (!response.ok) return setError(body.error); await load();
  }
  const isOwner = workspace?.member.role === "OWNER";
  return <main className="dashboard">
    <header className="page-heading"><div><p className="eyebrow">WORKSPACE / CONTROL</p><h1>Organization settings</h1><p>Separate payment creation, approval, accounting, and read-only access.</p></div></header>
    {error && <p className="badge badge--danger" role="alert">{error}</p>}
    <div className="settings-grid">
      <Card><div className="card-heading"><div><p className="eyebrow">TREASURY DESTINATION</p><h2>Receiver wallet</h2></div><span className="badge">OWNER CONTROLLED</span></div><p>Canonical settlement receiver. A fresh owner signature is required before it can change.</p><code>{workspace?.organization.receiverAddress ?? "Loading…"}</code></Card>
      <Card><div className="card-heading"><div><p className="eyebrow">ACCESS POLICY</p><h2>Workspace members</h2></div><span className="badge badge--success">{members.length} ACTIVE</span></div>
        <div className="table-scroll"><table className="table"><thead><tr><th>Wallet</th><th>Role</th><th>Joined</th></tr></thead><tbody>{members.map((member) => <tr key={member.id}><td><code>{member.walletAddress}</code></td><td>{isOwner ? <select aria-label={`Role for ${member.walletAddress}`} disabled={busy === member.id} value={member.role} onChange={(event) => change(member.id, event.target.value as Role)}>{roles.map((role) => <option key={role}>{role}</option>)}</select> : <span className="badge">{member.role}</span>}</td><td>{new Date(member.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>
        {isOwner && <form className="member-form" onSubmit={add}><label>Wallet address<input required name="walletAddress" placeholder="0x…" /></label><label>Role<select name="role" defaultValue="VIEWER">{roles.filter((role) => role !== "OWNER").map((role) => <option key={role}>{role}</option>)}</select></label><Button disabled={busy === "add"} type="submit">{busy === "add" ? "Adding…" : "Add member"}</Button></form>}
      </Card>
    </div>
  </main>;
}
