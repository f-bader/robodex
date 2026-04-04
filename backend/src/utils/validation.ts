/**
 * Safely parse an integer ID from a route parameter or request body value.
 * Returns the parsed number, or null if the value is missing, not a valid
 * integer, or not a positive number.
 */
export function parseId(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  const num = typeof value === 'number' ? value : parseInt(String(value), 10);
  if (isNaN(num) || !isFinite(num) || num <= 0) return null;
  return num;
}
