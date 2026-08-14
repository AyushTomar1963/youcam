/**
 * Dev-only counter for YouCam unit-spending calls.
 * Logs every call with a running total — never retries blindly.
 */
let unitSpendingCalls = 0;

export function logUnitSpend(operation: string): void {
  unitSpendingCalls += 1;
  if (process.env.NODE_ENV !== "production") {
    console.info(
      `[youcam-units] #${unitSpendingCalls} spend → ${operation}`,
    );
  }
}

export function getUnitSpendCount(): number {
  return unitSpendingCalls;
}
