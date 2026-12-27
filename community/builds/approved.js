'use strict';
// Public guide text remains available independently of the live library.
(async () => {
  const host = document.getElementById('approved-folder');
  if (!host) return;
  const {build:slug, hunter} = host.dataset;
  const api = 'https://msbt-community-library.screename53.workers.dev/folders?';
  const el = (tag, text) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    return element;
  };
  const link = (url, label) => {
    const a = el('a', label);
    a.href = url;
    return a;
  };
  async function get(url) {
    const response = await fetch(url, {credentials:'omit', redirect:'error', cache:'no-cache', signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw Error('Unavailable');
    return response.json();
  }
  const notice = el('p','Checking the gear library…');
  notice.setAttribute('role','status');
  host.append(notice);
  host.hidden = false;
  const rows = [];
  let match, offset = 0;
  try {
    // Only an exhausted result set establishes that a guide has no linked folder.
    do {
      const query = new URLSearchParams({hunter,limit:'100'});
      if (offset) query.set('offset',String(offset));
      const data = await get(api + query);
      if (data?.ok === false || !Array.isArray(data?.folders)) throw Error('Unavailable');
      rows.push(...data.folders.filter(row => row?.status === 'approved' && row.build?.hunter === hunter &&
        /^[a-z0-9-]+$/.test(row.build.slug) && /^[a-f0-9]{64}$/.test(row.digest) &&
        /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(row.id)));
      match = rows.find(row => row.build.slug === slug);
      if (match || data.next == null) break;
      if (!Number.isSafeInteger(data.next) || data.next <= offset || data.next > 100000) throw Error('Invalid page');
      offset = data.next;
    } while (true);
  } catch {
    notice.textContent = 'Gear library temporarily unavailable. Try again later to check for approved gear.';
    return;
  }
  if (!match) {
    notice.replaceChildren(el('strong','Guide only.'),' No approved gear folder is linked to this guide.');
    return;
  }
  notice.textContent = 'Gear available. Checking card previews…';
  const actions = el('div');
  actions.className = 'sources';
  actions.append(link('/community/#'+match.id, 'Preview approved gear'),
    link('msbt://community/'+match.id+'?digest='+match.digest, 'Open in MSBT'),
    link('/downloads/#bl4','Get MSBT'));
  host.append(el('p',match.build.scope+' · Gear added by '+match.build.addedBy), actions,
    el('p','Open in MSBT requires version 2.45.0 or later. Review the gear, then choose Save folder to My saved items. On earlier versions, download the folder or paste its share link in MSBT.'));
  let index;
  try {
    index = await get('/community/builds/cards/index.json');
    if (!index || typeof index !== 'object' || Array.isArray(index) || index.ok === false) throw Error('Unavailable');
  } catch {
    notice.textContent = 'Gear available. The card library is temporarily unavailable.';
    return;
  }
  const current = row => {
    const set = index[row.build.slug];
    return set?.digest === row.digest && Array.isArray(set.cards) && set.cards.length > 0 &&
      set.cards.every(card => Array.isArray(card) && /^[0-9a-f]{24}$/.test(card[0]));
  };
  if (!current(match)) {
    notice.textContent = 'Gear available, card previews unavailable. Open the approved folder to see the item list.';
    return;
  }
  notice.textContent = 'Gear available. Preview the item cards below.';
  const cards = row => index[row.build.slug].cards;
  const dialog = el('dialog'), close = el('button','Close'), full = el('img');
  dialog.className = 'card-view';
  dialog.setAttribute('aria-label','MSBT item card');
  close.onclick = () => dialog.close();
  const alternate = el('button','Other element');
  alternate.hidden = true;
  dialog.append(close,alternate,full);
  document.body.append(dialog);
  const items = cards(match);
  const equipped = items.filter(card => card[4] && card[4] !== 'Backpack').length;
  const fromSave = equipped > 0;
  const status = el('p',(fromSave ? (equipped === items.length ? 'Showing equipped slots. ' : 'Equipped gear first, followed by backpack alternatives. ') : '')+items.length+' MSBT previews for '+match.item_count+' items. Equipped bonuses and set counts can change with the loadout.');
  const grid = el('div'), more = el('button','Show more cards');
  grid.className = 'card-grid';
  let count = 0;
  function show() {
    const pageSize = fromSave && !count ? equipped : 6;
    for (const [key,, name, level, slot, alt] of items.slice(count,count+pageSize)) {
      if (!/^[0-9a-f]{24}$/.test(key)) continue;
      const button = el('button'), image = el('img');
      image.loading = 'lazy';
      image.src = '/community/builds/cards/'+key+'.webp';
      image.alt = 'Enlarge '+name+' item card';
      button.append(image,el('span',(fromSave ? slot+' · ' : '')+name+' · '+level));
      button.onclick = () => {
        full.alt = name+' · '+level;
        full.src = image.src;
        alternate.hidden = !/^[0-9a-f]{24}$/.test(alt);
        alternate.onclick = () => {
          if (!alternate.hidden) full.src = full.src === image.src ? '/community/builds/cards/'+alt+'.webp' : image.src;
        };
        dialog.showModal();
      };
      grid.append(button);
    }
    count += pageSize;
    more.hidden = count >= items.length;
  }
  more.onclick = show;
  show();
  const choices = rows.filter(row => row !== match && current(row));
  if (choices.length) {
    const select = el('select'), result = el('div');
    select.id = 'compare';
    const label = el('label','Compare with another '+hunter+' build');
    label.htmlFor = select.id;
    select.append(new Option('Choose a build',''));
    for (const row of choices) select.append(new Option(row.build.name+' · '+row.build.authors.join(', '),row.id));
    select.onchange = () => {
      result.replaceChildren();
      const other = choices.find(row => row.id === select.value);
      if (!other) return;
      const table = el('table'), head = table.createTHead().insertRow();
      head.append(el('th','Slot'),el('th',match.build.name));
      const title = el('th');
      title.append(link('/community/builds/'+other.build.slug+'/',other.build.name));
      head.append(title);
      const body = table.createTBody();
      const slots = {weapon:'Weapons',shield:'Shield',gadget:'Ordnance',repair_kit:'Repkit',classmod:'Class mod',enhancement:'Enhancement'};
      for (const [key, title] of Object.entries(slots)) {
        const tr = body.insertRow();
        tr.append(el('th',title));
        for (const row of [match,other]) {
          const cell = tr.insertCell();
          for (const [,slot,name,level,location] of cards(row)) {
            if (location === 'Backpack') continue;
            if (slot === key) cell.append(el('div',name+' · '+level));
          }
          if (!cell.childElementCount) cell.textContent = 'No preview';
        }
      }
      result.append(el('p','Builds from saves show equipped gear. Other guides may include alternatives.'),table);
    };
    const compare = el('div');
    compare.className = 'compare-builds';
    compare.append(label,select,result);
    host.append(compare);
  }
  host.append(el('h2','MSBT item cards'),status,grid,more);
})().catch(() => {
  const host = document.getElementById('approved-folder');
  if (!host) return;
  const notice = host.querySelector('[role="status"]') || host;
  notice.textContent = 'Gear previews are temporarily unavailable.';
  host.hidden = false;
});
