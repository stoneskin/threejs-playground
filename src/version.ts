// Build stamp injected by vite.config.ts `define` at build time.
// Shown in the page corner so a stale cached page is obvious at a glance:
// if the stamp does not change after a deploy, the browser served cache.
declare const __APP_VERSION__: string;
declare const __BUILD_TIME__: string;

export const BUILD_STAMP = `v${__APP_VERSION__} · built ${__BUILD_TIME__}`;

export function showVersionBadge(): void {
  const badge = document.createElement('div');
  badge.textContent = BUILD_STAMP;
  badge.style.cssText = [
    'position:fixed',
    'right:10px',
    'top:8px',
    'z-index:9999',
    'font:11px/1.4 ui-monospace,monospace',
    'color:rgba(232,238,244,.55)',
    'pointer-events:none',
    'text-shadow:0 1px 4px rgba(0,0,0,.8)',
  ].join(';');
  document.body.appendChild(badge);
}
