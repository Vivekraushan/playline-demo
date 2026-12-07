import assert from "node:assert/strict";
import test from "node:test";
import { calculateConversion, quoteIsExpired } from "../src/lib/conversion";
import { assertRealPaymentsDisabled, getPaymentFeatureFlags } from "../src/lib/payment-feature-flags";
import { disabledPaymentGuard, REAL_PAYMENT_ERROR } from "../src/lib/payment-architecture";

test("calculates INR to token conversion with fees", () => {
  const result = calculateConversion("1000", "0.012", 50);
  assert.equal(result.destinationAmount, "11.94");
  assert.equal(result.feeAmount, "0.06");
});

test("rejects invalid conversion values", () => {
  assert.throws(() => calculateConversion("-1", "1", 50), /Invalid decimal/);
  assert.throws(() => calculateConversion("1", "0", 50), /positive/);
});

test("detects expired conversion quotes", () => {
  assert.equal(quoteIsExpired("2020-01-01T00:00:00Z", new Date("2026-01-01T00:00:00Z")), true);
  assert.equal(quoteIsExpired("2030-01-01T00:00:00Z", new Date("2026-01-01T00:00:00Z")), false);
});

test("all real payment feature flags are disabled by default", () => {
  assert.doesNotThrow(() => assertRealPaymentsDisabled(getPaymentFeatureFlags({})));
});

test("real payment activation is rejected when a flag is enabled", () => {
  assert.throws(
    () => assertRealPaymentsDisabled(getPaymentFeatureFlags({ PAYMENTS_CRYPTO_WITHDRAWALS: "true" })),
    /activation refused/,
  );
});

test("real payment providers fail closed", () => {
  assert.throws(disabledPaymentGuard, new RegExp(REAL_PAYMENT_ERROR));
});
