// Loaded only when a guest opens the item picker. Keep catalog data in this tab.
const byId=id=>document.getElementById('catalog'+id);
const shortModes={auto:'Auto',game:'Game',full:'Full',original:'Original',tackle:'Tackle',calc:'MSBT',reference:'Image'};
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});

const clean=value=>typeof value==='string' ? value.trim() : '';
let catalog, nextCheck=0;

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
    votes:Number.isFinite(item.votes) ? item.votes : 0,card:item.card,gzoCard:item.gzoCard,tackleboxCard:item.tackleboxCard,text,simple:compact(text)};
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

// The partner ZIPs read public data only. Scripts and the backup JSON stay on the installing site.
async function readData(file,liveBase,parse,signal,previous) {
  async function read(url,timeout) {
    const request=new AbortController(), cancel=()=>request.abort();
    signal?.throwIfAborted();
    signal?.addEventListener('abort',cancel,{once:true});
    const timer=setTimeout(cancel,timeout);
    try {
      const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',
        redirect:'error',cache:'no-cache',signal:request.signal});
      if (!response.ok) throw Error('Catalog data unavailable');
      return parse(await response.json());
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort',cancel);
    }
  }
  if (liveBase) {
    try {
      return {value:await read(new URL(file,liveBase),8000),saved:false};
    } catch {
      signal?.throwIfAborted();
      if (previous) return {value:previous,saved:true};
    }
  }
  return {value:await read(new URL(file,import.meta.url),liveBase?8000:15000),saved:!!liveBase};
}

// Only unmatched items use the offline calculator export. Never infer a match by title.
let calculated;
export async function loadCalculated(serial,liveBase) {
  if (!calculated) {
    calculated=readData('calculated-cards.json',liveBase,data=>{
      if (data.version!==1 || !data.cards || typeof data.cards!=='object' || Array.isArray(data.cards)) throw Error();
      return data.cards;
    }).then(result=>result.value).catch(()=>null);
  }
  return (await calculated)?.[serial];
}

export async function loadCatalog(validCode,signal,liveBase) {
  if (catalog && Date.now()<nextCheck) return catalog;
  const {value,saved}=await readData('catalog.json',liveBase,data=>indexCatalog(data,validCode),signal,catalog);
  signal?.throwIfAborted();
  // Only refresh between visits to the picker. Keep the current page and selection stable while open.
  if (value!==catalog) calculated=null;
  catalog={...value,saved};
  nextCheck=Date.now()+(saved?60000:300000);
  return catalog;
}

function indexCatalog(data,validCode) {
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
  return {lookup,items,sources:[...sources].sort(collator.compare),options:catalogOptions(items),
    enriched:data.items.some(item=>item?.listing || item?.classification)};
}

const root='https://save-editor.be/GZO/Borderlands4/codes/cards-26007962-r1/';
const digest=s=>typeof s==='string' && /^[0-9a-f]{64}$/.test(s);
export const modes={auto:'Automatic',game:'In-Game',full:'Full Details',original:'Uploaded image',tackle:'Tacklebox',calc:'MSBT preview',reference:'Item image'};
export function viewOptions(item) {
  const x=item.gzoCard, views={};
  if(digest(x?.hash)&&digest(x.gameHash)) views.game=[root+'game/'+x.hash+'.png?v='+x.gameHash];
  if(digest(x?.full)&&!x.missing&&Number.isInteger(x.pages)&&x.pages>=1&&x.pages<=10)
    views.full=Array.from({length:x.pages},(_,i)=>root+'details/'+x.full+'-'+i+'.png');
  const url=cardUrl(item.card),tackle=cardUrl(item.tackleboxCard);
  if(url&&item.card.source==='Tacklebox')views.tackle=[url];
  else if(url&&item.card.source!=='Lootlemon')views.original=[url];
  if(tackle&&tackle!==url)views.tackle=[tackle];
  if(!Object.keys(views).length)views.calc=[];
  if(url&&item.card.source==='Lootlemon')views.reference=[url];
  return views;
}

// Uploaded artwork is the most useful starting view for custom modded items.
// Explicit view choices remain available, and legit items retain their game view.
export function defaultView(item,options=viewOptions(item)) {
  if (item?.listing==='Modded') {
    if (options.original) return 'original';
    if (options.tackle) return 'tackle';
  }
  return options.game ? 'game' : Object.keys(options)[0];
}

