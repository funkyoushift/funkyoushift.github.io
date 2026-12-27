// The host ships the item codes and skill data. A guest can request only a
// build from the same reviewed catalog, and only for the class they join with.
const hunters = ['Amara', 'FL4K', 'Moze', 'Zane'];
const hash = /^[a-f0-9]{64}$/;
const guideHosts = new Set(['www.amarabuilds.com','www.gamesatlas.com','www.youtube.com',
  'youtube.com','youtu.be','discord.com','www.reddit.com','www.lootlemon.com']);
function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function field(parent, name, id, tag='select') {
  const label = element('label', name);
  const control = element(tag);
  label.htmlFor = control.id = id;
  const wrap = element('div');
  wrap.append(label, control);
  parent.append(wrap);
  return control;
}
export function readCatalog(data, expected) {
  if (!hash.test(expected) || data?.catalog !== expected || !Array.isArray(data.builds) ||
      !data.builds.length || data.builds.length > 5000) throw Error('Catalog mismatch');
  const ids = new Map();
  for (const b of data.builds) {
    if (!b || typeof b.id !== 'string' || !/^[a-z0-9-]{1,100}$/.test(b.id) ||
        !hunters.includes(b.hunter) || ids.has(b.id) || typeof b.digest !== 'string' || !hash.test(b.digest) ||
        !Number.isInteger(b.count) || b.count < 1 || b.count > 2000 ||
        !Number.isInteger(b.points) || b.points < 1 || b.points > 70 ||
        ![b.name,b.creator].every(v=>typeof v==='string' && v.trim() && v.length <= 150))
      throw Error('Invalid build listing');
    const guide = new URL(b.guide);
    if (guide.protocol !== 'https:' || !guideHosts.has(guide.hostname) || guide.username || guide.password || guide.port)
      throw Error('Invalid build guide');
    ids.set(b.id,b);
  }
  return ids;
}

export function visitBuilds(row, choices, current) {
  const loot = choices.find(c=>c.offer.id==='loot');
  if (!row.builds || !loot) return;
  const advertised=row.builds;
  const container=element('section',null,'visit-builds');
  container.setAttribute('aria-label','Community builds');
  const top=element('div',null,'visit-build-top');
  const title=element('h4','Community builds');
  const level=element('span','Level 72');
  top.append(title,level);
  const status=element('p','Loading build choices…');
  status.setAttribute('role','status');
  const fields=element('div',null,'visit-build-fields');
  fields.hidden=true;
  const hunter=field(fields,'Vault Hunter','visit-hunter');
  const filter=field(fields,'Find a build or creator','visit-build-search','input');
  filter.type='search';filter.maxLength=90;filter.autocomplete='off';filter.placeholder='Search by name';
  const build=field(fields,'Build','visit-build');
  const more=element('a','Open creator guide ↗');
  more.target='_blank';more.rel='noopener noreferrer';more.hidden=true;
  container.append(top,fields,status,more);
  loot.line.after(container);
  let library;
  const passive=choices.find(c=>c.offer.id==='passive');
  const selected=()=>loot.include.checked && library?.get(build.value);
  function willApply() {
    return advertised.skills && (!passive || (passive.include.checked && (!passive.amount || passive.max.checked)));
  }
  function summary(item) {
    const ranks=willApply() ? ' · '+item.points+' saved passive points' : '';
    return item.hunter+' · '+item.name+' by '+item.creator+' · '+item.count+' items'+ranks;
  }
  function sync() {
    const enabled=loot.include.checked;
    const item=selected();
    for (const field of [hunter,filter,build]) field.disabled=!enabled || (field!==hunter && !hunter.value);
    if (loot.amount) {
      loot.sync();
      if (item) loot.amount.disabled=loot.max.disabled=true;
    }
    loot.line.classList.toggle('using-build',!!item);
    loot.text.textContent=item ? 'Build gear · '+item.count+' items' : loot.labelText;
    loot.include.setAttribute('aria-label',loot.text.textContent);
    if (passive) {
      const saved=!!item && willApply();
      passive.line.classList.toggle('using-ranks',saved);
      passive.text.textContent=saved ? 'Saved passive ranks' : passive.labelText;
      passive.include.setAttribute('aria-label',passive.text.textContent);
      if (passive.max) {
        passive.max.nextSibling.nodeValue=saved ? 'Use build' : 'Max';
        passive.max.setAttribute('aria-label',saved ? 'Apply saved passive ranks' : 'Max '+passive.labelText);
      }
    }
    more.hidden=!item;
    if (item) more.href=item.guide;
    else more.removeAttribute('href');
    if (!library) return;
    if (!enabled) status.textContent='Turn on guest loot to choose a build.';
    else if (!item) {
      status.textContent=hunter.value && build.options.length===1 ? 'No match. Try a different build or creator.' :
        'Leave the build blank for host defaults. A build replaces the regular loot selection.';
    } else {
      const ranks=willApply() ? ' The host targets '+item.points+' saved passive points and keeps higher ranks.' :
        ' Your other skill settings still apply.';
      status.textContent='Join as '+item.hunter+'. The full build replaces regular loot and includes backpack variants.'+ranks;
    }
  }
  function populate() {
    const query=filter.value.trim().toLocaleLowerCase();
    build.replaceChildren(new Option('Use host defaults',''));
    const matching=[...library.values()].filter(b=>b.hunter===hunter.value &&
      (b.name+' '+b.creator).toLocaleLowerCase().includes(query));
    for(const item of matching.sort((a,b)=>a.name.localeCompare(b.name)||a.creator.localeCompare(b.creator)))
      build.add(new Option(item.name+' · '+item.creator+' · '+item.count+' items',item.id));
    sync();
  }
  function reset() {
    if (library) {hunter.value='';filter.value='';populate();}
  }
  hunter.onchange=()=>{filter.value='';populate()};
  filter.oninput=populate;
  build.onchange=sync;
  passive?.include.addEventListener('change',sync);
  passive?.max?.addEventListener('change',sync);
  fetch(new URL('./bl3-builds.json',import.meta.url),{credentials:'omit',redirect:'error',cache:'no-cache',signal:AbortSignal.timeout(12000)})
    .then(r=>{if(!r.ok)throw Error('Unavailable');return r.json()})
    .then(data=>{
      if (!current()) return;
      library=readCatalog(data,advertised.catalog);
      hunter.add(new Option('Use host defaults',''));
      for (const h of hunters) {
        const count=[...library.values()].filter(b=>b.hunter===h).length;
        if(count)hunter.add(new Option(h+' · '+count,h));
      }
      fields.hidden=false;populate();
    }).catch(()=>{
      if(current()) status.textContent='This host’s build list is unavailable. You can still use the regular offers.';
    });
  return {sync,reset,selected,summary,willApply,reference(){
    const item=selected();
    if(!item)return undefined;
    if(item.hunter!==hunter.value)throw Error('Choose a build for your Vault Hunter.');
    return {catalog:advertised.catalog,id:item.id,hunter:item.hunter,digest:item.digest};
  }};
}
