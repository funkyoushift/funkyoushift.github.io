import {loadCatalog,loadCalculated,viewOptions,defaultView,modes} from './loot-catalog.js?v=compact-catalog-1';

const origin='https://msbt-community-library.screename53.workers.dev';
const hunters=new Set(['Amon','C4SH','Harlowe','Loveless','Rafa','Vex']);
const validCode=s=>typeof s==='string' && /^@U[0-9A-Za-z!#$%&()*+\-;<=>?@^_`{/}~]+$/.test(s);
const id=s=>typeof s==='string' && /^[a-f0-9]{32}$/.test(s);
const uuid=s=>typeof s==='string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
const hash=s=>typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
const size=24;
let active;

async function get(path) {
  const response=await fetch(origin+path,{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw Error('Unavailable');
  const result=await response.json();
  if (result?.ok!==true) throw Error('Unavailable');
  return result;
}
function refValid(b) {
  return b && hunters.has(b.hunter) && uuid(b.id) && hash(b.digest) && ['fixed','random'].includes(b.mode);
}
function itemValid(item) {
  return item && validCode(item.serial) && Number.isSafeInteger(item.count) && item.count>0 &&
    ['guaranteed','pool'].includes(item.section);
}
function generatedCard(item) {
  const card=item?.generatedCard;
  return hash(card?.serialHash) && hash(card?.contentHash) ? card : null;
}
async function folder(ref) {
  const data=await get('/folders/'+ref.id);
  if (data.id!==ref.id || data.digest!==ref.digest || data.status!=='approved' || !Array.isArray(data.folder?.items))
    throw Error('Build unavailable');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(JSON.stringify(data.folder)))),b=>b.toString(16).padStart(2,'0')).join('');
  if (digest!==ref.digest || !data.folder.items.every(item=>validCode(item?.serial))) throw Error('Build changed');
  return data.folder;
}

