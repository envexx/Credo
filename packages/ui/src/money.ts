export const USDC_DECIMALS = 6;

/** Formats an atomic-unit amount as a human-readable token amount, e.g. 5000000000 -> "5,000.00 USDC". */
export function formatTokenAmount(amountAtomic: bigint | string, symbol = "USDC", decimals = USDC_DECIMALS): string {
  const raw = typeof amountAtomic === "bigint" ? amountAtomic.toString() : amountAtomic.trim();
  if (!/^\d+$/.test(raw)) return `${raw} ${symbol}`;
  const padded = raw.padStart(decimals + 1, "0");
  const whole = Number(padded.slice(0, padded.length - decimals)).toLocaleString("en-US");
  const fraction = padded.slice(padded.length - decimals);
  const trimmed = fraction.replace(/0+$/, "").padEnd(2, "0");
  return `${whole}.${trimmed} ${symbol}`;
}

/** Parses a user-entered decimal token amount ("5000", "5000.5") into an atomic-unit string. Throws on invalid input. */
export function parseTokenAmountToAtomic(input: string, decimals = USDC_DECIMALS): string {
  const value = input.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(value)) throw new Error("Invalid amount");
  const [whole, fraction = ""] = value.split(".");
  if (fraction.length > decimals) throw new Error("Invalid amount");
  const atomic = `${whole}${fraction.padEnd(decimals, "0")}`.replace(/^0+(?=\d)/, "");
  return atomic;
}
