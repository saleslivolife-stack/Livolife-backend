const { storefront } = require('../config/keys');

/**
 * Tells the storefront to rebuild its ISR homepage after a product/category
 * write. Callers await it before responding: on Vercel a fire-and-forget
 * request may never be sent. Never throws; resolves true on success.
 */
module.exports = async function revalidateStorefront(reason) {
  const { url, revalidateSecret } = storefront;
  if (!url || !revalidateSecret) {
    console.warn(`Storefront revalidate skipped (${reason}): STOREFRONT_URL or REVALIDATE_SECRET not set.`);
    return false;
  }
  // Tolerate a bare host ("www.livo.life") or a trailing slash in STOREFRONT_URL.
  const trimmed = url.trim();
  const base = (/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).replace(/\/+$/, '');
  try {
    const res = await fetch(`${base}/api/revalidate`, {
      method: 'POST',
      headers: { 'x-revalidate-secret': revalidateSecret },
      signal: AbortSignal.timeout(4000)
    });
    if (!res.ok) {
      console.warn(`Storefront revalidate failed (${reason}): HTTP ${res.status}`);
      return false;
    }
    console.log(`Storefront revalidated (${reason}).`);
    return true;
  } catch (err) {
    console.warn(`Storefront revalidate failed (${reason}):`, err.message);
    return false;
  }
};
