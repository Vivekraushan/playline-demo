export type PaymentFeatureFlags = {
  fiatDeposits: boolean;
  cryptoConversion: boolean;
  cryptoDeposits: boolean;
  cryptoWithdrawals: boolean;
  fiatWithdrawals: boolean;
  betting: boolean;
};

function isEnabled(value: string | undefined): boolean {
  return value === "true";
}

export function getPaymentFeatureFlags(env: Record<string, string | undefined> = process.env): PaymentFeatureFlags {
  return {
    fiatDeposits: isEnabled(env.PAYMENTS_FIAT_DEPOSITS),
    cryptoConversion: isEnabled(env.PAYMENTS_CRYPTO_CONVERSION),
    cryptoDeposits: isEnabled(env.PAYMENTS_CRYPTO_DEPOSITS),
    cryptoWithdrawals: isEnabled(env.PAYMENTS_CRYPTO_WITHDRAWALS),
    fiatWithdrawals: isEnabled(env.PAYMENTS_FIAT_WITHDRAWALS),
    betting: isEnabled(env.PAYMENTS_BETTING),
  };
}

export function assertRealPaymentsDisabled(flags: PaymentFeatureFlags = getPaymentFeatureFlags()): void {
  const enabled = Object.entries(flags).filter(([, value]) => value);
  if (enabled.length > 0) {
    throw new Error(`Real-money/payment activation refused. Enabled flags: ${enabled.map(([key]) => key).join(", ")}`);
  }
}
