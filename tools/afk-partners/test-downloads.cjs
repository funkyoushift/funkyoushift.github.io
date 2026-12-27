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
  const row={lobbyId:'b'.repeat(32),hostName:'Test',expiresAt:Date.now()+150000,
    offers:[{id:'level',value:70},{id:'loot',value:300}],limits:{level:70,loot:300,serials:300}};
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'};
    if(req.method()==='OPTIONS')return route.fulfill({headers,status:204});
    if(u.pathname==='/afk/lobbies')return route.fulfill({headers,json:{ok:true,lobbies:[row]}});
    if(u.pathname==='/afk/partners/requests' && req.method()==='POST'){
      posts.push(req.postDataJSON());
      return route.fulfill({headers,json:{ok:true,expiresAt:row.expiresAt}});
    }
    if(req.resourceType()==='image')return route.fulfill({contentType:'image/svg+xml',
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="500" height="800"/>'});
    if(req.url().startsWith(url) && req.method()==='GET'){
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
  await browse.click();
  const cards=page.locator('#catalogRows .lootRow'),first=cards.first(),size=page.locator('#catalogSize');
  await first.locator('img').first().waitFor();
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
  await browse.click();
  await first.locator('.itemPick').click();
  await page.locator('#catalogCancel').click();
  await level.fill('65');
  const guest='TestGuest';
  await page.locator(controller?'#guestName':'#guest').fill(guest);
  assert.equal(posts.length,0);
  await page.getByRole('button',{name:/send/i}).click();
  await page.locator('#result').filter({hasText:/join/i}).waitFor();
  const nameHash=createHash('sha256').update(row.lobbyId+'\n'+guest).digest('hex');
  assert.deepEqual(posts,[{lobbyId:row.lobbyId,nameHash,preferences:{level:65,loot:serials.length,serials}}]);
  row.limits={level:70};
  await open();
  assert.ok(await browse.isHidden() || await browse.isDisabled(),'host disallows serials');
  row.limits={serials:1,loot:10};
  await open();
  if(controller){
    await page.locator('#pref-loot').fill('0');
    assert.ok(await browse.isHidden(),'skip loot');
    await page.locator('#pref-loot').fill('');
  }
  await browse.click();
  await first.locator('.itemPick').click();
  await cards.nth(1).locator('.itemPick').click();
  assert.ok(await page.locator('#catalogAlert').isVisible(),'host cap');
  assert.equal(await cards.locator('.itemPick').getByText('Remove').count(),1);
  await page.locator('#catalogApply').click();
  await page.locator(controller?'#guestName':'#guest').fill(guest);
  await page.getByRole('button',{name:/send/i}).click();
  await page.locator('#result').filter({hasText:/join/i}).waitFor();
  assert.deepEqual(posts[1],{lobbyId:row.lobbyId,nameHash,preferences:{loot:1,serials:[serials[0]]}});
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(kind+' ZIP passed compact layout, pagination, selection, submission and host limits.');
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
