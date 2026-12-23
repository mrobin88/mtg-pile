// Native-shell behavior that the browser build does not need.
//
// Everything here is a no-op on the web, so the same bundle runs in both
// places without branching at call sites.

import { Capacitor } from '@capacitor/core';

let initialized = false;

/**
 * Configure the status bar and splash screen for the native shell.
 */
export async function setupNativeShell() {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    // The app is light-backgrounded, so dark status bar content stays legible.
    await StatusBar.setStyle({ style: Style.Light });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#f8f6f3' });
    }
  } catch (error) {
    console.warn('Status bar setup skipped:', error.message);
  }

  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();
  } catch (error) {
    console.warn('Splash screen hide skipped:', error.message);
  }
}

/**
 * Android hardware back button.
 *
 * Without this, pressing back closes the app from any screen, which feels
 * broken. This walks the history first and only exits from the root route.
 */
export async function setupBackButton() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;

  try {
    const { App: CapacitorApp } = await import('@capacitor/app');
    await CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack && window.history.length > 1) {
        window.history.back();
        return;
      }
      CapacitorApp.exitApp();
    });
  } catch (error) {
    console.warn('Back button setup skipped:', error.message);
  }
}

/**
 * Register the app plugin's URL open handler, used to refresh state when the
 * OS resumes a killed app.
 */
export async function setupResumeHandler(onResume) {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const { App: CapacitorApp } = await import('@capacitor/app');
    await CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive && typeof onResume === 'function') onResume();
    });
  } catch (error) {
    console.warn('Resume handler setup skipped:', error.message);
  }
}

/** Runs all native setup exactly once. */
export async function initializeNative(onResume) {
  if (initialized) return;
  initialized = true;

  await setupNativeShell();
  await setupBackButton();
  await setupResumeHandler(onResume);
}

export default initializeNative;
