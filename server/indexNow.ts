const origin = 'https://jamebouquets.in';
const key = '93a7fd1c24e64c0eae4689f7a3d5b610';
// IndexNow accepts a public ownership key, not a private API credential.
// Notification failures must never block product or content saves.
export async function notifyIndexNow(paths: string[]) {
  const urlList = [...new Set(paths)].filter(path => path.startsWith('/') && !path.startsWith('//')).map(path => origin + path);
  if (!urlList.length) return;
  try {
    const response = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: 'jamebouquets.in', key, keyLocation: origin + '/' + key + '.txt', urlList }),
      signal: AbortSignal.timeout(5000) });
    if (![200,202].includes(response.status)) console.warn('[IndexNow] Notification returned HTTP ' + response.status);
  } catch { console.warn('[IndexNow] Notification could not be sent.'); }
}
