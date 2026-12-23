import { apiUrl, apiBase, isNative } from './apiConfig';

describe('apiConfig', () => {
  const originalEnv = process.env.REACT_APP_API_BASE_URL;

  afterEach(() => {
    process.env.REACT_APP_API_BASE_URL = originalEnv;
    delete window.Capacitor;
  });

  it('uses a relative path when no base is configured (web build)', () => {
    delete process.env.REACT_APP_API_BASE_URL;
    expect(apiUrl('/api/pile')).toBe('/api/pile');
    expect(apiBase()).toBe('');
  });

  it('prefixes the configured origin (native build)', () => {
    process.env.REACT_APP_API_BASE_URL = 'https://api.example.com';
    expect(apiUrl('/api/pile')).toBe('https://api.example.com/api/pile');
  });

  it('does not double the slash when the base has a trailing slash', () => {
    process.env.REACT_APP_API_BASE_URL = 'https://api.example.com/';
    expect(apiUrl('/api/pile')).toBe('https://api.example.com/api/pile');
  });

  it('adds a leading slash to a path that lacks one', () => {
    process.env.REACT_APP_API_BASE_URL = 'https://api.example.com';
    expect(apiUrl('api/pile')).toBe('https://api.example.com/api/pile');
  });

  it('detects a Capacitor native shell', () => {
    window.Capacitor = { isNativePlatform: () => true };
    expect(isNative()).toBe(true);

    window.Capacitor = { isNativePlatform: () => false };
    expect(isNative()).toBe(false);
  });

  it('throws in a native shell when no API base was baked in', () => {
    delete process.env.REACT_APP_API_BASE_URL;
    window.Capacitor = { isNativePlatform: () => true };

    // A silent relative request would 404 against the webview itself, so this
    // has to fail loudly at build/run time instead.
    expect(() => apiUrl('/api/pile')).toThrow(/REACT_APP_API_BASE_URL/);
  });

  it('does not throw for the web build without a base', () => {
    delete process.env.REACT_APP_API_BASE_URL;
    delete window.Capacitor;
    expect(() => apiUrl('/api/pile')).not.toThrow();
  });
});
