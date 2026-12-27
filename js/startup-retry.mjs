// Decide whether to retry a failed startup in conservative graphics mode.
export function startupRetryURL(href, quality, contextLost, error) {
  const retry = new URL(href);
  if (retry.searchParams.get('safe-graphics') === '1' || quality === 'low') return null;
  if (!contextLost && !/WebGL context lost/i.test(String(error))) return null;
  retry.searchParams.set('safe-graphics', '1');
  return retry.href;
}

export function clearStartupRetryURL(href) {
  const url = new URL(href);
  if (!url.searchParams.has('safe-graphics')) return null;
  url.searchParams.delete('safe-graphics');
  return url.href;
}
