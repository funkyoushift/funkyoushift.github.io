(() => {
  'use strict';
  const help = document.querySelector('#guest-privacy details');
  if (help) {
    if (location.hash === '#guest-privacy') help.open = true;
    document.querySelectorAll('a[href="#guest-privacy"]').forEach(link => {
      link.addEventListener('click', () => { help.open = true; });
    });
  }
  const copy = document.getElementById('copy-guest-notice');
  const notice = document.getElementById('guest-notice');
  const status = document.getElementById('guest-notice-status');
  if (!copy || !notice || !status || !navigator.clipboard?.writeText) return;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const german = document.documentElement.lang === 'de';
    status.textContent = '';
    try {
      // Only the static invitation text. Never include a name, token or current URL.
      await navigator.clipboard.writeText(notice.textContent.trim());
      status.textContent = german ? 'Hinweis kopiert.' : 'Notice copied.';
    } catch {
      status.textContent = german
        ? 'Markiere und kopiere den Hinweis oben.'
        : 'Select and copy the notice above.';
    }
  });
  document.getElementById('pageLanguage')?.addEventListener('change', () => {
    status.textContent = '';
  });
})();
