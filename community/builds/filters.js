'use strict';
(() => {
  const form = document.getElementById('guide-filters');
  const controls = [...form.querySelectorAll('select')];
  const cards = [...document.querySelectorAll('section .collection')];
  const jump = document.querySelector('nav[aria-label="Vault Hunters"]');
  const current = new URL(location.href);
  for (const select of controls) {
    const value = current.searchParams.get(select.name);
    if ([...select.options].some(o => o.value === value)) select.value = value;
  }
  function apply() {
    let count = 0;
    for (const card of cards) {
      card.hidden = controls.some(({name, value}) => value && (name === 'author'
        ? !JSON.parse(card.dataset.author).includes(value) : card.dataset[name] !== value));
      if (!card.hidden) count++;
    }
    for (const link of jump.querySelectorAll('a')) {
      const group = document.getElementById(link.hash.slice(1));
      group.hidden = link.hidden = !group.querySelector('.collection:not([hidden])');
    }
    jump.hidden = !count;
    document.getElementById('guide-count').textContent = count
      ? count + ' of ' + cards.length + ' builds shown'
      : 'No builds match. Reset filters to see all creators.';
    const url = new URL(location.href);
    for (const {name, value} of controls) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    if (url.hash && document.getElementById(url.hash.slice(1))?.hidden) url.hash = '';
    history.replaceState(null, '', url);
  }
  const more = document.getElementById('guide-more');
  if (more && controls.some(select => more.contains(select) && select.value)) more.open = true;
  form.hidden = false;
  form.addEventListener('change', apply);
  // A user click can run microtasks before the browser resets the selects.
  form.addEventListener('reset', () => setTimeout(apply, 0));
  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  apply();
})();
