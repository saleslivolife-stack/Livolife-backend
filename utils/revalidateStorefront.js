const LOCAL_URL = 'http://127.0.0.1:3000';

// Tolerate a bare host ("www.livo.life") or a trailing slash.
const normalize = url => {
  const u = url.trim();
  return (/^https?:\/\//i.test(u) ? u : `https://${u}`).replace(/\/+$/, '');
};
const isLocal = base => /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(base);

// One POST to <base>/api/revalidate. Resolves true on 2xx, logs the reason otherwise.
async function post(base, secret, reason) {
  const target = `${base}/api/revalidate`;
  try {
    const res = await fetch(target, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': secret },
      body: JSON.stringify({ secret }),
      signal: AbortSignal.timeout(5000)
    });
    const body = (await res.text().catch(() => '')).slice(0, 300);
    if (!res.ok) {
      const hint = res.status === 401 ? ' (secret does not match the storefront REVALIDATE_SECRET)' : '';
      console.warn(`[revalidate] (${reason}) FAILED: HTTP ${res.status}${hint} | ${target} | body: ${body}`);
      return false;
    }
    console.log(`[revalidate] (${reason}) OK: HTTP ${res.status} | ${target} | body: ${body}`);
    return true;
  } catch (err) {
    // undici puts the real reason (ECONNREFUSED, ENOTFOUND, timeout...) in err.cause.
    const cause = err.cause ? ` | cause: ${err.cause.code || ''} ${err.cause.message || ''}` : '';
    console.warn(`[revalidate] (${reason}) FAILED: ${err.name}: ${err.message}${cause} | ${target}`);
    return false;
  }
}

/**
 * Tells the storefront to rebuild its ISR pages after an admin write.
 * Tries STOREFRONT_URL (default http://127.0.0.1:3000); if that is a public
 * domain and fails (DNS, proxy loop, TLS on the VPS), retries the storefront
 * directly on 127.0.0.1:3000, which works when both run on the same VPS under PM2.
 * Never throws; resolves true on success.
 */
module.exports = async function revalidateStorefront(reason) {
  const secret = (process.env.REVALIDATE_SECRET || '').trim();
  const primary = normalize(process.env.STOREFRONT_URL || LOCAL_URL);

  console.log(`[revalidate] (${reason}) start | STOREFRONT_URL ${process.env.STOREFRONT_URL ? primary : `not set, using ${LOCAL_URL}`} | secret ${secret ? `set (${secret.length} chars)` : 'NOT set'}`);
  if (!secret) {
    console.warn(`[revalidate] (${reason}) skipped: REVALIDATE_SECRET is not set on this backend.`);
    return false;
  }

  if (await post(primary, secret, reason)) return true;
  if (isLocal(primary)) return false;
  console.log(`[revalidate] (${reason}) retrying on the local storefront ${LOCAL_URL}`);
  return post(LOCAL_URL, secret, reason);
};
