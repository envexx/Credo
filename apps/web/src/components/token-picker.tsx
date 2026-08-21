const tokenAddress = process.env.NEXT_PUBLIC_SOURCE_USDC_ADDRESS ?? "";

export function TokenPicker() {
  return (
    <label>
      Settlement token
      <input required list="supported-tokens" defaultValue="USDC" pattern="USDC" title="Choose a supported token" autoComplete="off" />
      <input type="hidden" name="token" value={tokenAddress} />
      <datalist id="supported-tokens"><option value="USDC">USDC · Ethereum Sepolia</option></datalist>
      <small className="field-hint">USDC · Ethereum Sepolia · {tokenAddress ? `${tokenAddress.slice(0, 8)}…${tokenAddress.slice(-6)}` : "Token unavailable"}</small>
    </label>
  );
}
