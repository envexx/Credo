export default function SettingsPage() {
  return (
    <main>
      <header>
        <h1>Organization settings</h1>
        <p>Manage security-sensitive organization details.</p>
      </header>
      <section aria-labelledby="receiver-wallet-heading">
        <h2 id="receiver-wallet-heading">Receiver wallet</h2>
        <p>The owner wallet must provide a fresh signature before the canonical receiver can change.</p>
      </section>
    </main>
  );
}
