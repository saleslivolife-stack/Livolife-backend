const { storefront } = require('../config/keys');

/**
 * Tells the storefront to rebuild its ISR homepage after a product/category
 * write. Callers await it before responding: on Vercel a fire-and-forget
 * request may never be sent. Never throws; resolves true on success.
 */
module.exports = async function revalidateStorefront(reason) {
  const secret = (storefront.revalidateSecret || '').trim();
  // Tolerate a bare host ("www.livo.life") or a trailing slash in STOREFRONT_URL.
  const rawUrl = (storefront.url || 'http://127.0.0.1:3000').trim();
  const base = (/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`).replace(/\/+$/, '');
  const target = `${base}/api/revalidate`;

  console.log(`[revalidate] (${reason}) POST ${target} | STOREFRONT_URL ${storefront.url ? 'set' : 'NOT set, using default'} | secret ${secret ? `set (${secret.length} chars)` : 'NOT set'}`);
  if (!secret) {
    console.warn(`[revalidate] (${reason}) skipped: REVALIDATE_SECRET is not set on this backend.`);
    return false;
  }
  try {
    const res = await fetch(target, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': secret },
      body: JSON.stringify({ secret }),
      signal: AbortSignal.timeout(8000)
    });
    const body = (await res.text().catch(() => '')).slice(0, 300);
    if (!res.ok) {
      const hint = res.status === 401 ? ' (secret does not match the storefront REVALIDATE_SECRET)' : '';
      console.warn(`[revalidate] (${reason}) FAILED: HTTP ${res.status}${hint} | ${target} | body: ${body}`);
      return false;
    }
    console.log(`[revalidate] (${reason}) OK: HTTP ${res.status} | body: ${body}`);
    return true;
  } catch (err) {
    // undici puts the real reason (ECONNREFUSED, ENOTFOUND, timeout...) in err.cause.
    const cause = err.cause ? ` | cause: ${err.cause.code || ''} ${err.cause.message || ''}` : '';
    console.warn(`[revalidate] (${reason}) FAILED: ${err.name}: ${err.message}${cause} | ${target}`);
    return false;
  }
};
