import {normalizeGear} from './guest-items.mjs';

const base='https://save-editor.be/GZO/Borderlands3/';
let catalog;
const el=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
};
function button(label,action,cls){
  const b=el('button',label,cls);
  b.type='button'; b.onclick=action;
  return b;
}
function art(path){
  if(typeof path!=='string'||!path)return '';
  try{
    const url=new URL(path,base);
    if(url.href.startsWith(base+'codes/') && !/%(25|2f|5c|00)/i.test(url.pathname)
      && /\/(Legit|Modded)\/.+\.(png|jpe?g|webp)$/i.test(url.pathname))return url.href;
  }catch{}
  return '';
}
async function load(){
  const response=await fetch(base+'codes/api.php?action=catalog',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(18000)});
  if(!response.ok)throw Error();
  const data=await response.json(),items=new Map();
  for(const list of ['legit','modded']){
    for(const row of data[list]??[]){
      const variants=Array.isArray(row.variants)?[...row.variants]:[];
      if(row.base85&&!variants.some(v=>v.base85===row.base85))variants.unshift(row);
      for(const v of variants){
        let code;
        try{code=normalizeGear(v.base85)}catch{continue}
        if(items.has(code))continue;
        const name=[row.name||'Unnamed gear',v.label].filter(Boolean).join(' · ');
        const type=String(row.type||row.category||'Other');
        const creator=String(row.creator||'GZO community');
        items.set(code,{code,name,type,creator,list,image:art(row.image),thumb:art(row.imageThumb),
          search:[name,type,creator,row.notes,row.category,row.rarity,row.dlc,code].join(' ').toLowerCase()});
      }
    }
  }
  if(!items.size)throw Error();
  return [...items.values()];
}

export function browseGear(cart){
  const d=el('dialog',null,'gear-dialog');
  d.setAttribute('aria-label','Borderlands 3 item catalog');
  const head=el('div',null,'gear-row'), bar=el('div',null,'gear-tools'), results=el('div',null,'gear-grid');
  const query=el('input'),type=el('select'),list=el('select'),feedback=el('span'),foot=el('div',null,'gear-row');
  const finish=button('Done',()=>d.close(),'choose');
  head.append(el('h2','BL3 item catalog'),button('Close',()=>d.close()));
  query.type='search';query.placeholder='Search gear, creators or codes';
  query.setAttribute('aria-label','Search catalog');type.setAttribute('aria-label','Item type');list.setAttribute('aria-label','GZO section');
  type.add(new Option('All types',''));
  for(const id of ['','legit','modded'])list.add(new Option(id==='legit'?'Legit':id?'Modded':'All sections',id));
  bar.append(query,type,list);
  const next=button('Next',()=>{page++;render()}),back=button('Previous',()=>{page--;render()});
  const pager=el('div',null,'gear-actions');pager.append(back,next,finish);
  feedback.setAttribute('role','status');
  foot.append(feedback,pager);
  d.append(head,bar,results,foot);
  d.onclose=()=>d.remove();
  document.body.append(d);d.showModal();
  let page=0,items=[];
  function render(){
    const terms=query.value.toLowerCase().trim().split(/\s+/);
    const hits=items.filter(i=>(!type.value||type.value===i.type)&&(!list.value||list.value===i.list)&&terms.every(t=>i.search.includes(t)));
    const start=page*24;
    back.disabled=!page;next.disabled=start+24>=hits.length;
    feedback.textContent=hits.length?(start+1)+'–'+Math.min(hits.length,start+24)+' of '+hits.length.toLocaleString()+' · GZO':'No matches';
    finish.textContent=cart?'Done · '+cart.size()+'/'+cart.limit:'Done';
    results.replaceChildren();
    for(const item of hits.slice(start,start+24)){
      const card=el('article',null,'gear-card');
      const link=el('a');
      if(item.image||item.thumb){
        link.href=item.image||item.thumb;link.target='_blank';link.rel='noopener noreferrer';
        const img=el('img');img.loading='lazy';img.alt=item.name+' · open full card';img.referrerPolicy='no-referrer';
        img.onerror=()=>{if(item.image&&img.src!==item.image)img.src=item.image;else link.textContent='Card unavailable'};
        img.src=item.thumb||item.image;link.append(img);
      }else link.textContent='No card available';
      const meta=el('small',(item.list==='legit'?'Legit':'Modded')+' · '+item.type+' · '+item.creator);
      const copy=button('Copy code',async()=>{
        try{await navigator.clipboard.writeText(item.code);copy.textContent='Copied'}catch{const input=el('input');input.value=item.code;input.readOnly=true;card.append(input);input.select()}
      });
      const actions=el('div',null,'gear-actions');
      if(cart){
        const add=button('',()=>{
          if(cart.has(item.code))cart.remove(item.code);
          else if(cart.size()<cart.limit)cart.add(item);
          else {feedback.textContent='Selection full. Remove an item first.';return}
          mark();finish.textContent='Done · '+cart.size()+'/'+cart.limit;
        });
        function mark(){const picked=cart.has(item.code);add.textContent=picked?'Remove':'Add';add.setAttribute('aria-pressed',String(picked))}
        mark();actions.append(add);
      }
      actions.append(copy);card.append(link,el('strong',item.name),meta,actions);results.append(card);
    }
    results.scrollTop=0;
  }
  for(const input of [query,type,list])input.oninput=()=>{page=0;render()};
  async function start(){
    back.disabled=next.disabled=true;
    feedback.textContent='Loading items from GZO…';
    try{
      items=await (catalog??=load());
      if(!d.open)return;
      for(const name of [...new Set(items.map(i=>i.type))].sort())type.add(new Option(name,name));
      render();
    }catch{
      catalog=null;
      feedback.textContent='GZO is unavailable. '+(cart?'You can still paste codes.':'Try again shortly.');
      results.replaceChildren(button('Retry',start));
    }
  }
  start();
}

