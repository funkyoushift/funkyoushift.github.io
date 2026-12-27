// Run with Playwright installed or set PLAYWRIGHT_PATH and CHROME_PATH.
// All requests are fulfilled locally. No host or guest state changes.
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../afk-lobbies');
const url='https://www.funkyoushift.com/afk-lobbies/';
const items=Array.from({length:253},(_,i)=>({
  name:'Example item '+i,serial:'@Uexample'+i,type:'Shield',level:70,listing:'Legit',votes:300-i,
  sources:[{name:'GZO',url:'https://save-editor.be/GZO/'}],
  gzoCard:{hash:i.toString(16).padStart(64,'0'),gameHash:'b'.repeat(64),full:'c'.repeat(64),pages:2},
}));

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:945}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.route('**/*',route=>{
      const request=route.request(),u=new URL(request.url());
      if(u.pathname==='/afk/lobbies')return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},
        json:{ok:true,lobbies:[{lobbyId:'b'.repeat(32),hostName:'Test',expiresAt:Date.now()+150000,
          offers:[{id:'loot',value:300}],limits:{loot:300,serials:300}}]}});
      if(u.pathname==='/afk-lobbies/catalog.json')return route.fulfill({json:{version:1,items}});
      if(request.url().startsWith(url)&&request.method()==='GET'){
        return route.fulfill({path:path.join(root,u.pathname.slice('/afk-lobbies/'.length)||'index.html')});
      }
      if(request.resourceType()==='image')return route.fulfill({path:path.join(root,'fu-face.png')});
      return route.abort();
    });
    await page.goto(url);
    await page.locator('article button.choose').last().click();
    await page.locator('#browseLoot').click();
    const cards=page.locator('#catalogRows .lootRow'),first=cards.first();
    const size=page.locator('#catalogSize'),next=page.locator('#catalogNext');
    await first.locator('img').waitFor();
    assert.equal(await cards.count(),100);
    assert.equal(await page.locator('#catalogPage').textContent(),'1 / 3');
    assert.ok(await cards.locator('img').count()<100,'off-screen images should load on demand');
    for(const [width,cols] of [[1440,6],[768,3],[390,2],[320,2]]){
      await page.setViewportSize({width,height:844});
      const layout=await page.locator('#catalogRows').evaluate(rows=>({
        columns:[...rows.children].filter(el=>el.offsetTop===rows.firstChild.offsetTop).length,
        overflow:[rows,rows.closest('dialog')].some(el=>el.scrollWidth>el.clientWidth),
      }));
      assert.deepEqual(layout,{columns:cols,overflow:false},String(width));
    }
    await first.getByRole('button',{name:'Full Details'}).click();
    await first.locator('img').waitFor();
    assert.equal(await first.locator('img').count(),1);
    await first.locator('.cardSurface').click();
    await page.locator('#catalogCard img').last().waitFor();
    assert.equal(await page.locator('#catalogCard img').count(),2);
    await page.locator('#cardPick').click();
    await next.click();
    await first.locator('.itemPick').click();
    for(const [n,start] of [[25,100],[50,100],[200,0]]){
      await size.selectOption(String(n));
      assert.equal(await cards.count(),n);
      assert.equal(await first.locator('.itemTitle').textContent(),items[start].name);
      assert.equal(await first.locator('.itemPick').textContent(),'Remove');
    }
    await next.click();
    assert.equal(await cards.count(),53);
    assert.equal(await next.isDisabled(),true);
    await cards.last().locator('.itemPick').click();
    await page.locator('#catalogSearch').fill('nonexistent');
    assert.equal(await cards.count(),0);
    await page.locator('#catalogMode').click();
    assert.equal(await cards.count(),3);
    await first.locator('summary').click();
    assert.equal(await first.locator('code').innerText(),items[0].serial);
    await first.locator('.itemPick').click();
    await page.locator('#catalogApply').click();
    assert.equal(await page.locator('#pref-serials').inputValue(),[items[100].serial,items[252].serial].join('\n'));
    assert.deepEqual(errors,[]);
    console.log('Catalog page sizes, layout, lazy previews, full details and selection passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
