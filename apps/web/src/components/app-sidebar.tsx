import { AppSidebarNav } from "./app-sidebar-nav";
import { WalletSession } from "./wallet-session";

export function AppSidebar() {
  return (
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="Credo home"><img className="brand-mark brand-mark-img" src="/logo.png" alt="Credo logo" width="36" height="36" /><span>Credo<small>VERIFIABLE SETTLEMENT</small></span></a>
      <AppSidebarNav />
      <WalletSession />
    </aside>
  );
}