export function visitGear(row,choices,builds,current){
  const loot=choices.find(c=>c.offer.id==='loot');
  if(!loot)return;
  const box=el('section',null,'gear-box');
  const limit=row.gearLimit;
  loot.line.after(box);
  const title=el('div',null,'gear-row');
  title.append(el('h4','Your own gear'));
  box.append(title);
  if(!limit){
    title.append(button('Browse item catalog',()=>browseGear()));
    box.append(el('p','This host is not accepting item codes. Look for “Choose your own items” on the lobby list.'));
    return;
  }
  const pool=new Map(),count=el('strong'),status=el('p'),list=el('ol'),paste=el('textarea');
  const clear=button('Use host loot',reset);
  title.append(count);
  status.setAttribute('role','status');
  const tools=el('div',null,'gear-actions');
  const catalogButton=button('Item catalog',()=>browseGear(cart),'choose');
  const extra=el('div',null,'gear-paste');
  const toggle=button('Paste codes',()=>{extra.hidden=!extra.hidden;toggle.setAttribute('aria-expanded',String(!extra.hidden));if(!extra.hidden)paste.focus()});
  toggle.setAttribute('aria-expanded','false');
  tools.append(catalogButton,toggle,clear);
  paste.rows=3;paste.spellcheck=false;paste.maxLength=12000;
  paste.placeholder='BL3(…)  —  one item per line';
  paste.setAttribute('aria-label','Paste BL3 item codes');
  extra.hidden=true;
  extra.append(paste,button('Add codes',()=>{
    if(!loot.include.checked)return;
    const codes=paste.value.trim().split(/[\s,;]+/);
    let i=0;
    try{
      const additions=new Map();
      for(const raw of codes){
        i++;
        const code=normalizeGear(raw);
        if(!pool.has(code))additions.set(code,{name:'Pasted item · '+code.slice(4,11)+'…'+code.slice(-7,-1),code});
      }
      if(additions.size+pool.size>limit)throw Error('Only '+(limit-pool.size)+' spaces left.');
      for(const item of additions.values())pool.set(item.code,item);
      paste.value='';
      extra.hidden=true;
      toggle.setAttribute('aria-expanded','false');
      sync();
      const dupes=codes.length-additions.size;
      status.textContent=additions.size+' added.'+(dupes?' '+dupes+' duplicates skipped.':'');
    }catch(e){status.textContent='Code '+i+' · '+e.message+' Nothing added.'}
  }));
  box.append(el('p','Choose up to '+limit+' distinct items instead of the host’s gear or a build. Your other boosts stay selected. Codes may be modded.'),tools,extra,status,list);
  const cart={limit,size:()=>pool.size,has:code=>pool.has(code),
    add(item){if(current()&&pool.size<limit){pool.set(item.code,item);sync()}},
    remove(code){pool.delete(code);sync()}};
  function reset(){pool.clear();paste.value='';extra.hidden=true;toggle.setAttribute('aria-expanded','false');sync()}
  function sync(){
    const enabled=loot.include.checked;
    if(!enabled){pool.clear();paste.value='';extra.hidden=true;toggle.setAttribute('aria-expanded','false')}
    const picked=pool.size>0;
    if(picked)builds?.reset();
    const section=document.querySelector('#visit-options .visit-builds');
    if(section)section.hidden=picked;
    loot.line.classList.toggle('custom-gear',picked);
    loot.sync?.();builds?.sync();
    if(picked){
      if(loot.amount)loot.amount.disabled=loot.max.disabled=true;
      loot.text.textContent='Your gear · '+pool.size;
      loot.include.setAttribute('aria-label',loot.text.textContent);
    }else if(!builds){
      loot.text.textContent=loot.labelText;
      loot.include.setAttribute('aria-label',loot.labelText);
    }
    count.textContent=pool.size+' / '+limit;
    clear.hidden=!picked;catalogButton.disabled=toggle.disabled=!enabled;
    status.textContent=enabled?'':'Turn on guest loot to choose items.';
    list.replaceChildren();
    for(const {name,code} of pool.values()){
      const li=el('li',null,'gear-row');
      const remove=button('Remove',()=>cart.remove(code));
      remove.setAttribute('aria-label','Remove '+name);
      li.append(el('span',name),remove);list.append(li);
    }
  }
  return {sync,reset,selection(){
    if(paste.value.trim()){extra.hidden=false;paste.focus();throw Error('Select Add codes or clear the unsubmitted codes before reviewing.')}
    return pool.size?[...pool.keys()]:undefined;
  },summary:()=>[...pool.values()].map(i=>i.name).join(' · ')};
}
