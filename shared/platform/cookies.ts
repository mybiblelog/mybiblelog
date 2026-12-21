/** Parses a `Cookie` header (or `document.cookie`) into a name → decoded value map. */
export const parseCookieHeader = (cookieHeader: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) { continue; }
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) { continue; }
    const name = trimmed.slice(0, eqIdx).trim();
    const rawValue = trimmed.slice(eqIdx + 1);
    if (!name) { continue; }
    try {
      out[name] = decodeURIComponent(rawValue);
    }
    catch {
      out[name] = rawValue;
    }
  }
  return out;
};
