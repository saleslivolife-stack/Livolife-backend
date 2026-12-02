const { clientURL } = require('../config/keys').app;

/**
 * Tells the storefront to rebuild its ISR homepage after a product write.
 * Fire-and-forget: never blocks or fails the admin request. No-op unless
 * CLIENT_URL and REVALIDATE_SECRET are set (same secret as Livolife-user).
 */
module.exports = () => {
  const secret = process.env.REVALIDATE_SECRET;
  if (!clientURL || !secret) return;
  // Global fetch needs Node 18+. Never let this throw: it runs after the
  // product is already saved, so a throw would report a false failure.
  if (typeof fetch !== 'function') {
    console.warn('Storefront revalidate skipped: global fetch needs Node 18+.');
    return;
  }
  fetch(`${clientURL.replace(/\/$/, '')}/api/revalidate`, {
    method: 'POST',
    headers: { 'x-revalidate-secret': secret },
    signal: AbortSignal.timeout(5000)
  }).catch(err => console.warn('Storefront revalidate failed:', err.message));
};
