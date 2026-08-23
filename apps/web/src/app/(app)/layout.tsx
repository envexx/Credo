import type { ReactNode } from "react";
import { AppSidebar } from "../../components/app-sidebar";
import { NetworkStatus } from "../../components/network-status";
import { WorkspaceMain } from "../../components/workspace-main";

export default function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="app-shell">
      <AppSidebar />
      <div className="workspace">
        <header className="workspace__bar"><NetworkStatus /><div><span>PUBLIC TESTNET</span><a href="/">Exit console ↗</a></div></header>
        <WorkspaceMain>{children}</WorkspaceMain>
      </div>
    </div>
  );
}
