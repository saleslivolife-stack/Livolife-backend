const { storefront } = require('../config/keys');

/**
 * Tells the storefront to rebuild its ISR homepage after a product/category
 * write. Callers await it before responding: on Vercel a fire-and-forget
 * request may never be sent. Never throws; resolves true on success.
 */
module.exports = async function revalidateStorefront(reason) {
  const { revalidateSecret } = storefront;
  if (!revalidateSecret) {
    console.warn(`Storefront revalidate skipped (${reason}): REVALIDATE_SECRET not set.`);
    return false;
  }
  // Tolerate a bare host ("www.livo.life") or a trailing slash in STOREFRONT_URL.
  const trimmed = (storefront.url || 'http://127.0.0.1:3000').trim();
  const base = (/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).replace(/\/+$/, '');
  try {
    const res = await fetch(`${base}/api/revalidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': revalidateSecret },
      body: JSON.stringify({ secret: revalidateSecret }),
      signal: AbortSignal.timeout(4000)
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.warn(`Storefront revalidate failed (${reason}): POST ${base}/api/revalidate -> HTTP ${res.status} ${text.slice(0, 300)}`);
      return false;
    }
    console.log(`Storefront revalidated (${reason}): HTTP ${res.status}`);
    return true;
  } catch (err) {
    console.warn(`Storefront revalidate failed (${reason}): POST ${base}/api/revalidate ->`, err.message);
    return false;
  }
};
