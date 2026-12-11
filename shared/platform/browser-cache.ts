// Only checked for existence, to skip caching outside a browser. Declared here
// rather than taken from the DOM lib so the API, which type-checks this source
// without DOM types, can compile it.
declare const window: unknown;

const setBrowserCache = (key: string, value: string, expirationInMinutes: number) => {
  if (typeof window === 'undefined') {
    return;
  }

  const now = new Date();
  const item: { value: string, expiration: number } = {
    value,
    expiration: now.getTime() + expirationInMinutes * 60000,
  };
  sessionStorage.setItem(key, JSON.stringify(item));
};

const getBrowserCache = (key: string) => {
  if (typeof window === 'undefined') {
    return null;
  }

  const itemString = sessionStorage.getItem(key);
  if (!itemString) {
    return null;
  }
  try {
    const item = JSON.parse(itemString);
    const now = new Date();
    if (now.getTime() > item.expiration) {
      sessionStorage.removeItem(key);
      return null;
    }
    return item.value;
  }
  catch {
    // Corrupted or foreign JSON (extensions, stale schema, tampering) — drop it
    sessionStorage.removeItem(key);
    return null;
  }
};

const deleteBrowserCache = (key: string) => {
  if (typeof window === 'undefined') {
    return;
  }

  sessionStorage.removeItem(key);
};

const BrowserCache = {
  set: setBrowserCache,
  get: getBrowserCache,
  delete: deleteBrowserCache,
};

export default BrowserCache;
