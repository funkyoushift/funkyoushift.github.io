document.addEventListener('DOMContentLoaded', () => {
  const btn = document.querySelector('.trial-menu');
  const nav = document.getElementById('trial-nav');
  if (!btn || !nav) return;
  function setMenu(open) {
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  }
  btn.addEventListener('click', () => setMenu(btn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      btn.focus();
    }
  });
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  // The public site serves both extensionless pages and directory indexes.
  const page = path => path.replace(/\/index\.html$/, '/').replace(/\.html$|\/$/, '');
  nav.querySelectorAll('a').forEach(link => {
    if (link.origin === location.origin && page(link.pathname) === page(location.pathname)) {
      link.setAttribute('aria-current', 'page');
    }
  });
});
