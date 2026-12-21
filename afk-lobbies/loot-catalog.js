// Loaded only when a guest opens the item picker. Keep catalog data in this tab.
const byId=id=>document.getElementById('catalog'+id);
const pageSize=30;
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
const normalize=text=>text.normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase();
const clean=value=>typeof value==='string' ? value.trim() : '';
let catalog;

function safeLink(value) {
  try {
    const url=new URL(value);
    if (url.protocol!=='https:' || url.username || url.password || url.port) return;
    if (['save-editor.be','godroll.the-tacklebox.fish','www.lootlemon.com'].includes(url.hostname)) return url.href;
  } catch {}
}

async function loadCatalog(validCode,signal) {
  if (catalog) return catalog;
  const response=await fetch('./catalog.json',{credentials:'omit',redirect:'error',signal});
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
    const type=clean(item.type), manufacturer=clean(item.manufacturer);
    const level=Number.isSafeInteger(item.level) && item.level>0 ? item.level : 0;
    const search=normalize([name,type,manufacturer,level || '',...refs.map(r=>r.name)].join(' '));
    lookup.set(item.serial,{name,serial:item.serial,refs,source:refs[0].name,type,manufacturer,level,search});
  }
  if (!lookup.size) throw Error();
  catalog={lookup,sources:[...sources].sort(collator.compare)};
  return catalog;
}

export function browse({codes,validCode,inspectCodes,apply,element}) {
  const dialog=document.getElementById('lootCatalog');
  const search=byId('Search'), source=byId('Source'), sort=byId('Sort'), rows=byId('Rows');
  const mode=byId('Mode'), clear=byId('Clear'), confirm=byId('Apply'), warning=byId('Alert');
  const controller=new AbortController();
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:controller.signal});
  let data, matches=[], review=false, page=0;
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
    confirm.disabled=!!error;
    alert(error);
  }
  function filter() {
    page=0;
    if (!data) return;
    const terms=normalize(search.value.trim()).split(/\s+/).filter(Boolean);
    matches=[...data.lookup.values()].filter(item=>
      (!source.value || item.refs.some(ref=>ref.name===source.value)) &&
      terms.every(term=>item.search.includes(term)));
    const key=sort.value;
    matches.sort((a,b)=>{
      const first=key==='level' ? b.level-a.level :
        collator.compare(a[key] || '\uffff',b[key] || '\uffff');
      return first || collator.compare(a.name,b.name);
    });
    render();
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
    const buttons=rows.querySelectorAll('button');
    (buttons[Math.min(index%pageSize,buttons.length-1)] || rows).focus({preventScroll:true});
  }
  function row(item,index) {
    const picked=selected.has(item.serial);
    const card=element('div',null,'lootRow'+(picked?' picked':''));
    const text=element('div');
    text.append(element('strong',item.name));
    const meta=[item.type,item.manufacturer,item.level?'Level '+item.level:''].filter(Boolean);
    if (meta.length) text.append(element('div',meta.join(' · '),'note'));
    const refs=element('div',null,'lootRefs');
    for (const ref of item.refs) {
      if (!ref.url) {refs.append(element('span',ref.name));continue;}
      const link=element('a',ref.name+' ↗');
      link.href=ref.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      refs.append(link);
    }
    if (item.refs.length) text.append(refs);
    const details=element('details');
    details.append(element('summary','View code'),element('code',item.serial));
    text.append(details);
    const change=element('button',picked?'Remove':'+ Add');
    change.type='button';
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
    clear.disabled=review ? !count : !(search.value || source.value || sort.value!=='source');
    byId('Summary').textContent=count.toLocaleString()+(review?' selected':' items');
    byId('Pager').hidden=pages<=1;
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
  sort.value='source';
  byId('Summary').textContent='Loading items…';
  byId('Tools').hidden=byId('Pager').hidden=clear.hidden=mode.hidden=confirm.hidden=true;
  byId('Usage').textContent='';
  alert('');
  rows.replaceChildren();
  on(byId('Cancel'),'click',()=>dialog.close());
  on(dialog,'close',()=>{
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
    on(search,'input',filter);
    on(source,'change',filter);
    on(sort,'change',filter);
    on(byId('Prev'),'click',()=>move(-1));
    on(byId('Next'),'click',()=>move(1));
    on(mode,'click',()=>{
      review=!review;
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
        search.value=source.value='';
        sort.value='source';
        filter();
        search.focus();
      }
    });
    on(confirm,'click',()=>{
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