export function openHostGallery(row,element,trigger) {
  const preview=row?.lootPreview;
  if (!id(preview?.previewId) || !['random','all'].includes(preview.mode)) return;
  const byId=name=>document.getElementById('hostLoot'+name);
  const dialog=byId('Gallery'), body=byId('Body'), info=byId('Info'), title=byId('Title');
  const prev=byId('Prev'), next=byId('Next'), pageLabel=byId('Page');
  const state={row,remote:0,offset:0,cache:new Map(),build:null,sequence:0,catalog:null};
  let cardTimer=null, cardFetch=false;
  const cardRequests=new Map();
  function scheduleCards(delay=300) {
    if (cardTimer || cardFetch || active!==state || !dialog.open || !cardRequests.size) return;
    cardTimer=setTimeout(()=>{cardTimer=null;void fetchCards();},delay);
  }
  async function fetchCards() {
    if (active!==state || !dialog.open) return;
    for (const [serial,entry] of cardRequests) {
      entry.listeners=entry.listeners.filter(listener=>listener.live());
      if (!entry.listeners.length) cardRequests.delete(serial);
    }
    const fresh=[...cardRequests].filter(([,entry])=>!entry.submitted);
    const batch=(fresh.length?fresh:[...cardRequests]).slice(0,8);
    if (!batch.length) return;
    cardFetch=true;
    try {
      const response=await fetch(origin+'/afk/loot-card-requests',{
        method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',redirect:'error',
        signal:AbortSignal.timeout(15000),body:JSON.stringify({previewId:preview.previewId,
          serials:batch.map(([serial])=>serial),...(!fresh.length?{poll:true}:{})})});
      if (!response.ok) throw Error('Unavailable');
      const result=await response.json();
      if (!result?.ok || !Array.isArray(result.cards)) throw Error('Unavailable');
      for (const [serial,entry] of batch) {
        const card=result.cards.find(row=>row?.serial===serial);
        entry.submitted=true;
        if (card?.pending===true && Date.now()-entry.started<300000) continue;
        cardRequests.delete(serial);
        for (const listener of entry.listeners) if (listener.live()) listener.receive(generatedCard(card));
      }
    } catch {
      for (const [serial,entry] of batch) {
        cardRequests.delete(serial);
        for (const listener of entry.listeners) if (listener.live()) listener.receive(null);
      }
    } finally {
      cardFetch=false;
      scheduleCards([...cardRequests.values()].some(entry=>!entry.submitted)?300:30000);
    }
  }
  function requestHostCard(serial,listener) {
    if (!cardRequests.has(serial)) cardRequests.set(serial,{listeners:[],submitted:false,started:Date.now()});
    cardRequests.get(serial).listeners.push(listener);
    // A fresh visible card should not have to wait for a pending poll timer.
    clearTimeout(cardTimer);cardTimer=null;scheduleCards();
  }
  active=state;
  const live=seq=>active===state && dialog.open && state.sequence===seq;
  const catalog=loadCatalog(validCode).catch(()=>null);
  dialog.onclose=()=>{if(active===state) active=null;clearTimeout(cardTimer);cardTimer=null;cardRequests.clear();state.sequence++;trigger?.focus();};
  byId('Close').onclick=()=>dialog.close();
  prev.onclick=()=>move(-1);
  next.onclick=()=>move(1);
  function loading(text) {
    body.replaceChildren(element('p',text,'note'));
    prev.disabled=next.disabled=true;
    pageLabel.textContent='';
  }
  function sourceLink(url,label) {
    const a=element('a',label+' ↗');
    a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    return a;
  }
  function itemCard(item) {
    const node=element('section',null,'hostLootRow');
    const found=state.catalog?.lookup.get(item.serial);
    node.append(element('h3',found?.name || 'Custom item'),element('p',
      (item.section==='guaranteed'?'Guaranteed':item.section==='pool' && preview.mode==='random'?'Random pool':'Selected pool')+
      ' · '+item.count.toLocaleString()+' ×','note'));
    const code=element('details');
    code.append(element('summary','Exact serial'),element('code',item.serial));
    if (found?.refs?.length) {
      const links=element('div',null,'lootRefs');
      for (const ref of found.refs) if (ref.url) links.append(sourceLink(ref.url,ref.name));
      node.append(links);
    }
    const views=found ? viewOptions(found) : {calc:[]};
    const choices=Object.keys(views);
    const tabs=element('div',null,'cardTabs'), caption=element('p',null,'note');
    const frame=element('div',null,'cardSurface');
    let version=0, selected, loaded=false;
    function select(choice) {
      selected=choice; loaded=false;version++;
      for(const button of tabs.children) button.setAttribute('aria-pressed',String(button.dataset.view===choice));
      frame.replaceChildren();caption.textContent='';load();
    }
    async function load() {
      if (loaded || !node.isConnected) return;
      loaded=true;
      const seq=version, choice=selected;
      const generated=choice==='calc' && generatedCard(item);
      if (generated) {
        try {
          const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
            new TextEncoder().encode(item.serial))),b=>b.toString(16).padStart(2,'0')).join('');
          if (!node.isConnected || seq!==version) return;
          if (digest!==generated.serialHash) throw Error();
          const img=element('img');
          img.alt='Host-calculated item card · unverified';
          img.referrerPolicy='no-referrer';img.loading='lazy';img.decoding='async';
          caption.textContent='Host · Calculated card. Unverified in game.';
          img.onerror=()=>{
            if (!node.isConnected || seq!==version) return;
            frame.replaceChildren();caption.textContent='Card unavailable for this exact serial.';
          };
          img.src=origin+'/afk/loot-card?lobby='+preview.previewId+'&serial='+generated.serialHash+'&v='+generated.contentHash;
          frame.append(img);
          return;
        } catch {
          if (node.isConnected && seq===version) caption.textContent='Card unavailable for this exact serial.';
          return;
        }
      }
      if (choice==='calc') {
        const result=await loadCalculated(item.serial);
        if (!node.isConnected || seq!==version) return;
        if (!result || typeof result.title!=='string' || !Array.isArray(result.sections)) {
          if (!state.build && state.cache.get(state.remote)?.automaticCards && item.serial.length<=8192) {
            caption.textContent='Waiting for the host to calculate this card…';
            requestHostCard(item.serial,{live:()=>node.isConnected && seq===version,receive:card=>{
              if (!card) {caption.textContent='Card unavailable at the moment.';return;}
              item.generatedCard=card;loaded=false;void load();
            }});
          } else caption.textContent='Card unavailable for this exact serial.';
          return;
        }
        caption.textContent='MSBT · Calculated offline. Unverified in game.';
        const box=element('div',null,'calculated');
        box.append(element('h3',result.title));
        for (const section of result.sections) {
          if (typeof section?.label==='string') box.append(element('h4',section.label));
          for (const line of Array.isArray(section?.lines)?section.lines:[])
            if (typeof line==='string') box.append(element('p',line));
        }
        frame.append(box);
      } else {
        caption.textContent=({game:'GZO · In-game export',full:'GZO · Full Details · MATTMAB × FUNK',
          original:found?.card?.source+' · Original image. Level and roll may differ.',
          tackle:'Tacklebox · Original image',reference:'Lootlemon · Reference image. Roll may differ.'})[choice];
        for (const url of views[choice]) {
          const a=sourceLink(url,'');
          const img=element('img');
          img.alt=(found?.name || 'Item')+' · '+modes[choice];
          img.referrerPolicy='no-referrer';img.loading='lazy';img.decoding='async';img.src=url;
          a.replaceChildren(img);
          frame.append(a);
        }
      }
    }
    const initial=found ? defaultView(found,views) : choices[0];
    for (const choice of choices) {
      const button=element('button',modes[choice]);button.type='button';button.dataset.view=choice;
      button.setAttribute('aria-pressed',String(choice===initial));
      button.onclick=()=>select(choice);
      tabs.append(button);
    }
    selected=initial;
    if (choices.length>1) node.append(tabs);
    node.append(caption,frame,code);
    if (typeof IntersectionObserver==='function') {
      const observer=new IntersectionObserver(entries=>{
        if (entries.some(entry=>entry.isIntersecting)) {observer.disconnect();void load();}
        else if (!node.isConnected) observer.disconnect();
      },{root:dialog,rootMargin:!found ? '0px' : '200px'});
      observer.observe(node);
    } else queueMicrotask(()=>void load());
    return node;
  }
  function controls(totalPages,localCount) {
    const pages=Math.max(1,Math.ceil(localCount/size));
    prev.disabled=state.offset===0 && (state.build!==null || state.remote===0);
    next.disabled=state.offset+1>=pages && (state.build!==null || state.remote+1>=totalPages);
    pageLabel.textContent=state.build ? 'Page '+(state.offset+1)+' / '+pages :
      'Part '+(state.remote+1)+' / '+totalPages+' · Page '+(state.offset+1)+' / '+pages;
  }
  function renderItems(items,totalPages) {
    body.replaceChildren(...items.slice(state.offset*size,(state.offset+1)*size).map(itemCard));
    if (!items.length) body.append(element('p','No serials in this section.','note'));
    controls(totalPages,items.length);
  }
  function renderRemote(data) {
    title.textContent='Offered loot · '+row.hostName;
    info.textContent='Public host selection · '+(data.mode==='random'?'Random pool':'Selected pool')+
      ' · '+data.counts.guaranteed.toLocaleString()+' guaranteed · '+data.counts.pool.toLocaleString()+' pool items. Delivery may vary.';
    renderItems(data.items,data.pages);
    if (Array.isArray(data.builds)) {
      const refs=data.builds.filter(refValid);
      if (refs.length) {
        const section=element('section',null,'hostLootRow');
        section.append(element('h3','Approved class builds'));
        for (const ref of refs) {
          const b=element('button',ref.hunter+' · '+(ref.mode==='random'?'Random option':'Fixed build'));
          b.type='button';b.onclick=()=>openBuild(ref);section.append(b);
        }
        body.append(section);
      }
    }
  }
  async function remotePage(page,last=false) {
    const seq=++state.sequence;
    loading('Loading offered loot…');
    try {
      let data=state.cache.get(page);
      if (!data) {
        data=await get('/afk/loot-preview?lobby='+preview.previewId+'&page='+page);
        if (data.version!==1 || data.previewId!==preview.previewId || data.mode!==preview.mode ||
            data.page!==page || !Number.isSafeInteger(data.pages) || data.pages<1 || page>=data.pages ||
            !Number.isSafeInteger(data.counts?.guaranteed) || !Number.isSafeInteger(data.counts?.pool) ||
            !Array.isArray(data.items) || !data.items.every(itemValid)) throw Error();
        if (state.cache.size>=4) state.cache.delete(state.cache.keys().next().value);
        state.cache.set(page,data);
      }
      state.catalog=await catalog;
      if (!live(seq)) return;
      state.build=null;state.remote=page;state.offset=last?Math.max(0,Math.ceil(data.items.length/size)-1):0;
      renderRemote(data);
    } catch {
      if (live(seq)) {
        loading('This preview is unavailable or has changed. Refresh the lobby list and try again.');
        const retry=element('button','Retry');retry.onclick=()=>remotePage(page,last);body.append(retry);
      }
    }
  }
  async function openBuild(ref) {
    const seq=++state.sequence;
    loading('Verifying approved build…');
    try {
      const data=await folder(ref);
      if (!live(seq)) return;
      const items=data.items.map(item=>({serial:item.serial,count:1,section:'guaranteed'}));
      state.build={ref,items,title:data.title};state.offset=0;renderBuild();
    } catch {
      if (live(seq)) {
        loading('This approved build is unavailable or has changed.');
        backButton();
      }
    }
  }
  function backButton() {
    const b=element('button','Back to offered loot');b.type='button';b.onclick=()=>remotePage(state.remote);
    body.prepend(b);
  }
  function renderBuild() {
    const {ref,items,title:name}=state.build;
    title.textContent=ref.hunter+' · '+(ref.mode==='random'?'Random option':'Fixed build');
    info.textContent=(name || 'Approved community build')+' · '+items.length.toLocaleString()+' items';
    renderItems(items,1);backButton();
  }
  function move(delta) {
    if (state.build) {
      const max=Math.ceil(state.build.items.length/size)-1;
      state.offset=Math.max(0,Math.min(max,state.offset+delta));renderBuild();return;
    }
    const data=state.cache.get(state.remote);
    if (!data) return;
    const max=Math.max(0,Math.ceil(data.items.length/size)-1);
    const offset=state.offset+delta;
    if (offset<0 && state.remote>0) return remotePage(state.remote-1,true);
    if (offset>max && state.remote+1<data.pages) return remotePage(state.remote+1);
    if (offset>=0 && offset<=max) {state.offset=offset;renderRemote(data);}
  }
  if (!dialog.open) dialog.showModal();
  title.textContent='Offered loot · '+row.hostName;info.textContent='';
  void remotePage(0);
}
