/**
 * utils.js
 * Small, dependency-free helper functions shared across modules.
 */

/**
 * Format a numeric value for display: adds thousands separators,
 * trims floating-point noise, and falls back to exponential notation
 * for extremely large/small magnitudes.
 */
export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(value) || !isFinite(value)) {
    return 'Error';
  }

  const abs = Math.abs(value);

  // Extremely large/small numbers are shown in exponential form so the
  // display never overflows the calculator's width.
  if (abs !== 0 && (abs >= 1e15 || abs < 1e-9)) {
    return value.toExponential(6);
  }

  // Round to 10 decimal places to erase classic float artifacts (0.1 + 0.2).
  const rounded = Math.round((value + Number.EPSILON) * 1e10) / 1e10;
  const [intPart, decPart] = rounded.toString().split('.');
  const groupedInt = Number(intPart).toLocaleString('en-US');
  return decPart ? `${groupedInt}.${decPart}` : groupedInt;
}

/**
 * Convert a raw number into a plain numeric literal safe to splice back
 * into an expression string (no thousands separators, minimal noise).
 */
export function numberToLiteral(value) {
  if (!isFinite(value)) return '0';
  let str = parseFloat(value.toPrecision(12)).toString();
  if (str.includes('e')) {
    str = value.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
  }
  return str;
}

/** Replace internal operator characters with their pretty display glyphs. */
export function toDisplayExpression(expr) {
  return expr.replace(/\*/g, '×').replace(/\//g, '÷');
}

/** Generate a short, sufficiently-unique id for history entries. */
export function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
