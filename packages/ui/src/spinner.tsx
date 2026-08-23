export function Spinner({ label }: { label?: string }) {
  return (
    <span className="spinner" role="status" aria-label={label ?? "Loading"}>
      <i aria-hidden="true" />
      {label ? <small>{label}</small> : null}
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />;
}

export function RouteFallback() {
  return (
    <main className="dashboard" aria-busy="true">
      <header className="page-heading">
        <div>
          <Skeleton className="skeleton--eyebrow" />
          <Skeleton className="skeleton--title" />
        </div>
      </header>
      <div className="card skeleton-card">
        <Skeleton className="skeleton--line" />
        <Skeleton className="skeleton--line skeleton--line-short" />
        <Skeleton className="skeleton--line skeleton--line-short" />
      </div>
    </main>
  );
}
