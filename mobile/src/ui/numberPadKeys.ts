// Pure input rules for the custom number pad.

/** Apply one key press ("0"–"9", ".", or "back") to a numeric string. */
export function applyKey(value: string, key: string, { allowDecimal = true, maxLength = 6 } = {}): string {
  if (key === 'back') return value.slice(0, -1);
  if (key === '.') {
    if (!allowDecimal || value.includes('.')) return value;
    return value === '' ? '0.' : value + '.';
  }
  if (value.length >= maxLength) return value;
  if (value === '0') return key; // no leading zeros
  const [, decimals] = value.split('.');
  if (decimals !== undefined && decimals.length >= 2) return value;
  return value + key;
}
