'use strict';
// Public guide text remains available independently of the live library.
(async () => {
  const host = document.getElementById('approved-folder');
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
    const response = await fetch(url, {credentials:'omit', redirect:'error', signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw Error('Unavailable');
    return response.json();
  }
  const data = await get(api + new URLSearchParams({hunter,limit:'100'}));
  const rows = data.folders.filter(row => row.status === 'approved' && row.build?.hunter === hunter &&
    /^[a-z0-9-]+$/.test(row.build.slug) && /^[a-f0-9]{64}$/.test(row.digest) &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(row.id));
  const match = rows.find(row => row.build.slug === slug);
  if (!match) return;
  const actions = el('div');
  actions.className = 'sources';
  actions.append(link('/community/#'+match.id, 'Preview approved gear'),
    link('msbt://community/'+match.id+'?digest='+match.digest, 'Open in MSBT'));
  host.append(el('p',match.build.scope+' · Gear added by '+match.build.addedBy), actions,
    el('p','Open in MSBT requires version 2.45.0 or later. Review the gear, then choose Save folder to My saved items. On earlier versions, download the folder or paste its share link in MSBT.'));
  host.hidden = false;
  const index = await get('/community/builds/cards/index.json');
  const current = row => index[row.build.slug]?.digest === row.digest;
  if (!current(match)) return;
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
  host.append(' Gear previews are temporarily unavailable.');
  host.hidden = false;
});
