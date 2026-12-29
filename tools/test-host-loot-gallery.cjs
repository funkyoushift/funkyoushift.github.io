// Run with Playwright installed. PLAYWRIGHT_PATH and CHROME_PATH may point at local installs.
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const http=require('node:http'), fs=require('node:fs/promises'), path=require('node:path');
const assert=require('node:assert/strict'), {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{
  try {
    const pathname=new URL(req.url,'http://localhost').pathname;
    const file=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
    if (!file.startsWith(root+path.sep)) throw Error();
    const content=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
    res.end(content);
  } catch {res.writeHead(404);res.end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try {
    const page=await browser.newPage({viewport:{width:390,height:780}});
    const previewId='a'.repeat(32), folderId='11111111-1111-4111-8111-111111111111';
    const folder={version:1,title:'Verified build',creator:'Creator',description:'',folders:[],items:[{serial:'@Uabc'}]};
    const digest=createHash('sha256').update(JSON.stringify(folder)).digest('hex');
    const build={hunter:'Vex',mode:'fixed',id:folderId,digest};
    let previewCalls=0,folderCalls=0,catalogCalls=0,calcCalls=0;
    const cardCalls=[], cardRequests=[];
    const generated=(serial,contentHash='c'.repeat(64))=>({serialHash:createHash('sha256').update(serial).digest('hex'),contentHash});
    const listing={hostName:'Host',offers:[{id:'loot'}],lootType:'mixed',lootSource:'host',
      expiresAt:Date.now()+150000,lootPreview:{previewId,mode:'random',counts:{guaranteed:1,pool:26}},
      lobbyId:'b'.repeat(32),limits:{loot:10,serials:10,vault_levels:9999},
      links:['https://discord.gg/example','https://twitch.tv/example','javascript:alert(1)','https://user:pass@example.com/']};
    const headers={'Access-Control-Allow-Origin':'*'};
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if (url.hostname==='127.0.0.1') return route.continue();
      const json=body=>route.fulfill({json:body,headers});
      if (url.pathname==='/afk/lobbies') return json({ok:true,lobbies:[listing,
        {hostName:'Private preview absent',offers:[],expiresAt:listing.expiresAt}]});
      if (url.pathname==='/afk/global') return json({ok:true,total:{hosts:4},rows:[
        {place:3,name:'Public host A',joins:100},{place:4,name:'Public host B',joins:50}]});
      if (url.pathname==='/afk/loot-preview') {
        previewCalls++;
        const n=Number(url.searchParams.get('page'));
        const items=n===0 ? [{section:'guaranteed',serial:'@Uabc',count:1,generatedCard:generated('@Uabc')},
          ...Array.from({length:24},(_,i)=>({section:'pool',serial:'@U'+i,count:1}))] :
          [{section:'pool',serial:'@Ugenerated',count:1,generatedCard:generated('@Ugenerated')},
            {section:'pool',serial:'@Ufailed',count:1,generatedCard:generated('@Ufailed','f'.repeat(64))},
            {section:'pool',serial:'@Ucustom',count:1}, {section:'pool',serial:'@Uautomatic',count:1}];
        return json({ok:true,version:1,previewId,mode:'random',counts:listing.lootPreview.counts,
          page:n,pages:2,items,builds:[build],automaticCards:n===1});
      }
      if (url.pathname==='/folders/'+folderId) {
        folderCalls++;return json({ok:true,id:folderId,digest,status:'approved',folder});
      }
      if (url.pathname==='/afk/loot-card-requests') {
        if (route.request().method()==='OPTIONS') return route.fulfill({status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type'}});
        const data=route.request().postDataJSON();cardRequests.push(data);
        assert.equal(data.previewId,previewId);
        assert.deepEqual(data.serials,['@Uautomatic']);
        return json({ok:true,cards:[{serial:'@Uautomatic',generatedCard:generated('@Uautomatic')}]});
      }
      if (url.pathname==='/afk/loot-card') {
        cardCalls.push(url);
        if (url.searchParams.get('v')==='f'.repeat(64)) return route.abort();
        return route.fulfill({contentType:'image/png',body:Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX2kAAAAASUVORK5CYII=','base64')});
      }
      return route.abort();
    });
    await page.route('**/afk-lobbies/catalog.json*',route=>{
      catalogCalls++;
      return route.fulfill({json:{version:1,items:[{name:'Exact GZO',serial:'@Uabc',listing:'Modded',
        sources:[{name:'GZO',url:'https://save-editor.be/GZO/Borderlands4/Codes.html'}],
        gzoCard:{hash:'a'.repeat(64),gameHash:'b'.repeat(64),full:'c'.repeat(64),pages:2},
        card:{source:'GZO',url:'https://save-editor.be/GZO/Borderlands4/codes/Modded/Creator/original.png'},
        tackleboxCard:{source:'Tacklebox',url:'https://godroll.the-tacklebox.fish/api/images/11111111-1111-4111-8111-111111111111'}},
        {name:'Legit GZO',serial:'@U0',listing:'Legit',
          sources:[{name:'GZO',url:'https://save-editor.be/GZO/Borderlands4/Codes.html'}],
          card:{source:'GZO',url:'https://save-editor.be/GZO/Borderlands4/codes/Legit/Creator/original.png'},
          gzoCard:{hash:'d'.repeat(64),gameHash:'e'.repeat(64)}}]}});
    });
    await page.route('**/afk-lobbies/calculated-cards.json*',route=>{
      calcCalls++;return route.fulfill({json:{version:1,cards:{'@Ucustom':{title:'Calculated custom',sections:[{label:'Level',lines:['Lvl 70']}]}}}});
    });
    await page.route('https://save-editor.be/**',route=>route.fulfill({contentType:'image/png',
      body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX2kAAAAASUVORK5CYII=','base64')}));
    await page.goto('http://127.0.0.1:'+server.address().port+'/afk-lobbies/');
    await page.getByRole('button',{name:'View offered loot'}).waitFor();
    await page.getByText('Showing 2 of 4 ranked hosts with public names.').waitFor();
    assert.equal(await page.locator('#rankList li').count(),2);
    assert.match(await page.locator('#rankList').innerText(),/#3/);
    assert.equal(await page.getByText('Manage visitor name',{exact:true}).count(),1);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    assert.equal(previewCalls,0);assert.equal(catalogCalls,0);
    assert.equal(await page.getByRole('link',{name:'Discord invite ↗'}).count(),1);
    assert.equal(await page.getByRole('link',{name:'Twitch ↗'}).count(),1);
    assert.equal(await page.locator('a[href^="javascript:"],a[href*="user:pass"]').count(),0);
    assert.equal(await page.getByRole('button',{name:'View offered loot'}).count(),1);
    await page.getByRole('button',{name:'View offered loot'}).click();
    await page.getByRole('heading',{name:'Exact GZO'}).waitFor();
    assert.equal(previewCalls,1);assert.equal(catalogCalls,1);
    assert.equal(cardCalls.length,0);
    assert.equal(await page.getByText('Guaranteed · 1 ×').count(),1);
    assert.match(await page.locator('.hostLootRow').first().locator('img').getAttribute('src'),/codes\/Modded\/Creator\/original\.png/);
    const legit=page.locator('.hostLootRow').filter({hasText:'Legit GZO'});
    await legit.scrollIntoViewIfNeeded();
    assert.match(await legit.locator('img').getAttribute('src'),/\/game\//);
    await page.getByRole('button',{name:'Full Details'}).click();
    assert.equal(await page.locator('.hostLootRow').first().locator('img').count(),2);
    await page.getByRole('button',{name:'Tacklebox'}).click();
    assert.equal(await page.locator('.hostLootRow').first().locator('img').count(),1);
    assert.equal(await page.locator('.hostLootRow').first().getByRole('link',{name:'GZO ↗'}).count(),1);
    await page.getByRole('button',{name:'Next'}).click();
    await page.getByText('Random pool · 1 ×').waitFor();
    await page.getByRole('button',{name:'Next'}).click();
    const generatedRow=page.locator('.hostLootRow').filter({hasText:'@Ugenerated'});
    await generatedRow.scrollIntoViewIfNeeded();
    await generatedRow.getByText('Host · Calculated card. Unverified in game.').waitFor();
    await generatedRow.locator('img').waitFor();
    await generatedRow.locator('img').evaluate(img=>img.decode());
    assert(cardCalls.some(url=>url.searchParams.get('lobby')===previewId &&
      url.searchParams.get('serial')===generated('@Ugenerated').serialHash));
    const failedRow=page.locator('.hostLootRow').filter({hasText:'@Ufailed'});
    await failedRow.scrollIntoViewIfNeeded();
    await failedRow.getByText('Card unavailable for this exact serial.').waitFor();
    await failedRow.getByText('Exact serial',{exact:true}).click();
    await failedRow.getByText('@Ufailed').waitFor();
    await page.locator('.hostLootRow').filter({hasText:'@Ucustom'}).scrollIntoViewIfNeeded();
    await page.getByRole('heading',{name:'Calculated custom'}).waitFor();
    const autoRow=page.locator('.hostLootRow').filter({hasText:'@Uautomatic'});
    await autoRow.scrollIntoViewIfNeeded();
    await autoRow.getByText('Host · Calculated card. Unverified in game.').waitFor();
    await autoRow.locator('img').evaluate(img=>img.decode());
    assert.equal(cardRequests.length,1);
    await page.getByRole('button',{name:'Vex · Fixed build'}).click();
    await page.getByText('Verified build · 1 items').waitFor();
    assert.equal(folderCalls,1);
    // Check the initial three cards before Back recreates the lazy images.
    assert.equal(cardCalls.length,3);
    assert.deepEqual(new Set(cardCalls.map(url=>url.searchParams.get('serial'))),
      new Set(['@Ugenerated','@Ufailed','@Uautomatic'].map(s=>generated(s).serialHash)));
    const offeredCards=new Set(cardCalls.map(url=>url.href));
    await page.getByRole('button',{name:'Back to offered loot'}).click();
    await page.getByRole('heading',{name:'Custom item'}).first().waitFor();
    await generatedRow.locator('img').evaluate(img=>img.decode());
    assert(cardCalls.every(url=>offeredCards.has(url.href)));
    assert.equal(cardRequests.length,1);
    await page.getByRole('button',{name:'Close'}).click();
    assert.equal(await page.locator('#hostLootGallery').evaluate(el=>el.open),false);
    await page.getByRole('button',{name:'Choose build & settings'}).click();
    await page.getByLabel('Active Vault Card level').waitFor();
    await page.getByRole('button',{name:'Browse loot catalog'}).click();
    await page.getByRole('button',{name:'Filters',exact:true}).click();
    await page.locator('#catalogListing').selectOption('Modded');
    await page.getByRole('button',{name:'Filters',exact:true}).click();
    const mod=page.locator('#catalogRows .lootRow').filter({hasText:'Exact GZO'});
    await mod.scrollIntoViewIfNeeded();
    assert.match(await mod.locator('img').getAttribute('src'),/codes\/Modded\/Creator\/original\.png/);
    await mod.getByRole('button',{name:'In-Game'}).click();
    assert.match(await mod.locator('img').getAttribute('src'),/\/game\//);
    await page.locator('#catalogViews').getByRole('button',{name:'Automatic'}).click();
    await mod.locator('img').waitFor();
    assert.match(await mod.locator('img').getAttribute('src'),/codes\/Modded\/Creator\/original\.png/);
    await page.locator('#catalogCancel').click();
    await page.locator('#dismiss').click();
    assert(calcCalls<=1);
    console.log('Headless host gallery, safe links, pagination and verified build passed.');
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
