const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root=path.resolve(__dirname,'..');
test('BL4 actual page translates intro and shows consistent skill selection',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try {
  const page=await browser.newPage(); const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='msbt-community-library.screename53.workers.dev') return route.fulfill({json:{ok:true,lobbies:[]}});
   if(u.origin!=='https://www.funkyoushift.com' || route.request().method()!=='GET') return route.abort();
   const file=path.join(root,u.pathname==='/afk-lobbies/'?'afk-lobbies/index.html':u.pathname);
   return route.fulfill({path:file}).catch(()=>route.abort());
  });
  await page.goto('https://www.funkyoushift.com/afk-lobbies/');
  await page.locator('#pageLanguage').selectOption('de');
  assert.match(await page.locator('.intro').textContent(),/deaktiviere vor dem Beitritt die Build-Skills/);
  await page.locator('#pageLanguage').selectOption('en');
  assert.match(await page.locator('.intro').textContent(),/turn off build skills/);
  await page.evaluate(()=>{
    current={lobbyId:'a'.repeat(32),hostName:'Fixture',offers:[{id:'loot',value:5}],limits:{build_skills:true,loot:5},builds:{Vex:{mode:'fixed'}}};
    fields.clear(); hunter.value=''; choice.replaceChildren(); byId('buildSkills').selectionKey=null; previewVisit();
  });
  assert.equal(await page.locator('#buildSkills').isChecked(),true);
  assert.match(await page.locator('#skillLabel').textContent(),/Apply build skills \(may respec\)/);
  assert.match(await page.locator('#visitPreview').textContent(),/Host build skills.*respec/);
  await page.locator('#buildSkills').evaluate(e=>{e.checked=false; e.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.match(await page.locator('#visitPreview').textContent(),/Gear only/);
  assert.equal(await page.evaluate(()=>preferences().build_skills),false);
  await page.evaluate(()=>{
    hunter.add(new Option('Vex','Vex')); hunter.value='Vex';
    const option=new Option('Verified fixture','save'); option.build={source:'community',hunter:'Vex',scope:'full',count:1};
    choice.replaceChildren(option); previewVisit();
  });
  assert.equal(await page.locator('#buildSkills').isChecked(),false);
  await page.locator('#pageLanguage').selectOption('de');
  assert.match(await page.locator('#skillLabel').textContent(),/Build-Skills anwenden/);
  assert.match(await page.locator('#visitPreview').textContent(),/Nur Ausrüstung/);
  await page.locator('#buildSkills').evaluate(e=>{e.checked=true; e.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.match(await page.locator('#visitPreview').textContent(),/Gespeicherte Skills angefordert/);
  assert.equal(await page.evaluate(()=>preferences(['@Uabc']).build_skills),true);
  assert.deepEqual(errors,[]);
 } finally { await browser.close(); }
});
