// Loaded only when a guest opens the item picker. Keep catalog data in this tab.
const byId=id=>document.getElementById('catalog'+id);
const pageSize=25;
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});

const clean=value=>typeof value==='string' ? value.trim() : '';
let catalog;

// Mirror the public search fields and aliases in MSBT's gzo_codes_form.js.
// Build the searchable text once per serial. Expand query aliases once per input.
const compact=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'');
const makers=['Atlas','CoV','Daedalus','Hyperion','Jakobs','Maliwan','Order','Ripper','Tediore','Torgue','Vladof'];
const makerNames=new Map([...makers,'Classmod','Unknown'].map(name=>[compact(name),name]));
makerNames.set('classmods','Classmod');
const classes=new Map([
  ['Amon',['amon','paladin']],['Harlowe',['harlowe','gravitar']],['Vex',['vex','siren']],
  ['Rafa',['rafa','exo soldier']],['C4SH',['cash','c4sh','c4$h','robo dealer','robodealer','rogue class mod']],
  ['Loveless',['loveless','hacker','corpo hacker']]
]);
const classByName=new Map([['amon','Amon'],['paladin','Amon'],['harlowe','Harlowe'],['gravitar','Harlowe'],
  ['vex','Vex'],['siren','Vex'],['rafa','Rafa'],['exo soldier','Rafa'],['loveless','Loveless']]);
const classAliases=new Map([['cash','C4SH'],['c4sh','C4SH'],['robodealer','C4SH'],['rogueclassmod','C4SH'],
  ['darksiren','Vex'],['exosoldier','Rafa'],['corpohacker','Loveless']]);
