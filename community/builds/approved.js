'use strict';
// Keep the original guide readable offline, while the library is unavailable,
// and before a matching gear folder has passed moderation.
(async () => {
  const host = document.getElementById('approved-folder');
  const slug = host.dataset.build;
  const query = new URLSearchParams({q: slug, limit: '25'});
  const response = await fetch('https://msbt-community-library.screename53.workers.dev/folders?' + query, {
    credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return;
  const {ok, folders} = await response.json();
  if (!ok || !Array.isArray(folders)) return;
  const match = folders.find(row => row.build?.slug === slug && row.status === 'approved');
  if (!match || !/^[0-9a-f-]{36}$/i.test(match.id)) return;
  const link = document.createElement('a');
  link.href = '/community/#' + match.id;
  link.textContent = 'Preview approved gear';
  host.append(link, ' · ' + match.build.scope + ' · Gear added by ' + match.build.addedBy);
  host.hidden = false;
})().catch(() => { /* Optional live library link. The static sources remain available. */ });
