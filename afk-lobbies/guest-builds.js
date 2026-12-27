/* Approved community builds and the host's advertised serial limits. */
(function(root,factory) {
  const api=factory(root.msbtSaveLoadouts);
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.msbtGuestBuilds=api;
})(globalThis,function(loadouts) {
  const hunters=['Amon','C4SH','Harlowe','Loveless','Rafa','Vex'];
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const hex=/^[a-f0-9]{64}$/;
  const origin='https://msbt-community-library.screename53.workers.dev';
  // Local metadata only describes a folder. It never grants access to one.
  const saves=new Map();
  for (const save of Array.isArray(loadouts) ? loadouts : []) {
    if (!save || !hex.test(save.digest) || !hunters.includes(save.hunter) ||
        typeof save.slug!=='string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(save.slug) ||
        typeof save.name!=='string' || !save.name.trim() || save.points!==69 ||
        !Array.isArray(save.authors) || !save.authors.every(a=>typeof a==='string' && a.trim()) ||
        !Number.isSafeInteger(save.count) || save.count<1 ||
        !Array.isArray(save.positions) || !save.positions.length || save.positions.length>9 ||
        !save.positions.every(i=>Number.isSafeInteger(i) && i>=0 && i<save.count)) continue;
    saves.set(save.digest,{...save,authors:save.authors.slice(),positions:save.positions.slice()});
  }
  function charLimit(row) {
    const n=row?.limits?.serial_chars;
    return Number.isSafeInteger(n) && n>0 ? Math.min(n,131068) : 1024;
  }
  function reference(row,legacy) {
    if (!row || row.status!=='approved' || !uuid.test(row.id) || !hex.test(row.digest) ||
        row.oversized_count || !Number.isSafeInteger(row.item_count) || row.item_count<1) return null;
    const old=legacy?.get(row.digest), save=saves.get(row.digest);
    const hunter=row.build?.hunter ?? old?.hunter ?? save?.hunter;
    if (!hunters.includes(hunter) || (old && old.hunter!==hunter) ||
        (save && (save.hunter!==hunter || save.count!==row.item_count))) return null;
    const build=save || row.build;
    const name=build?.name || row.title;
    if (typeof name!=='string' || !name.trim()) return null;
    const authors=Array.isArray(build?.authors) ? build.authors.join(', ') : row.creator;
    const label=authors && !name.startsWith(authors) ? name+' · '+authors : name;
    const ref={id:row.id,digest:row.digest,hunter,count:row.item_count,label,source:'community'};
    if (!save) return ref;
    return {...ref,slug:save.slug,scope:'full',fullCount:ref.count,label:'Level 70 · '+label};
  }
  function choices(row,legacy) {
    const full=reference(row,legacy);
    if (!full) return [];
    if (!full.scope) return [full];
    const {positions}=saves.get(full.digest);
    if (positions.length===full.count && positions.every((position,i)=>position===i)) return [full];
    return [full,{...full,scope:'equipped',count:positions.length}];
  }
  function compatible(row,hunter) {
    return row.offers?.some(o=>o.id==='loot') && !!row.limits?.serials &&
      hunters.includes(hunter);
  }
  async function get(path,fetcher=fetch) {
    const response=await fetcher(origin+path,{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
    if (!response.ok) throw Error('Community library unavailable.');
    const data=await response.json();
    if (!data.ok) throw Error('Community library unavailable.');
    return data;
  }
  async function list(legacy,fetcher=fetch) {
    const refs=[];
    let offset=0;
    do {
      const page=await get('/folders?limit=100&offset='+offset,fetcher);
      if (!Array.isArray(page.folders)) throw Error('Invalid community list.');
      for (const row of page.folders) refs.push(...choices(row,legacy));
      if (page.next!=null && (!Number.isSafeInteger(page.next) || page.next<=offset || page.next>100000))
        throw Error('Invalid community page.');
      offset=page.next;
    } while (offset!=null);
    return refs;
  }
  async function resolve(saved,legacy,fetcher=fetch,subtle=crypto.subtle) {
    const data=await get('/folders/'+saved.id,fetcher);
    const ref=choices(data,legacy).find(item=>item.scope===saved.scope);
    if (!ref || ref.id!==saved.id || ref.digest!==saved.digest || ref.hunter!==saved.hunter ||
        ref.slug!==saved.slug || ref.fullCount!==saved.fullCount || ref.count!==saved.count ||
        !Array.isArray(data.folder?.items) || data.folder.items.length!==data.item_count)
      throw Error('This community build changed. Reload the available builds.');
    const digest=Array.from(new Uint8Array(await subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data.folder)))),
      byte=>byte.toString(16).padStart(2,'0')).join('');
    if (digest!==saved.digest) throw Error('Community build integrity check failed.');
    if (ref.scope==='equipped')
      return saves.get(ref.digest).positions.map(i=>data.folder.items[i].serial);
    return data.folder.items.map(item=>item.serial);
  }
  return {hunters,charLimit,reference,compatible,list,resolve};
});
