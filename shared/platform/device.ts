/** Determines if the operating system is a mobile device (for opening links in apps). */
export const isMobileOperatingSystem = () => {
  if (typeof window === 'undefined') {
    return false;
  }
  return /Android|webOS|iPhone|iPad|iPod|Opera Mini/i.test(navigator.userAgent);
};

// Lets us check for unknown properties on the window object. Not based on the
// DOM lib's Window type, so the API, which type-checks this source without DOM
// types, can compile it.
declare const window: { [key: string]: unknown };

/**
 * Determine the mobile operating system.
 * This function returns one of 'iOS', 'Android', 'Windows Phone', or 'unknown'.
 *
 * @returns {String}
 */
export const getMobileOperatingSystem = () => {
  if (typeof window === 'undefined') {
    return 'unknown';
  }
  const userAgent = String(navigator.userAgent || (navigator as { vendor?: string }).vendor || window.opera);

  // Windows Phone must come first because its UA also contains "Android"
  if (/windows phone/i.test(userAgent)) {
    return 'Windows Phone';
  }

  if (/android/i.test(userAgent)) {
    return 'Android';
  }

  // iOS detection from: http://stackoverflow.com/a/9039885/177710
  if (/iPad|iPhone|iPod/.test(userAgent) && !window.MSStream) {
    return 'iOS';
  }

  return 'unknown';
};
