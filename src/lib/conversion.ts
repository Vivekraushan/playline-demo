type DecimalString = string;

export function parsePositiveDecimal(value: DecimalString): bigint {
  if (!/^\d+(?:\.\d{1,12})?$/.test(value)) throw new Error("Invalid decimal amount");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole || "0") * 1_000_000_000_000n + BigInt((fraction + "000000000000").slice(0, 12));
}

export function formatDecimal(value: bigint, scale = 12): string {
  const divisor = 10n ** BigInt(scale);
  const whole = value / divisor;
  const fraction = (value % divisor).toString().padStart(scale, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

export function calculateConversion(
  sourceAmount: DecimalString,
  exchangeRate: DecimalString,
  feeBasisPoints: number,
): { destinationAmount: string; feeAmount: string } {
  if (!Number.isInteger(feeBasisPoints) || feeBasisPoints < 0 || feeBasisPoints > 10_000) {
    throw new Error("Invalid fee basis points");
  }
  const amount = parsePositiveDecimal(sourceAmount);
  const rate = parsePositiveDecimal(exchangeRate);
  if (amount <= 0n || rate <= 0n) throw new Error("Amount and exchange rate must be positive");

  const destinationBeforeFee = (amount * rate) / 1_000_000_000_000n;
  const fee = (destinationBeforeFee * BigInt(feeBasisPoints)) / 10_000n;
  const destinationAmount = destinationBeforeFee - fee;
  if (destinationAmount <= 0n) throw new Error("Converted amount is too small");

  return {
    destinationAmount: formatDecimal(destinationAmount),
    feeAmount: formatDecimal(fee),
  };
}

export function quoteIsExpired(expiresAt: string, now = new Date()): boolean {
  const timestamp = Date.parse(expiresAt);
  return !Number.isFinite(timestamp) || timestamp <= now.getTime();
}