function heroFor(value) {
  const key=clean(value).toLowerCase();
  return classAliases.get(compact(key.replace(/^classmod[_ -]*/,'').replace('$','s'))) || classByName.get(key);
}
const queryAliases=Object.entries({
  amon:['paladin'],paladin:['amon'],harlowe:['gravitar'],gravitar:['harlowe'],vex:['siren'],siren:['vex'],
  raffa:['rafa','exo soldier'],raffe:['rafa','exo soldier'],rafa:['exo soldier'],cash:['c4sh'],c4sh:['cash'],
  'robo dealer':['c4sh','cash'],loveless:['hacker','corpo hacker'],hacker:['loveless']
});
function termsFor(query) {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean).map(token=>{
    const simple=compact(token), terms=new Set([token]);
    for (const [key,aliases] of queryAliases) {
      if (token.includes(key) || simple===compact(key)) {
        terms.add(key);
        aliases.forEach(alias=>terms.add(alias));
      }
    }
    return [...terms].map(term=>[term,compact(term)]);
  });
}
const typeAliases=new Map([['sniper rifle','sniper'],['ordnance','grenade'],['heavy gun ordnance','heavy weapon']]);
const classLabels=['classmod','class mod','class mods'];
function indexItem(item,refs) {
  const name=clean(item.name), type=clean(item.type), category=clean(item.category);
  const lowerType=type.toLowerCase(), byType=heroFor(type), byClass=heroFor(item.character_class);
  const classMod=item.catalog_root ? type==='Classmod' :
    classLabels.includes(lowerType) || classLabels.includes(category.toLowerCase()) || Boolean(byType || byClass);
  const hero=classMod ? byClass || byType || '' : '';
  const aliases=classMod ? ['class mod class mods classmod classmods',...(classes.get(byType || byClass) || [])].join(' ') : '';
  const manufacturer=makerNames.get(compact(clean(item.manufacturer))) || makerNames.get(compact(category)) || '';
  const level=Number.isSafeInteger(item.level) && item.level>0 ? item.level : 0;
  const packs=Array.isArray(item.dlc) ? item.dlc.map(clean).filter(Boolean) : [clean(item.dlc)].filter(Boolean);
  const dlc=packs.length>1 ? 'Mixed DLC' : packs[0] || '';
  const rarity=clean(item.rarity), creator=clean(item.creator), validator=clean(item.mattmab_validator);
  const checked=clean(item.gzo_review) || ({PASS:'Legit',LEGIT:'Legit',FAIL:'Modded',MODDED:'Modded',ERROR:'Error'})[validator.toUpperCase()] || 'Unchecked';
  const listing=[item.listing,item.classification].some(v=>clean(v).toLowerCase()==='modded') ? 'Modded' : 'Legit';
  const text=[name,category,type,creator,rarity,manufacturer,dlc,aliases,item.listing,
    clean(item.source) || refs.map(ref=>ref.name).join(' '),item.classification,item.serial,item.notes,level || '',
    validator,item.url,...[item.tags,item.aliases,item.keywords].filter(Array.isArray).map(values=>values.join(' '))]
    .filter(Boolean).join(' ').toLowerCase();
  return {name,serial:item.serial,refs,source:refs[0].name,type,manufacturer,level,category,creator,rarity,
    packs,dlc,checked,listing,hero,classMod,typeKey:typeAliases.get(lowerType) || lowerType,
    votes:Number.isFinite(item.votes) ? item.votes : 0,card:item.card,text,simple:compact(text)};
}
function hasDlc(item,wanted) {
  if (wanted==='Base Game') return !item.dlc || item.dlc==='Base Game';
  if (wanted==='__any_dlc__') return !!item.dlc && item.dlc!=='Base Game';
  if (wanted==='Stone Demon' || wanted==='Bounty Pack 2') return item.packs.some(p=>p==='Stone Demon' || p==='Bounty Pack 2');
  return item.dlc===wanted || item.packs.includes(wanted);
}
function matchesItem(item,filters,terms) {
  if (filters.source && !item.refs.some(ref=>ref.name===filters.source)) return false;
  if (filters.listing && item.listing!==filters.listing) return false;
  if (filters.creator && item.creator!==filters.creator) return false;
  if (filters.type && (filters.type==='Classmod' ? !item.classMod : item.typeKey!==filters.type.toLowerCase())) return false;
  if (filters.hero && item.hero!==filters.hero) return false;
  if (filters.manufacturer && filters.manufacturer!==item.manufacturer && filters.manufacturer!==item.category &&
      makerNames.get(compact(item.category))!==filters.manufacturer) return false;
  if (filters.rarity && item.rarity.toLowerCase().replace(/^pearl$/,'pearlescent')!==filters.rarity.toLowerCase()) return false;
  if (filters.level && String(item.level)!==filters.level) return false;
  if (filters.checked && item.checked.toLowerCase()!==filters.checked.toLowerCase()) return false;
  if (filters.dlc && !hasDlc(item,filters.dlc)) return false;
  return terms.every(group=>group.some(([term,simple])=>item.text.includes(term) || (simple && item.simple.includes(simple))));
}
function catalogOptions(items) {
  const values=key=>[...new Set(items.map(item=>item[key]).filter(Boolean))].sort(collator.compare);
  return [
    ['creator','Author / creator',values('creator')],
    ['type','Item type',['Assault Rifle','Pistol','Shotgun','SMG','Sniper','Heavy Weapon','Repkit','Grenade','Shield','Enhancement','Classmod','AI']],
    ['hero','Character',[...classes.keys()]],
    ['rarity','Rarity',['Common','Uncommon','Rare','Epic','Legendary','Pearlescent']],
    ['manufacturer','Manufacturer',makers],
    ['dlc','Base Game / DLC',['Base Game','__any_dlc__','Stone Demon','Vault of the Damned','Bounty Pack 2','Bounty Pack 3','Bounty Pack 4','Gilded Glory','Story Pack 1','Harmonica','Non-obtainable','Mixed DLC']],
    ['level','Item level',values('level')],
    ['checked','Check result',['Legit','Modded','Error','Unchecked']]
  ];
}

