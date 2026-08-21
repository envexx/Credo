import { CapturePaymentForm } from "../../../components/capture-payment-form";

export default async function CapturePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams; const sourceChainKey = typeof query.sourceChainKey === "string" ? query.sourceChainKey : ""; const sourceTxHash = typeof query.sourceTxHash === "string" ? query.sourceTxHash.toLowerCase() : "";
  const valid = /^[1-9][0-9]*$/.test(sourceChainKey) && /^0x[0-9a-f]{64}$/.test(sourceTxHash);
  return <main id="main-content" className="dashboard"><header className="page-heading"><div><p className="eyebrow">EXTENSION / CAPTURE</p><h1>Match payment</h1><p>Connect an explorer transaction to its operational obligation.</p></div></header>{valid ? <CapturePaymentForm sourceChainKey={sourceChainKey} sourceTxHash={sourceTxHash} /> : <p role="alert">Invalid payment context.</p>}</main>;
}
