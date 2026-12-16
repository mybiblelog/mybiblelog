/**
 * True when `value` is a strict `YYYY-MM-DD` string naming a real calendar date.
 *
 * Not `dayjs(value, 'YYYY-MM-DD', true)`: without the `customParseFormat`
 * plugin dayjs ignores the format and rolls `2024-02-30` over to March.
 */
export const isISODate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) { return false; }
  const date = new Date(`${value}T00:00:00Z`);
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value);
};
