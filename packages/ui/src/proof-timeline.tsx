const steps = [
  ["SOURCE", "Payment detected"],
  ["SOURCE", "Ethereum finalized"],
  ["PROOF", "Attestcoin generated"],
  ["POLICY", "Business rules passed"],
  ["SETTLEMENT", "Creditcoin finalized"],
  ["ACCOUNTING", "Ledger posted"],
];

export function ProofTimeline({ current }: { current: number }) {
  return (
    <ol className="proof-timeline" aria-label="Settlement progress">
      {steps.map(([phase, label], index) => (
        <li className={index < current ? "is-complete" : index === current ? "is-current" : ""} aria-current={index === current ? "step" : undefined} key={label}>
          <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><small>{phase}</small>{label}
        </li>
      ))}
    </ol>
  );
}