export function browse({codes,validCode,serialLimit,inspectCodes,apply,element,liveBase}) {
  const dialog=document.getElementById('lootCatalog');
  const search=byId('Search'), source=byId('Source'), sort=byId('Sort'), rows=byId('Rows');
  const mode=byId('Mode'), clear=byId('Clear'), confirm=byId('Apply'), warning=byId('Alert');
  const fields={}, panel=byId('Filters'), listing=byId('Listing'), showFilters=byId('Toggle'), preview=byId('Card');
  const controller=new AbortController();
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:controller.signal});
  const size=byId('Size');
  let data, matches=[], review=false, filtering=false, page=0, pageSize=Number(size.value);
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
    if(!review){
      const entry=rows.children[index%pageSize],b=entry.querySelector('.itemPick'),picked=selected.has(serial);
      entry.classList.toggle('picked',picked);
      b.textContent=picked?'Remove':'+ Add';
      b.setAttribute('aria-label',(picked?'Remove ':'Add ')+item.name);
      b.focus({preventScroll:true});
      return;
    }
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
  let preferred='auto';
  const buttons=byId('Views');
  const observer=typeof IntersectionObserver==='function' ? new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      observer.unobserve(entry.target);
      entry.target.loadCard?.();
    }
  },{root:rows,rootMargin:'220px 0px'}) : null;

  function viewButtons(node,choices,select,small=false){
    node.replaceChildren();
    for(const choice of choices){
      const b=element('button');
      b.append(element('span',small ? shortModes[choice] : modes[choice]));
      b.title=modes[choice];
      b.setAttribute('aria-label',modes[choice]);
      if(node===buttons)b.dataset.short=shortModes[choice];
      b.type='button';
      b.dataset.view=choice;
      b.onclick=()=>select(choice);
      node.append(b);
    }
    return current=>{
      for(const b of node.children)b.setAttribute('aria-pressed',String(current===b.dataset.view));
    };
  }
  const setPreferred=viewButtons(buttons,['auto','game','full','original','tackle'],choice=>{
    preferred=choice;
    setPreferred(choice);
    for(const card of rows.children)card.selectView?.(choice);
  });
  setPreferred(preferred);
  function gallery(parent,item,index,initial,large=false){
    const options=viewOptions(item), choices=Object.keys(options);
    const tabs=element('div',null,'cardTabs'),caption=element('div',null,'cardCaption');
    tabs.setAttribute('role','group');
    tabs.setAttribute('aria-label','Card views for '+item.name);
    const frame=element(large?'div':'button',null,'cardSurface');
    let current,version=0;
    if(!large){
      frame.type='button';
      frame.setAttribute('aria-label','Enlarge '+item.name);
      frame.setAttribute('aria-haspopup','dialog');
      frame.onclick=()=>showCard(item,index,current);
    } else {
      frame.onclick=event=>{if(event.target.tagName==='IMG')frame.classList.toggle('zoomed');};
    }
    const mark=viewButtons(tabs,choices,select,!large);
    tabs.hidden=choices.length===1;
    if(large)parent.append(tabs,caption,frame);
    else parent.append(frame,tabs,caption);
    const x=item.gzoCard;
    function select(mode){
      const choice=mode==='auto' ? defaultView(item,options) : options[mode]?mode:choices[0];
      if(choice===current && frame.children.length && !frame.dataset.failed)return;
      current=choice;mark(current);
      if(!large)parent.activeView=current;
      const seq=++version;
      frame.replaceChildren();
      frame.classList.remove('zoomed');
      delete frame.dataset.failed;
      if(large)parent.scrollTop=0;
      const upgraded=x?.before>0 && x.before!==item.level && item.level ? ' · Level '+x.before+' → '+item.level : '';
      caption.textContent=({
        game:(x?.credit || 'GZO · In-game export')+upgraded+(x?.gameWarnings?' · Check artwork':''),
        full:'GZO · Full Details · MATTMAB × FUNK'+upgraded,
        original:item.card?.source+' · Uploaded image. Level and roll may differ.',
        tackle:'Tacklebox · Original image',
        calc:'MSBT · Calculated offline. Unverified in game.',
        reference:'Lootlemon · Reference image. Roll may differ.'
      })[choice];
      if(choice==='game' && x.gameLevel && Number(String(x.gameLevel).match(/\d+/)?.[0])!==item.level)
        caption.textContent+=' · Game displays '+x.gameLevel;
      if(!large){
        caption.title=caption.textContent;
        frame.title='Enlarge '+item.name;
        const pages=options[choice].length;
        if(pages>1)frame.dataset.pages=pages+' pages';
        else delete frame.dataset.pages;
      }
      const visible=()=>seq===version && frame.isConnected;
      const fail=()=>{
        if(!visible()||frame.dataset.failed)return;
        frame.dataset.failed='true';
        frame.replaceChildren(element('span','This view is unavailable. Try another view or open the source.','note'));
      };
      frame.loadCard=async()=>{
        if(!visible())return;
        if(choice==='calc'){
          const result=await loadCalculated(item.serial,liveBase);
          if(!visible())return;
          if(!clean(result?.title)||!Array.isArray(result?.sections)){
            if(options.reference)select('reference');else fail();
            return;
          }
          const box=element('section',null,'calculated');
          box.append(element('h3',result.title));
          for(const section of result.sections){
            const lines=Array.isArray(section?.lines)?section.lines.map(clean).filter(Boolean):[];
            if(!lines.length)continue;
            if(clean(section.label))box.append(element('h4',section.label));
            for(const line of lines)box.append(element('p',line));
          }
          frame.replaceChildren(box);
        }else for(const url of large ? options[choice] : options[choice].slice(0,1)){
          const img=element('img');
          img.referrerPolicy='no-referrer';
          img.decoding='async';
          img.alt=item.name+' · '+modes[choice];
          if(large){
            img.style.minHeight='220px';
            img.onload=()=>img.style.removeProperty('min-height');
          }
          img.onerror=fail;
          img.src=url;
          frame.append(img);
        }
      };
      if(large||!observer)queueMicrotask(frame.loadCard);
      else {observer.unobserve(frame);observer.observe(frame);}
    }
    if(!large)parent.selectView=select;
    select(initial);
  }
  function showCard(item,index,view) {
    const body=document.getElementById('cardBody'), pick=document.getElementById('cardPick');
    document.getElementById('cardTitle').textContent=item.name;
    document.getElementById('cardSource').textContent=item.source+' · '+(item.level?'Level '+item.level:'Catalog details');
    body.replaceChildren();
    gallery(body,item,index,view || rows.children[index%pageSize]?.activeView || preferred,true);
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
    pick.disabled=!selected.has(item.serial) && item.serial.length>serialLimit;
    if (pick.disabled) pick.textContent='Code exceeds this host’s '+serialLimit.toLocaleString()+' character limit';
    pick.onclick=()=>{preview.close();toggle(item,index);};
    preview.showModal();
    preview.scrollTop=0;
  }
  function row(item,index) {
    const picked=selected.has(item.serial);
    const card=element('div',null,'lootRow'+(picked?' picked':''));
    const text=element('div',null,'lootHeading');
    if (item.refs.length) {
      const title=element('button',item.name,'itemTitle');
      title.type='button';
      title.title=item.name;
      title.setAttribute('aria-haspopup','dialog');
      title.onclick=()=>showCard(item,index);
      card.onclick=event=>{
        if (!event.target.closest('button,a,details')) showCard(item,index);
      };
      text.append(title);
    } else text.append(element('strong',item.name));
    const meta=[data.enriched && item.listing,item.level?'Lv '+item.level:'',item.type,item.hero].filter(Boolean);
    if(meta.length)text.append(element('div',meta.join(' · '),'note'));
    const details=element('details');
    details.append(element('summary','View code'));
    if(item.refs.length){
      const source=[item.rarity,item.manufacturer,item.creator && 'By '+item.creator].filter(Boolean).join(' · ');
      if(source)details.append(element('div',source,'note'));
      details.append(renderLinks(item));
    }
    details.append(element('code',item.serial));
    const change=element('button',picked?'Remove':'+ Add');
    change.type='button';
    change.className='itemPick';
    change.setAttribute('aria-label',(picked?'Remove ':'Add ')+item.name);
    if (!picked && item.serial.length>serialLimit) {
      change.disabled=true;
      change.textContent='Code too long';
      text.append(element('div','This host allows '+serialLimit.toLocaleString()+' characters per code.','note'));
    }
    change.onclick=()=>toggle(item,index);
    card.append(text);
    if(item.refs.length)gallery(card,item,index,preferred);
    const actions=element('div',null,'lootActions');
    actions.append(details,change);
    card.append(actions);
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
    size.hidden=filtering || count<=25;
    byId('Pager').hidden=filtering || pages<=1;
    showFilters.setAttribute('aria-expanded',String(filtering));
    panel.hidden=!filtering;
    rows.hidden=filtering;
    byId('Display').hidden=filtering;
    confirm.textContent=filtering ? 'Show '+count.toLocaleString()+' items' : 'Use codes';
    if (filtering) return;
    byId('Page').textContent=(page+1)+' / '+pages;
    byId('Next').disabled=page+1>=pages;
    byId('Prev').disabled=page===0;
    observer?.disconnect();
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
  byId('Saved').hidden=true;
  byId('Tools').hidden=byId('Pager').hidden=size.hidden=clear.hidden=mode.hidden=confirm.hidden=true;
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
    observer?.disconnect();
    buttons.replaceChildren();
    byId('Display').hidden=false;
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
  loadCatalog(validCode,request.signal,liveBase).then(result=>{
    if (!dialog.open || controller.signal.aborted) return;
    data=result;
    byId('Saved').hidden=!data.saved;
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
    on(size,'change',()=>{
      const start=page*pageSize;
      pageSize=Number(size.value);
      page=Math.floor(start/pageSize);
      render();
    });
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
