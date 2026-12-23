// Where the API lives.
//
// On the web the app is served by the same Express process that answers /api,
// so a relative path works. Inside a Capacitor native shell the page is served
// from capacitor://localhost (iOS) or http://localhost (Android), so a relative
// /api path would resolve against the webview itself and fail.
//
// REACT_APP_API_BASE_URL is baked in at build time. Native builds set it to the
// deployed API origin; web builds leave it empty and use relative paths.

const RAW_BASE_FALLBACK = '';

/** True when the bundle is running inside a Capacitor native shell. */
export function isNative() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

// Read at call time rather than module load. Create React App inlines
// `process.env.REACT_APP_*` wherever the expression appears, so this still
// gets baked in at build time, but it can also be overridden in tests.
function rawBase() {
  return process.env.REACT_APP_API_BASE_URL || RAW_BASE_FALLBACK;
}

/** Origin of the API, or '' when the app should use relative URLs. */
export function apiBase() {
  return rawBase().replace(/\/+$/, '');
}

/**
 * Join the API base with a path.
 *
 * Throws in a native shell when no base was configured, because a silent
 * relative request would fail with a confusing 404 from the webview instead of
 * telling the developer what is actually wrong.
 */
export function apiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const base = apiBase();

  if (!base && isNative()) {
    throw new Error(
      'REACT_APP_API_BASE_URL is not set. A native build cannot use relative API paths.',
    );
  }

  return `${base}${normalized}`;
}

export default apiUrl;
