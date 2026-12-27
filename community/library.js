'use strict';
const API='https://msbt-community-library.screename53.workers.dev';
function folderHeading(title, credit, folder, build, count) {
  title.textContent = build ? build.name+' · Level 70' : folder.title;
  credit.replaceChildren();
  if (!build) {
    credit.textContent='Folder credit: '+folder.creator+' · '+count+' items';
    return;
  }
  credit.append(node('strong','Build by '+build.authors.join(', ')),node('br',''));
  if(build.coverage && build.gear){
    const g=build.gear, badge=node('span',build.coverage);
    badge.className='gear-badge '+build.coverage.split(' ')[0].toLowerCase();
    const type=node('span',build.type);type.className='gear-type';
    const present=[g.weapons+'/4 weapon slots'],missing=[];
    const unused=g.unusedWeapons||0, remaining=4-g.weapons-unused;
    if(unused)present.push(unused+' weapon slot'+(unused===1?'':'s')+' empty in the video');
    if(remaining>0)missing.push(remaining+' weapon slot'+(remaining===1?'':'s'));
    for(const [key,label] of Object.entries({shield:'shield',ordnance:'ordnance',repkit:'repkit',classMod:'class mod',enhancement:'enhancement'})){
      (g[key]?present:missing).push(label);
    }
    const slots=node('span','');slots.className='gear-slots';
    slots.append(node('b','Included'),' · '+present.join(', '));
    if(missing.length)slots.append(node('br',''),node('b','Missing'),' · '+missing.join(', '));
    credit.append(badge,' ',type,slots);
  }
  if(build.scope)credit.append(build.scope,node('br',''));
  if(build.credit)credit.append(build.credit,node('br',''));
  const link=(url,label)=>{
    const a=node('a',label);a.href=url;credit.append(a,' · ');
  };
  if(build.slug && /^[a-z0-9-]+$/.test(build.slug))link('/community/builds/'+build.slug+'/','Build overview');
  for(const url of build.guides){
    if(/^https:\/\/www\.youtube\.com\/watch\?v=/.test(url)){
      const stamp=/&t=(\d+)s$/.exec(url);
      const seconds=stamp && Number(stamp[1]);
      link(url,stamp?'Watch at '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Watch video');
    }
    if(/^https:\/\/mobalytics\.gg\/borderlands-4\//.test(url))link(url,'Read guide');
  }
  credit.append(node('small','Gear added by '+build.addedBy+' · '+count+' items'));
}
function addImport(host,id,digest){
  if(!communityFolderContract.ID.test(id)||!/^[a-f0-9]{64}$/.test(digest))return;
  const link=node('a','Open in MSBT');
  link.href='msbt://community/'+id+'?digest='+digest;
  link.title='Requires MSBT 2.45.0 or later. On earlier versions, use the share link or download the folder.';
  host.append(' ',link);
}
const $=id=>document.getElementById(id);
let next=null,query=(new URLSearchParams(location.search).get('q')||'').slice(0,100),current=null,shown=0,listRun=0,detailRun=0;
const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
async function request(route){
  const response=await fetch(API+route,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw Error(response.status===404?'This folder is no longer available.':'The library could not load. Please try again.');
  const reader=response.body.getReader(),parts=[];let length=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>communityFolderContract.MAX_BYTES+2*1024*1024){await reader.cancel();throw Error('This folder exceeds the download limit.');}parts.push(value);}}finally{reader.releaseLock();}
  const data=JSON.parse(await new Blob(parts).text());if(!data.ok)throw Error(data.message||'Library request failed.');return data;
}
const buildSelects=[...document.querySelectorAll('#gear-options select')];
const filters=()=>Object.fromEntries(buildSelects.filter(s=>s.value).map(s=>[s.name,s.value]));
for(const select of buildSelects){
  const initial=new URLSearchParams(location.search).get(select.name);
  if([...select.options].some(o=>o.value===initial))select.value=initial;
  if(select.value)$('gear-options').open=true;
  select.onchange=()=>$('search').requestSubmit();
}
$('search').onreset=()=>setTimeout(()=>$('search').requestSubmit(),0);
function sourceGuides(){
  const host=$('source-guides');
  if(!host)return;
  const {hunter,author,type,coverage}=filters();
  const entries=[...host.querySelectorAll('li')];
  const needle=query.toLowerCase();
  for(const li of entries){
    const attrs=li.dataset;
    li.hidden=!!coverage || !!(hunter && hunter!==attrs.hunter) || !!(type && type!==attrs.type) ||
      !!(author && !JSON.parse(attrs.author).includes(author)) ||
      !(li.textContent+' '+attrs.hunter+' '+li.querySelector('a').pathname).toLowerCase().includes(needle);
  }
  const matches=entries.filter(li=>!li.hidden).length;
  host.hidden=!matches;
  host.open=!!matches && !!(query||hunter||author||type);
  host.querySelector('summary').textContent=matches+' written build guide'+(matches===1?'':'s')+' without item folders';
}
async function browse(append=false){
  if(!append)sourceGuides();
  const run=++listRun;$('status').textContent='Loading community folders…';$('more').disabled=true;
  if(!append){$('collections').replaceChildren();next=null;$('more').hidden=true;}
  try{const data=await request('/folders?'+new URLSearchParams({...filters(),q:query,offset:append?next||0:0,limit:$('page-size').value}));if(run!==listRun)return;
    for(const folder of data.folders){
      const card=node('article',''),title=node('h2',''),credit=node('p','');
      card.className='collection';
      folderHeading(title,credit,folder,folder.build,folder.item_count);
      card.append(title,credit,node('p',folder.build?.summary||folder.description));
      const button=node('button','Preview folder');button.type='button';
      button.dataset.folder=folder.id;
      button.addEventListener('click',()=>openFolder(folder.id));card.append(button);addImport(card,folder.id,folder.digest);$('collections').append(card);
    }
    next=data.next;$('more').hidden=next===null;$('status').textContent=$('collections').children.length?`${$('collections').children.length} folders shown`:'No approved folders found. Try another search.';
  }catch(error){if(run===listRun)$('status').textContent=error.message;}finally{if(run===listRun)$('more').disabled=false;}
}
// Search the entire collection even if later pages have never been displayed.
// Match the exact serial and leave the signed folder and GZO credits alone.
async function indexCardNames(view) {
  const serials = new Set(view.folder.items.map(item=>item.serial));
  const entries = await Promise.all(Array.from(serials, async serial=>{
    if (view.names.has(serial)) return;
    const card = await CommunityImages.generatedMatch(serial);
    if (typeof card?.name==='string' && card.name.trim()) return [serial,card.name.trim()];
  }));
  if (current!==view) return;
  for (const entry of entries) if (entry) view.generatedNames.set(...entry);
  if ($('item-query').value.trim()) renderItems();
}
async function openFolder(id){
  const run=++detailRun;window.CommunityBuildVideos?.clear();current=null;$('preview').hidden=true;
  if(!communityFolderContract.ID.test(id)){$('status').textContent='Invalid folder link.';return;}
  $('status').textContent='Loading folder…';
  try{const data=await request('/folders/'+id);const folder=communityFolderContract.normalize(data.folder);
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(folder)))),b=>b.toString(16).padStart(2,'0')).join('');
    if(digest!==data.digest)throw Error('Folder integrity check failed. Please try again.');if(run!==detailRun)return;
    const names=new Map();await Promise.all(folder.items.map(async item=>{const match=data.item_details?.[await CommunityImages.hash(item.serial)];if(match?.title_source==='GZO'&&match.title)names.set(item.serial,match.title);}));if(run!==detailRun)return;current={id,folder,digest,images:data.images||[],names,generatedNames:new Map()};
    folderHeading($('folder-title'),$('creator'),folder,data.build,folder.items.length);
    addImport($('creator'),id,digest);
    if(!data.build)window.CommunityBuildVideos?.show(id,folder);
    $('description').textContent=data.build?.submitted?data.build.summary:folder.description;$('item-query').value='';$('copy-status').textContent='';$('preview').hidden=false;renderItems();if(folder.items.length>50)indexCardNames(current).catch(()=>{});if(location.hash!=='#'+id)history.pushState({folder:id},'','#'+id);
    $('preview').focus();
    $('status').textContent='Folder ready.';
  }catch(error){if(run===detailRun)$('status').textContent=error.message;}
}
function renderItems(append=false){if(!current)return;const needle=$('item-query').value.toLowerCase();const items=current.folder.items.filter(i=>((current.names.get(i.serial)||current.generatedNames.get(i.serial)||'')+' '+i.name+' '+i.folder).toLowerCase().includes(needle));if(!append){shown=0;$('items').replaceChildren();}for(const item of items.slice(shown,shown+50)){const row=node('div','');row.className='item';const title=current.names.get(item.serial)||current.generatedNames.get(item.serial)||item.name;const heading=node('strong',title);heading.title='Saved label: '+item.name;row.append(heading,node('small',item.folder||'Folder root'));if(current.names.has(item.serial))row.append(node('small','GZO title · exact code match'+(title!==item.name?' · Saved label: '+item.name:'')));const code=document.createElement('textarea');code.readOnly=true;code.value=item.serial;code.setAttribute('aria-label',title+' item code');const copy=node('button','Copy code');copy.type='button';copy.onclick=()=>copyText(item.serial);const picture=node('div','');row.append(picture);picture.addEventListener('community-card-name',event=>{if(event.detail?.serial===item.serial&&picture.isConnected&&!current.names.has(item.serial)){heading.textContent=event.detail.name;code.setAttribute('aria-label',event.detail.name+' item code');current.generatedNames.set(item.serial,event.detail.name);}});CommunityImages.show(picture,item,current.images,API).catch(()=>{});row.append(code,copy);$('items').append(row);}shown=Math.min(items.length,shown+50);$('item-count').textContent=`${shown} of ${items.length} matching items`;$('more-items').hidden=shown>=items.length;}
async function copyText(text){try{await navigator.clipboard.writeText(text);$('copy-status').textContent='Copied.';}catch{$('copy-status').textContent='Clipboard unavailable. Select the code text to copy it, or download the folder.';}}
$('search').onsubmit=event=>{
  event.preventDefault();query=$('query').value.trim().slice(0,100);
  // A new search invalidates the old preview, including an in-flight download.
  ++detailRun;window.CommunityBuildVideos?.clear();current=null;$('preview').hidden=true;
  const url=new URL(location.href);url.hash='';
  for(const {name,value} of buildSelects){
    if(value)url.searchParams.set(name,value);else url.searchParams.delete(name);
  }
  if(query)url.searchParams.set('q',query);else url.searchParams.delete('q');
  history.replaceState(null,'',url.pathname+url.search);
  browse();
};
$('more').onclick=()=>browse(true);$('more-items').onclick=()=>renderItems(true);$('item-query').oninput=()=>renderItems();
$('copy-link').onclick=()=>current&&copyText(API+'/share/'+current.id);
$('copy-codes').onclick=()=>current&&copyText(current.folder.items.map(i=>i.serial).join('\n'));
$('download').onclick=()=>{if(!current)return;const url=URL.createObjectURL(new Blob([JSON.stringify({ok:true,id:current.id,digest:current.digest,folder:current.folder},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='community-folder-'+current.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('query').value=query;
// Preserve the filtered results and their pagination when returning from a preview.
window.addEventListener('hashchange',event=>{
  const id=location.hash.slice(1);
  if(communityFolderContract.ID.test(id))return openFolder(id);
  const old=new URL(event.oldURL).hash.slice(1);
  if(!communityFolderContract.ID.test(old))return;
  ++detailRun;
  window.CommunityBuildVideos?.clear();
  current=null;
  $('preview').hidden=true;
  $('status').textContent=$('collections').children.length+' folders shown';
  const button=[...$('collections').querySelectorAll('button[data-folder]')].find(el=>el.dataset.folder===old);
  if(button)button.focus({preventScroll:true});
});
browse().then(()=>{
  const id=location.hash.slice(1);
  if(communityFolderContract.ID.test(id)&&!current)openFolder(id);
});

$('page-size').onchange=()=>browse();
