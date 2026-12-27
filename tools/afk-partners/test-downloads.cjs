// Use PLAYWRIGHT_PATH and CHROME_PATH for external installs. AFK_ZIP_DIR may
// point to downloaded copies. Only extracted files and stub responses are used.
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const downloads=process.env.AFK_ZIP_DIR || path.resolve(__dirname,'../../afk-lobbies/downloads');
const url='http://127.0.0.1:8000/partner/';

async function check(browser,dir,kind){
  const controller=kind==='controller';
  const root=path.join(dir,kind,'public');
  execFileSync('python',['-m','zipfile','-e',path.join(downloads,'afk-player-'+kind+'.zip'),path.dirname(root)]);
  const page=await browser.newPage({viewport:{width:1440,height:945},serviceWorkers:'block'});
  page.setDefaultTimeout(8000);
  const errors=[],posts=[];
  const guest='TestGuest';
  const catalog=JSON.parse(fs.readFileSync(path.join(root,'catalog.json'),'utf8'));
  const items=catalog.items.filter(item=>item.listing==='Legit' && item.gzoCard?.gameHash).slice(0,300);
  let revision='A',reads=0,localReads=0;
  const row={lobbyId:'b'.repeat(32),hostName:'Test',expiresAt:Date.now()+600000,
    offers:[{id:'level',value:70},{id:'loot',value:300}],limits:{level:70,loot:300,serials:300}};
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'};
    if([req.url(),req.postData(),JSON.stringify(req.headers())].some(v=>v?.includes(guest)))
      errors.push('Raw guest name transmitted');
    if(req.method()==='OPTIONS')return route.fulfill({headers,status:204});
    if(u.origin==='https://www.funkyoushift.com' && req.method()==='GET'){
      if(u.pathname==='/afk-lobbies/catalog.json'){
        reads++;
        if(revision==='offline')return route.fulfill({headers,status:503});
        if(revision==='invalid')return route.fulfill({headers,json:{version:1,items:[{}]}});
        return route.fulfill({headers,json:{version:1,items:items.map(item=>({...item,name:revision+' · '+item.name}))}});
      }
      if(u.pathname==='/afk-lobbies/calculated-cards.json')
        return route.fulfill({headers,path:path.join(root,'calculated-cards.json')});
    }
    if(u.pathname==='/afk/lobbies')return route.fulfill({headers,json:{ok:true,lobbies:[row]}});
    if(u.pathname==='/afk/partners/requests' && req.method()==='POST'){
      posts.push(req.postDataJSON());
      return route.fulfill({headers,json:{ok:true,expiresAt:row.expiresAt}});
    }
    if(req.resourceType()==='image')return route.fulfill({contentType:'image/svg+xml',
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="500" height="800"/>'});
    if(req.url().startsWith(url) && req.method()==='GET'){
      if(u.pathname==='/partner/catalog.json')localReads++;
      const file=path.join(root,u.pathname.slice('/partner/'.length)||'index.html');
      if(fs.existsSync(file))return route.fulfill({path:file});
    }
    errors.push('Unexpected request '+req.url());
    return route.abort();
  });
  const level=page.locator(controller?'#pref-level':'#level');
  async function open(){
    await page.goto(url);
    if(controller)await page.locator('.open').click();
    await (row.limits.level ? level : page.locator('#browseLoot')).waitFor();
  }
  await open();
  const browse=page.locator('#browseLoot');
  await page.locator(controller?'#guestName':'#guest').fill(guest);
  assert.equal(reads,0,'defer the catalog until the picker opens');
  await browse.click();
  const cards=page.locator('#catalogRows .lootRow'),first=cards.first(),size=page.locator('#catalogSize');
  await first.locator('img').first().waitFor();
  const title=first.locator('.itemTitle');
  assert.match(await title.textContent(),/^A · /,'live catalog wins over bundled copy');
  assert.ok(await page.locator('#catalogSaved').isHidden());
  assert.equal(await size.inputValue(),'100');
  assert.equal(await cards.count(),100);
  for(const [width,columns] of [[1440,6],[768,3],[320,2],[390,2]]){
    await page.setViewportSize({width,height:844});
    const shape=await page.locator('#catalogRows').evaluate(rows=>({
      columns:[...rows.children].filter(el=>el.offsetTop===rows.firstChild.offsetTop).length,
      compact:rows.firstChild.offsetHeight<350,
      overflow:[rows,rows.closest('dialog')].some(el=>el.scrollWidth>el.clientWidth)
    }));
    assert.deepEqual(shape,{columns,compact:true,overflow:false},kind+' at '+width);
  }
  const serials=[];
  for(let i=0;i<2;i++){
    if(i)await page.locator('#catalogNext').click();
    serials.push(await first.locator('code').textContent());
    if(i)await first.locator('.itemPick').click();
    else {
      await first.locator('.cardSurface').click();
      await page.locator('#cardBody img').first().waitFor();
      await page.locator('#cardPick').click();
    }
  }
  assert.notEqual(serials[0],serials[1]);
  for(const count of [25,50,200,100]){
    await size.selectOption(String(count));
    assert.equal(await cards.count(),count);
    assert.equal(await first.locator('.itemPick').textContent(),'Remove');
  }
  await page.locator('#catalogApply').click();
  revision='B';
  await browse.click();
  assert.match(await title.textContent(),/^A · /,'reuse fresh data');
  assert.equal(reads,1);
  await page.locator('#catalogCancel').click();
  // Advance the catalog freshness clock without running background refresh timers.
  await page.evaluate(()=>{const now=Date.now; Date.now=()=>now()+301000;});
  await browse.click();
  assert.match(await title.textContent(),/^B · /,'refresh on next open in the same tab');
  assert.deepEqual([reads,localReads],[2,0]);
  await first.locator('.itemPick').click();
  await page.locator('#catalogCancel').click();
  await level.fill('65');
  assert.equal(posts.length,0);
  await page.getByRole('button',{name:/send/i}).click();
  await page.locator('#result').filter({hasText:/join/i}).waitFor();
  const nameHash=createHash('sha256').update(row.lobbyId+'\n'+guest).digest('hex');
  assert.deepEqual(posts,[{lobbyId:row.lobbyId,nameHash,preferences:{level:65,loot:serials.length,serials}}]);
  row.limits={level:70};
  await open();
  assert.ok(await browse.isHidden() || await browse.isDisabled(),'host disallows serials');
  row.limits={serials:1,loot:10};
  revision='offline';
  await open();
  await browse.click();
  const fallback=await first.locator('code').textContent();
  assert.ok(catalog.items.some(item=>item.serial===fallback));
  assert.deepEqual([reads,localReads],[3,1],'bundled copy after HTTP failure');
  assert.ok(await page.locator('#catalogSaved').isVisible());
  revision='invalid';
  await open();
  if(controller){
    await page.locator('#pref-loot').fill('0');
    assert.ok(await browse.isHidden(),'skip loot');
    await page.locator('#pref-loot').fill('');
  }
  await browse.click();
  assert.equal(await first.locator('code').textContent(),fallback);
  assert.deepEqual([reads,localReads],[4,2],'bundled copy after invalid JSON data');
  await first.locator('.itemPick').click();
  await cards.nth(1).locator('.itemPick').click();
  assert.ok(await page.locator('#catalogAlert').isVisible(),'host cap');
  assert.equal(await cards.locator('.itemPick').getByText('Remove').count(),1);
  await page.locator('#catalogApply').click();
  await page.locator(controller?'#guestName':'#guest').fill(guest);
  await page.getByRole('button',{name:/send/i}).click();
  await page.locator('#result').filter({hasText:/join/i}).waitFor();
  assert.deepEqual(posts[1],{lobbyId:row.lobbyId,nameHash,preferences:{loot:1,serials:[fallback]}});
  revision='C';
  await open();
  await browse.click();
  assert.match(await title.textContent(),/^C · /);
  await page.locator('#catalogCancel').click();
  revision='offline';
  await page.evaluate(()=>{const now=Date.now; Date.now=()=>now()+301000;});
  await browse.click();
  assert.match(await title.textContent(),/^C · /,'keep the last good live data during an outage');
  assert.ok(await page.locator('#catalogSaved').isVisible());
  await page.locator('#catalogCancel').click();
  revision='D';
  await page.evaluate(()=>{const now=Date.now; Date.now=()=>now()+61000;});
  await browse.click();
  assert.match(await title.textContent(),/^D · /,'retry on reopen after one minute');
  assert.ok(await page.locator('#catalogSaved').isHidden());
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(kind+' ZIP passed live refresh, fallback, compact layout, pagination, selection, submission and host limits.');
}

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'afk-downloads-'));
  try{
    for(const kind of ['controller','sdk'])await check(browser,dir,kind);
  }finally{
    await browser.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
