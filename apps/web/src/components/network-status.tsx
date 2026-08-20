import { Badge } from "@proofpay/ui";

export function NetworkStatus() {
  return <div className="network-status" aria-label="Network status"><Badge tone="success">Sepolia</Badge><span>Creditcoin testnet</span></div>;
}
