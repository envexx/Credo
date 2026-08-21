"use client";

import { Button, Card } from "@proofpay/ui";
import { useCallback, useEffect, useState, type FormEvent } from "react";

const roles = ["OWNER", "ADMIN", "APPROVER", "ACCOUNTANT", "VIEWER"] as const;
type Role = (typeof roles)[number];
type Member = { id: string; walletAddress: string; role: Role; createdAt: string };
type Beneficiary = { id: string; address: string; chainKey: string; verifiedAt: string | null; counterparty: { name: string } };
type Workspace = { organization: { receiverAddress: string; approvalQuorum: number; maxPayRunAmountAtomic: string | null; sourceChainKey: string | null }; member: { role: Role } };

export default function SettingsPage() {
  const [workspace, setWorkspace] = useState<Workspace>();
  const [members, setMembers] = useState<Member[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const [workspaceResponse, membersResponse, beneficiaryResponse] = await Promise.all([fetch("/api/organizations/current"), fetch("/api/organizations/current/members"), fetch("/api/beneficiaries")]);
    const workspaceBody = await workspaceResponse.json(); const membersBody = await membersResponse.json(); const beneficiaryBody = await beneficiaryResponse.json();
    if (!workspaceResponse.ok || !membersResponse.ok || !beneficiaryResponse.ok) throw new Error(workspaceBody.error ?? membersBody.error ?? beneficiaryBody.error);
    setWorkspace(workspaceBody); setMembers(membersBody.members); setBeneficiaries(beneficiaryBody.beneficiaries);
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
  async function savePolicy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy("policy");
    const response = await fetch("/api/organizations/current/policy", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) });
    const body = await response.json(); setBusy(""); if (!response.ok) return setError(body.error); await load();
  }
  async function addBeneficiary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy("beneficiary"); const form = event.currentTarget;
    const response = await fetch("/api/beneficiaries", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const body = await response.json(); setBusy(""); if (!response.ok) return setError(body.error); form.reset(); await load();
  }
  async function verifyBeneficiary(walletId: string) {
    setError(""); setBusy(walletId); const response = await fetch("/api/beneficiaries", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ walletId }) });
    const body = await response.json(); setBusy(""); if (!response.ok) return setError(body.error); await load();
  }
  const isOwner = workspace?.member.role === "OWNER";
  return <main className="dashboard">
    <header className="page-heading"><div><p className="eyebrow">WORKSPACE / CONTROL</p><h1>Organization settings</h1><p>Separate payment creation, approval, accounting, and read-only access.</p></div></header>
    {error && <p className="badge badge--danger" role="alert">{error}</p>}
    <div className="settings-grid">
      <Card><div className="card-heading"><div><p className="eyebrow">TREASURY DESTINATION</p><h2>Receiver wallet</h2></div><span className="badge">OWNER CONTROLLED</span></div><p>Canonical settlement receiver. A fresh owner signature is required before it can change.</p><code>{workspace?.organization.receiverAddress ?? "Loading…"}</code></Card>
      <Card><div className="card-heading"><div><p className="eyebrow">PAYMENT GUARDRAILS</p><h2>Approval policy</h2></div><span className="badge">ENFORCED SERVER-SIDE</span></div><p>Require independent approvers and reject payroll above the atomic-unit ceiling.</p>{workspace && <form className="member-form" onSubmit={savePolicy}><label>Approvals required<input disabled={!isOwner} min="1" max="10" name="approvalQuorum" type="number" defaultValue={workspace.organization.approvalQuorum} /></label><label>Maximum pay run<input disabled={!isOwner} min="1" name="maxPayRunAmountAtomic" inputMode="numeric" placeholder="No limit" defaultValue={workspace.organization.maxPayRunAmountAtomic ?? ""} /></label>{isOwner && <Button disabled={busy === "policy"} type="submit">{busy === "policy" ? "Saving…" : "Save policy"}</Button>}</form>}</Card>
      <Card><div className="card-heading"><div><p className="eyebrow">ACCESS POLICY</p><h2>Workspace members</h2></div><span className="badge badge--success">{members.length} ACTIVE</span></div>
        <div className="table-scroll"><table className="table"><thead><tr><th>Wallet</th><th>Role</th><th>Joined</th></tr></thead><tbody>{members.map((member) => <tr key={member.id}><td><code>{member.walletAddress}</code></td><td>{isOwner ? <select aria-label={`Role for ${member.walletAddress}`} disabled={busy === member.id} value={member.role} onChange={(event) => change(member.id, event.target.value as Role)}>{roles.map((role) => <option key={role}>{role}</option>)}</select> : <span className="badge">{member.role}</span>}</td><td>{new Date(member.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>
        {isOwner && <form className="member-form" onSubmit={add}><label>Wallet address<input required name="walletAddress" placeholder="0x…" /></label><label>Role<select name="role" defaultValue="VIEWER">{roles.filter((role) => role !== "OWNER").map((role) => <option key={role}>{role}</option>)}</select></label><Button disabled={busy === "add"} type="submit">{busy === "add" ? "Adding…" : "Add member"}</Button></form>}
      </Card>
      <Card><div className="card-heading"><div><p className="eyebrow">ADDRESS BOOK</p><h2>Verified beneficiaries</h2></div><span className="badge">{beneficiaries.filter(({ verifiedAt }) => verifiedAt).length} VERIFIED</span></div>
        <div className="table-scroll"><table className="table"><thead><tr><th>Name</th><th>Wallet</th><th>Verification</th></tr></thead><tbody>{beneficiaries.map((beneficiary) => <tr key={beneficiary.id}><td><strong>{beneficiary.counterparty.name}</strong></td><td><code>{beneficiary.address}</code></td><td>{beneficiary.verifiedAt ? <span className="badge badge--success">VERIFIED</span> : ["OWNER", "APPROVER"].includes(workspace?.member.role ?? "") ? <Button disabled={busy === beneficiary.id} onClick={() => verifyBeneficiary(beneficiary.id)}>Verify</Button> : <span className="badge badge--warning">PENDING</span>}</td></tr>)}</tbody></table></div>
        {["OWNER", "ADMIN"].includes(workspace?.member.role ?? "") && workspace?.organization.sourceChainKey && <form className="member-form" onSubmit={addBeneficiary}><input name="chainKey" type="hidden" value={workspace.organization.sourceChainKey} /><label>Beneficiary name<input required name="name" placeholder="Contributor or vendor" /></label><label>Wallet address<input required name="address" placeholder="0x…" /></label><Button disabled={busy === "beneficiary"} type="submit">{busy === "beneficiary" ? "Adding…" : "Add beneficiary"}</Button></form>}
      </Card>
    </div>
  </main>;
}
