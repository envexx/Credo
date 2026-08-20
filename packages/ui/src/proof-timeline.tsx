const steps = [
  "Transaction found",
  "Source block confirmed",
  "Attestcoin proof generated",
  "Semantics validated",
  "Creditcoin receipt finalized",
  "Ledger posted",
];

export function ProofTimeline({ current }: { current: number }) {
  return (
    <ol className="proof-timeline" aria-label="Settlement progress">
      {steps.map((step, index) => (
        <li className={index < current ? "is-complete" : index === current ? "is-current" : ""} aria-current={index === current ? "step" : undefined} key={step}>
          <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{step}
        </li>
      ))}
    </ol>
  );
}
