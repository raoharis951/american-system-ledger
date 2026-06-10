/**
 * API Gateway Utility
 * Dynamically resolves relative versus absolute URL contexts for cross-platform support.
 * Essential for native Android/iOS Capacitor runs pointing back to our cloud server backend.
 */

// Stable Cloud Run production server URL of this container
export const CLOUD_RUN_URL = "https://ais-dev-zhz7lqsl5zlxkpukabqksn-228622194224.asia-southeast1.run.app";

export function getApiBaseUrl(): string {
  // Check if saved in localStorage
  const customUrl = localStorage.getItem('american_system_custom_api_url');
  if (customUrl) {
    return customUrl;
  }

  // Detect if running in desktop browser web view vs inside local mobile simulation/assets
  const isLocalMobile = 
    window.location.hostname === 'localhost' || 
    window.location.hostname === '127.0.0.1' ||
    window.location.protocol === 'file:' || 
    window.location.protocol === 'capacitor:' || 
    window.location.protocol === 'chrome-extension:';

  // If local, we can't use relative paths. We must point to the active hosted server!
  if (isLocalMobile) {
    // If we're visiting via web localhost port 3000, we can use relative. Otherwise, point to Cloud Run.
    if (window.location.port === '3000') {
      return '';
    }
    return CLOUD_RUN_URL;
  }

  // Standard web use relative route
  return '';
}

export function getApiUrl(path: string): string {
  const base = getApiBaseUrl();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${cleanPath}`;
}
