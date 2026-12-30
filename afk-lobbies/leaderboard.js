(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const base = 'https://msbt-community-library.screename53.workers.dev/afk/';
  const storageKey = 'afk-public-name-tokens-v1';
  function tokens() {
    const raw = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(raw)) throw Error('Storage unavailable');
    return raw;
  }
  function prepare(name) {
    const entries = tokens();
    let entry = entries.find(item => item.name === name && /^[a-f0-9]{64}$/.test(item.token));
    if (!entry) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      entry = {name, token: Array.from(bytes, n => n.toString(16).padStart(2,'0')).join('')};
      entries.push(entry);
      localStorage.setItem(storageKey, JSON.stringify(entries));
      if (!tokens().some(item => item.name === name && item.token === entry.token)) throw Error('Storage unavailable');
    }
    return {name, token:entry.token};
  }
  let pendingUntil=0, lastRead=0;
  window.leaderboardPrivacy = {prepare, submitted(expiresAt) { pendingUntil=expiresAt+60000; }};
  // Refresh on return from the game without keeping a poll running.
  document.addEventListener('visibilitychange',()=>{
    const now=Date.now();
    if (!document.hidden && pendingUntil>now && now-lastRead>15000) rankings();
  });
  async function request(path, options, signal) {
    const response = await fetch(base + path, {credentials:'omit',cache:'no-store',redirect:'error',
      referrerPolicy:'no-referrer',signal,...options});
    if (!response.ok) throw Error('Unavailable');
    const data = await response.json();
    if (!data.ok) throw Error('Unavailable');
    return data;
  }
  let rankingController, privacyController, page=0;
  const metric=byId('leaderMetric'), list=byId('rankList'), status=byId('leaderStatus');
  const pager=document.createElement('div');
  pager.className='actions';
  const prev=document.createElement('button'), next=document.createElement('button'), pageLabel=document.createElement('span');
  prev.type=next.type='button'; prev.textContent='Previous'; next.textContent='Next';
  pager.append(prev,pageLabel,next);
  list.after(pager);
  async function rankings() {
    lastRead=Date.now();
    rankingController?.abort();
    const controller=rankingController=new AbortController();
    const selected=metric.value, requestedPage=page;
    status.textContent='Loading rankings…';
    list.replaceChildren(); list.hidden=true; pager.hidden=true; pager.style.display='none';
    try {
      const data=await request('global?metric='+encodeURIComponent(selected)+'&page='+requestedPage,{},controller.signal);
      if (controller!==rankingController) return;
      if (!Array.isArray(data.rows)) throw Error('Invalid rankings');
      list.replaceChildren();
      const visitors=selected==='visitors';
      const rows=visitors ? data.rows : data.rows.filter(row=>typeof row.name==='string' && row.name.trim());
      for (const row of rows) {
        const li=document.createElement('li'), rank=document.createElement('span'), name=document.createElement('span'), score=document.createElement('span');
        rank.className='rank'; rank.textContent='#'+row.place;
        name.textContent=typeof row.name==='string' && row.name ? row.name :
          (typeof row.pseudonym==='string' && row.pseudonym.trim() ? row.pseudonym : 'Vault Keeper '+row.place);
        score.className='score';
        const value=row[selected];
        score.textContent=selected==='visitors'
          ? row.hosts.toLocaleString()+(row.hosts===1?' host':' hosts')+' · '+row.visits.toLocaleString()+' visits'
          : value.toLocaleString()+' '+selected;
        li.append(rank,name,score); list.append(li);
      }
      list.hidden=!rows.length;
      list.style.display=rows.length ? '' : 'none';
      if (visitors) {
        status.textContent=rows.length ? 'Rankings updated.' : 'No rankings yet. Activity will appear here when visits are recorded.';
      } else {
        const total=Number.isSafeInteger(data.total?.hosts) ? Math.min(25,data.total.hosts) : rows.length;
        status.textContent=total ? 'Showing '+rows.length.toLocaleString()+' of '+total.toLocaleString()+' ranked hosts with public names.' : 'No hosts have joined the rankings yet.';
      }
      const paginated=selected==='visitors' && (requestedPage>0 || data.total.names>25);
      pager.hidden=!paginated; pager.style.display=paginated?'flex':'none';
      prev.disabled=requestedPage===0; next.disabled=(requestedPage+1)*25>=data.total.names;
      pageLabel.textContent='Page '+(requestedPage+1);
    } catch {
      if (controller!==rankingController || controller.signal.aborted) return;
      status.textContent='Rankings are temporarily unavailable. Try refreshing.';
    }
  }
  metric.onchange=()=>{page=0;rankings();};
  byId('leaderRefresh').onclick=rankings;
  prev.onclick=()=>{if(page>0){page--;rankings();}};
  next.onclick=()=>{page++;rankings();};
  const nameField=byId('publicName'), privacyStatus=byId('privacyStatus');
  const privacyForm=byId('privacyForm');
  nameField.addEventListener('input',()=>{
    privacyController?.abort();
    privacyController=null;
    privacyStatus.textContent='';
  });
  async function visibility(action) {
    privacyController?.abort();
    const controller=privacyController=new AbortController();
    const name=nameField.value.trim();
    let entry;
    try { entry=tokens().find(item=>item.name===name); } catch {}
    if (!entry) {
      privacyStatus.textContent='This browser has no permission record for that exact name. Try the original browser or email m0dmacks@gmail.com for help. Hosts manage their name in MSBT.';
      return;
    }
    privacyStatus.textContent='Checking permission…';
    try {
      const data=await request('visibility',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({token:entry.token,action})},controller.signal);
      if (controller!==privacyController) return;
      const until=Number.isFinite(data.expiresAt) ? ' Until '+new Date(data.expiresAt).toLocaleString()+'.' : '';
      const messages={
        pending:'Waiting for a matching visit. Check again after joining.',
        visible:'This website can show your visitor name.',
        hidden:'This website permission is off. Host reports and visits remain.'
      };
      privacyStatus.textContent=(messages[data.state] || 'Permission status unavailable.')+until;
      if (action==='hide' || data.state==='visible') rankings();
    } catch {
      if (controller===privacyController && !controller.signal.aborted) privacyStatus.textContent='Could not confirm permission. Check status before trying again.';
    }
  }
  privacyForm.onsubmit=event=>{event.preventDefault();visibility('status');};
  byId('withdrawName').onclick=()=>visibility('hide');
  rankings();
})();
