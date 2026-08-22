import { Badge } from "@credo/ui";

export function NetworkStatus() {
  return <div className="network-status" aria-label="Network status"><Badge tone="success">SOURCE · SEPOLIA</Badge><span>SETTLEMENT · CREDITCOIN</span></div>;
}