function cardUrl(card) {
  if (typeof card?.url!=='string') return;
  const {source,url}=card;
  if (source==='GZO' && /^https:\/\/save-editor\.be\/GZO\/Borderlands4\/codes\/(?:Legit|Modded)\/[^?#]+\.(?:png|jpe?g|webp|avif)(?:\?v=\d+)?$/i.test(url)) return url;
  if (source==='Tacklebox' && /^https:\/\/godroll\.the-tacklebox\.fish\/api\/images\/[a-f0-9-]{36}$/i.test(url)) return url;
  if (source==='Lootlemon' && /^https:\/\/cdn\.prod\.website-files\.com\/5ff36780a1084987868ce198\/[a-f0-9]{24}_[^/?#]+\.(?:png|jpe?g|webp|avif)$/i.test(url)) return url;
}

function safeLink(value) {
  try {
    const url=new URL(value);
    if (url.protocol!=='https:' || url.username || url.password || url.port) return;
    if (['save-editor.be','godroll.the-tacklebox.fish','www.lootlemon.com'].includes(url.hostname)) return url.href;
  } catch {}
}

// Only unmatched items use the offline calculator export. Never infer a match by title.
let calculated;
async function loadCalculated(serial) {
  if (!calculated) {
    calculated=fetch('./calculated-cards.json',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)})
      .then(async response=>{
        if (!response.ok) throw Error();
        const data=await response.json();
        if (data.version!==1 || !data.cards || typeof data.cards!=='object') throw Error();
        return data.cards;
      }).catch(()=>{calculated=null;return null;});
  }
  return (await calculated)?.[serial];
}

async function loadCatalog(validCode,signal) {
  if (catalog) return catalog;
  const response=await fetch('./catalog.json',{credentials:'omit',redirect:'error',cache:'no-cache',signal});
  if (!response.ok) throw Error();
  const data=await response.json();
  if (data.version!==1 || !Array.isArray(data.items)) throw Error();
  const lookup=new Map(), sources=new Set();
  for (const item of data.items) {
    const name=clean(item?.name);
    if (!name || !validCode(item.serial) || lookup.has(item.serial) || !Array.isArray(item.sources)) continue;
    const refs=[];
    for (const ref of item.sources) {
      const name=clean(ref?.name);
      if (!name) continue;
      sources.add(name);
      refs.push({name,url:safeLink(ref.url)});
    }
    if (!refs.length) continue;
    refs.sort((a,b)=>collator.compare(a.name,b.name));
    lookup.set(item.serial,indexItem(item,refs));
  }
  if (!lookup.size) throw Error();
  const items=[...lookup.values()];
  catalog={lookup,items,sources:[...sources].sort(collator.compare),options:catalogOptions(items),
    enriched:data.items.some(item=>item?.listing || item?.classification)};
  return catalog;
}

export function browse({codes,validCode,inspectCodes,apply,element}) {
  const dialog=document.getElementById('lootCatalog');
  const search=byId('Search'), source=byId('Source'), sort=byId('Sort'), rows=byId('Rows');
  const mode=byId('Mode'), clear=byId('Clear'), confirm=byId('Apply'), warning=byId('Alert');
  const fields={}, panel=byId('Filters'), listing=byId('Listing'), showFilters=byId('Toggle'), preview=byId('Card');
  const controller=new AbortController();
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:controller.signal});
  let data, matches=[], review=false, filtering=false, page=0;
  const selected=new Set(codes);

  function alert(text) {
    warning.textContent=text;
    warning.hidden=!text;
  }
  function meter() {
    const {error,usage}=inspectCodes(codes);
    byId('Usage').textContent=usage;
    mode.textContent=review ? 'Browse all' : 'Selected ('+codes.length.toLocaleString()+')';
    mode.setAttribute('aria-pressed',String(review));
    confirm.disabled=!filtering && !!error;
    alert(error);
  }
  function filter() {
    page=0;
    const terms=termsFor(search.value);
    fields.hero.parentElement.hidden=fields.type.value!=='Classmod';
    if (fields.hero.parentElement.hidden) fields.hero.value='';
    const extra=Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value]));
    const count=Object.values(extra).filter(Boolean).length;
    showFilters.textContent='Filters'+(count?' ('+count+')':'');
    const filters={...extra,source:source.value,listing:listing.value};
    matches=data.items.filter(item=>matchesItem(item,filters,terms));
    const key=sort.value;
    matches.sort((a,b)=>{
      if (key==='votes') return b.votes-a.votes || a.name.localeCompare(b.name);
      const first=key==='level' ? b.level-a.level :
        collator.compare(a[key] || '\uffff',b[key] || '\uffff');
      return first || collator.compare(a.name,b.name);
    });
    render();
  }
  function setupFilters() {
    for (const [key,label,options] of data.options) {
      const wrapper=element('label',label);
      const select=fields[key]=element('select');
      select.id='catalog-'+key;
      select.add(new Option('All',''));
      for (const value of options) {
        const display=key==='type' && value==='Classmod' ? 'Class Mod' : key==='dlc' && value==='__any_dlc__' ? 'Any DLC' : value;
        select.add(new Option(display,value));
      }
      wrapper.append(select);
      panel.append(wrapper);
      on(select,'change',filter);
    }
    panel.append(element('p','Listings and check results come from the catalog. They do not guarantee in-game validity.','note'));
    listing.parentElement.hidden=!data.enriched;
    listing.value=data.enriched?'Legit':'';
    sort.value=data.enriched?'votes':'source';
  }
  function toggle(item,index) {
    const serial=item.serial;
    if (selected.has(serial)) {
      codes.splice(review ? index : codes.lastIndexOf(serial),1);
      if (!codes.includes(serial)) selected.delete(serial);
    } else {
      const {error}=inspectCodes([...codes,serial]);
      if (error) {alert(error);return;}
      codes.push(serial);
      selected.add(serial);
    }
    meter();
    const top=rows.scrollTop;
    render();
    rows.scrollTop=top;
    const buttons=rows.querySelectorAll('.itemPick');
    (buttons[Math.min(index%pageSize,buttons.length-1)] || rows).focus({preventScroll:true});
  }
  function renderLinks(item) {
    const refs=element('div',null,'lootRefs');
    for (const ref of item.refs) {
      if (!ref.url) {refs.append(element('span',ref.name));continue;}
      const link=element('a',ref.name+' ↗');
      link.href=ref.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      refs.append(link);
    }
    return refs;
  }
  function showCard(item,index) {
    const body=document.getElementById('cardBody'), pick=document.getElementById('cardPick');
    const url=cardUrl(item.card);
    document.getElementById('cardTitle').textContent=item.name;
    document.getElementById('cardSource').textContent=url ?
      (item.card.source==='Lootlemon'?'Lootlemon · Item image':item.card.source+' · Item card') : 'Catalog details';
    body.replaceChildren();
    const unavailable=element('p','No card is available. These details come from the catalog.','note');
    const needsPreview=!item.card || item.card.source==='Lootlemon';
    if (needsPreview) {
      document.getElementById('cardSource').textContent='Catalog details';
      const slot=element('div','Loading MSBT preview…','note');
      slot.setAttribute('role','status');
      body.append(slot);
      loadCalculated(item.serial).then(result=>{
        if (!slot.isConnected) return;
        if (!clean(result?.title) || !Array.isArray(result?.sections)) {
          const extra=body.querySelector('details');
          if (extra) {
            slot.remove();
            extra.querySelector('summary').textContent='Lootlemon reference image · exact roll unverified';
            extra.open=true;
          } else slot.replaceWith(unavailable);
          return;
        }
        const box=element('section',null,'calculated');
        box.append(element('small','MSBT calculated preview'),element('h3',result.title),
          element('p','Calculated offline. Unverified in game.','note'));
        for (const section of result.sections) {
          const lines=Array.isArray(section?.lines)?section.lines.map(clean).filter(Boolean):[];
          if (!lines.length) continue;
          if (clean(section.label)) box.append(element('h4',section.label));
          for (const line of lines) box.append(element('p',line));
        }
        slot.replaceWith(box);
      });
    }
    if (url) {
      const image=element('img');
      image.alt=item.name+' from '+item.card.source;
      image.referrerPolicy='no-referrer';
      image.onerror=()=>image.replaceWith(element('p','The source image could not load.','note'));
      if (needsPreview) {
        const extra=element('details');
        extra.append(element('summary','Lootlemon item image'),image);
        extra.ontoggle=()=>{if (extra.open && !image.src) image.src=url;};
        body.append(extra);
      } else {
        image.src=url;
        body.append(image);
      }
    } else if (!needsPreview) body.append(unavailable);
    body.append(renderLinks(item));
    const details=element('dl');
    for (const [label,value] of [['Author / creator',item.creator],['Item type',item.type],
      ['Character',item.hero],['Rarity',item.rarity],['Manufacturer',item.manufacturer],
      ['Item level',item.level],['Content',item.packs.join(', ')],['Listing',data.enriched && item.listing],
      ['Check result',data.enriched && item.checked],['Votes',item.votes]]) {
      if (value) details.append(element('dt',label),element('dd',value));
    }
    body.append(details,element('code',item.serial));
    pick.textContent=selected.has(item.serial)?'Remove from request':'Add to request';
    pick.onclick=()=>{preview.close();toggle(item,index);};
    preview.showModal();
    preview.scrollTop=0;
  }
  function row(item,index) {
    const picked=selected.has(item.serial);
    const card=element('div',null,'lootRow'+(picked?' picked':''));
    const text=element('div');
    if (item.refs.length) {
      const title=element('button',null,'itemTitle');
      title.type='button';
      title.append(element('strong',item.name),element('span',item.card && item.card.source!=='Lootlemon'?'View item card':'View details & preview','itemHint'));
      title.setAttribute('aria-haspopup','dialog');
      title.onclick=()=>showCard(item,index);
      card.onclick=event=>{
        if (!event.target.closest('button,a,details')) showCard(item,index);
      };
      text.append(title);
    } else text.append(element('strong',item.name));
    const meta=[...new Set([item.rarity,item.type,item.hero,item.manufacturer,item.level?'Level '+item.level:''].filter(Boolean))];
    if (meta.length) text.append(element('div',meta.join(' · '),'note'));
    if (item.refs.length) {
      if (data.enriched) text.append(element('div',[item.listing+' listing',item.creator && 'By '+item.creator].filter(Boolean).join(' · '),'note'));
      text.append(renderLinks(item));
    }
    const details=element('details');
    details.append(element('summary','View code'),element('code',item.serial));
    text.append(details);
    const change=element('button',picked?'Remove':'+ Add');
    change.type='button';
    change.className='itemPick';
    change.setAttribute('aria-label',(picked?'Remove ':'Add ')+item.name);
    change.onclick=()=>toggle(item,index);
    card.append(text,change);
    return card;
  }
  function render() {
    const count=review ? codes.length : matches.length;
    const pages=Math.max(1,Math.ceil(count/pageSize));
    page=Math.min(page,pages-1);
    byId('Tools').hidden=review;
    clear.textContent=review?'Clear all codes':'Clear filters';
    clear.disabled=review ? !count : !(search.value || source.value || listing.value ||
      sort.value!==(data.enriched?'votes':'source') || Object.values(fields).some(input=>input.value));
    byId('Summary').textContent=count.toLocaleString()+(review?' selected':' items');
    byId('Pager').hidden=filtering || pages<=1;
    showFilters.setAttribute('aria-expanded',String(filtering));
    panel.hidden=!filtering;
    rows.hidden=filtering;
    confirm.textContent=filtering ? 'Show '+count.toLocaleString()+' items' : 'Use codes';
    if (filtering) return;
    byId('Page').textContent=(page+1)+' / '+pages;
    byId('Next').disabled=page+1>=pages;
    byId('Prev').disabled=page===0;
    const entries=document.createDocumentFragment();
    const start=page*pageSize;
    for (let i=start;i<Math.min(count,start+pageSize);i++) {
      const item=review ? data.lookup.get(codes[i]) || {name:'Pasted code '+(i+1),serial:codes[i],refs:[]} : matches[i];
      entries.append(row(item,i));
    }
    if (!count) entries.append(element('p',review?'No codes selected. Browse all to add items.':'No items match. Try another source or clear the filters.'));
    rows.replaceChildren(entries);
    rows.scrollTop=0;
  }
  function move(delta) {
    page+=delta;
    render();
    rows.focus({preventScroll:true});
  }

  search.value='';
  source.replaceChildren(new Option('All sources',''));
  panel.replaceChildren();
  panel.hidden=true;
  rows.hidden=false;
  byId('Summary').textContent='Loading items…';
  byId('Tools').hidden=byId('Pager').hidden=clear.hidden=mode.hidden=confirm.hidden=true;
  byId('Usage').textContent='';
  alert('');
  rows.replaceChildren();
  on(byId('Cancel'),'click',()=>dialog.close());
  on(document.getElementById('cardBack'),'click',()=>preview.close());
  on(preview,'close',()=>{
    document.getElementById('cardBody').replaceChildren();
    document.getElementById('cardPick').onclick=null;
  });
  on(dialog,'close',()=>{
    if (preview.open) preview.close();
    document.getElementById('cardBody').replaceChildren();
    document.getElementById('cardPick').onclick=null;
    panel.replaceChildren();
    controller.abort();
    rows.replaceChildren();
    search.value='';
    byId('Usage').textContent=byId('Summary').textContent='';
    alert('');
  });
  dialog.showModal();
  dialog.scrollTop=0;
  const request=new AbortController();
  controller.signal.addEventListener('abort',()=>request.abort(),{once:true});
  const timer=setTimeout(()=>request.abort(),20000);
  loadCatalog(validCode,request.signal).then(result=>{
    if (!dialog.open || controller.signal.aborted) return;
    data=result;
    for (const name of data.sources) source.add(new Option(name,name));
    clear.hidden=mode.hidden=confirm.hidden=false;
    setupFilters();
    on(listing,'change',filter);
    on(showFilters,'click',()=>{
      filtering=!filtering;
      meter();
      render();
      if (filtering) {
        panel.scrollTop=0;
        fields.creator.focus({preventScroll:true});
      }
    });
    on(search,'input',filter);
    on(source,'change',filter);
    on(sort,'change',filter);
    on(byId('Prev'),'click',()=>move(-1));
    on(byId('Next'),'click',()=>move(1));
    on(mode,'click',()=>{
      review=!review;
      filtering=false;
      page=0;
      meter();
      render();
    });
    on(clear,'click',()=>{
      if (review) {
        codes.length=0;
        selected.clear();
        meter();
        render();
      } else {
        search.value=source.value=listing.value='';
        sort.value=data.enriched?'votes':'source';
        for (const input of Object.values(fields)) input.value='';
        filter();
        search.focus();
      }
    });
    on(confirm,'click',()=>{
      if (filtering) {
        filtering=false;
        meter();
        render();
        rows.focus({preventScroll:true});
        return;
      }
      if (inspectCodes(codes).error) {meter();return;}
      apply(codes);
      dialog.close();
    });
    meter();
    filter();
    search.focus();
  }).catch(()=>{
    if (dialog.open && !controller.signal.aborted) {
      byId('Summary').textContent='Catalog unavailable';
      rows.replaceChildren(element('p','Close the catalog to try again or paste your codes directly. Your request has not changed.'));
    }
  }).finally(()=>clearTimeout(timer));
}
