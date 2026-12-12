/**
 * Shared PKR currency formatting helper for backend reports, logs, and responses.
 */
export function formatCurrency(amount: number, showDecimals = false): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safeAmount);
  return `Rs. ${formatted}`;
}
