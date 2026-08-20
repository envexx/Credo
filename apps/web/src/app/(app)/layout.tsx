import type { ReactNode } from "react";
import { AppSidebar } from "../../components/app-sidebar";
import { NetworkStatus } from "../../components/network-status";

export default function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="app-shell">
      <AppSidebar />
      <div className="workspace">
        <header className="workspace__bar"><NetworkStatus /><span>Proof-first operations</span></header>
        {children}
      </div>
    </div>
  );
}
