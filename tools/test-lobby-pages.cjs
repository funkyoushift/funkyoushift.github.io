// Playwright smoke test for the shared directory module. All network calls are local fixtures.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const origin = 'https://www.funkyoushift.com';
const root = path.resolve(__dirname, '..');
const api = '/afk-lobbies/api/v1/lobbies';
const bl3 = '/afk-lobbies/games.html';
const ttw = '/afk-lobbies/wonderlands.html';

test('BL3 and Wonderlands use separate links, visits, catalogs and feeds', async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({viewport: {width: 360, height: 800}});
    page.setDefaultTimeout(5000);
    const activity = [], feeds = [], catalogs = [], errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const req = route.request();
      const u = new URL(req.url());
      if (u.origin === 'https://save-editor.be' && u.pathname.endsWith('/codes/api.php')) {
        catalogs.push(u.pathname);
        return route.fulfill({headers: {'Access-Control-Allow-Origin': '*'}, json: {legit: [], modded: []}});
      }
      if (u.origin !== origin) return route.abort();
      if (u.pathname.endsWith('/activity')) {
        if (req.method() === 'POST') activity.push(u.pathname);
        return route.fulfill({json: {ok: true, activity: {visits: 23, customizations: 5}}});
      }
      if (u.pathname === api) {
        const game = u.searchParams.get('game');
        if (u.searchParams.get('view') === 'rankings') {
          return route.fulfill({json: {ok: true, game, metric: 'joins', rankings: []}});
        }
        feeds.push(game);
        const serverTime = Date.now();
        return route.fulfill({json: {ok: true, game, serverTime, lobbies: [{
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', hostName: 'Test host', openSlots: 1, expiresAt: serverTime + 60000,
          lootType: 'none', offers: [{id: 'level', value: 40}], optional: ['level']
        }]}});
      }
      if (req.method() !== 'GET' || !u.pathname.startsWith('/afk-lobbies/')) return route.abort();
      return route.fulfill({path: path.join(root, u.pathname), ...(u.pathname.endsWith('.mjs')
        ? {contentType: 'text/javascript'} : {})});
    });

    for (const [target, game, canonical, catalog] of [
      [bl3, 'bl3', bl3, 'Borderlands3'],
      [ttw, 'ttw', ttw, 'TTW'],
      [bl3 + '?game=ttw&src=shared#list', 'ttw', ttw, 'TTW'],
      [bl3 + '?game=bl3', 'bl3', bl3, 'Borderlands3']
    ]) {
      await page.goto(origin + target);
      await page.getByText('Test host', {exact: true}).waitFor();
      await page.locator('#pageVisitors').getByText('23').waitFor();
      if (target.includes('src=shared')) assert.equal(page.url(), origin + ttw + '?src=shared#list');
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), origin + canonical);
      assert.equal(await page.locator('.game-switch [aria-current]').getAttribute('href'), './' + path.basename(canonical));
      assert.deepEqual(activity.splice(0), [api + '/' + game + '/activity']);
      assert.deepEqual(feeds.splice(0), [game]);
      const board = page.locator('#leaderboard');
      assert.equal(await board.isVisible(), true);
      await board.getByRole('heading', {name:game === 'ttw' ? 'Wonderlands AFK leaderboard' : 'Borderlands 3 AFK leaderboard'}).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.locator('#browse-gear').click();
      await page.getByRole('button', {name: 'Retry'}).waitFor();
      assert.deepEqual(catalogs.splice(0), ['/GZO/' + catalog + '/codes/api.php']);
      await page.getByRole('button', {name: 'Close', exact: true}).click();
      await page.getByRole('button', {name: 'Customize my visit', exact: true}).click();
      await page.locator('#visit-page').waitFor();
      assert.match(await page.locator('#visit-game').textContent(), game === 'ttw' ? /Wonderlands/ : /Borderlands 3/);
    }
    await page.goto(origin + bl3 + '?game=unsupported');
    await page.locator('#unsupported-game').waitFor();
    assert.deepEqual([...feeds, ...activity, ...errors], []);
  } finally {
    await browser.close();
  }
});

test('Wonderlands visits show Myth preset scope and save a lower Hero via Myth minimum', async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({viewport: {width: 360, height: 800}});
    page.setDefaultTimeout(5000);
    const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const offers = [
      {id:'myth', value:260}, {id:'myth_gzo_legit', value:true}, {id:'myth_gzo_modded', value:true},
      {id:'myth_gzo_crazy', value:true}, {id:'myth_hero', value:4_947_015}, {id:'hero_max',value:true}
    ];
    const submissions = [];
    await page.route('**/*', route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname.endsWith('/activity')) return route.fulfill({json:{ok:true,activity:{visits:1,customizations:0}}});
      if (url.pathname === api) {
        if (url.searchParams.get('view') === 'rankings') return route.fulfill({json:{ok:true,game:'ttw',rankings:[]}});
        const serverTime = Date.now();
        return route.fulfill({json:{ok:true,game:'ttw',serverTime,lobbies:[{
          id, hostName:'Myth host', openSlots:1, expiresAt:serverTime + 60_000, lootType:'none', ttwVisits:2,
          offers, optional:offers.map(offer => offer.id), adjustable:['myth','myth_hero']
        }]}});
      }
      if (url.pathname === `${api}/ttw/${id}/visits`) {
        submissions.push(req.postDataJSON());
        return route.fulfill({json:{ok:true,visitTargets:true,ttwVisits:2}});
      }
      if (req.method() !== 'GET' || !url.pathname.startsWith('/afk-lobbies/')) return route.abort();
      return route.fulfill({path:path.join(root,url.pathname), ...(url.pathname.endsWith('.mjs') ? {contentType:'text/javascript'} : {})});
    });

    await page.goto(origin + ttw);
    await page.getByRole('button', {name:'Customize my visit', exact:true}).click();
    const details = await page.locator('#visit-host-details').textContent();
    assert.match(details, /account-wide progression/);
    assert.match(details, /sync allocations automatically/);
    assert.match(details, /only if the host confirms a staged allocation/);
    assert.match(details, /six Hero bonus nodes/);
    assert.match(details, /may affect game stability/);
    const form = page.locator('#visit-form');
    await form.getByRole('checkbox', {name:'Myth floor per node (all 28)', exact:true}).waitFor();
    const baseHero = form.getByRole('checkbox', {name:/Max Hero stats/});
    const readiness = page.locator('#ttw-readiness');
    assert.match(await readiness.textContent(), /negative Hero Points.*Uncheck Max Hero stats.*Hero via Myth/);
    await baseHero.uncheck();
    assert.doesNotMatch(await readiness.textContent(), /negative Hero Points/);
    await baseHero.check();
    for (const points of ['2,400','5,910','21,100,089']) {
      const option = form.getByRole('checkbox', {name:new RegExp(`${points}-point preset`)});
      await option.uncheck();
      assert.equal(await option.isChecked(),false);
    }
    const hero = 'Hero via Myth · minimum per Hero node (six nodes)';
    await form.getByRole('checkbox', {name:`Max ${hero}`, exact:true}).uncheck();
    await form.getByRole('spinbutton', {name:`${hero} target`, exact:true}).fill('321');
    await form.getByRole('textbox', {name:'Your exact SHiFT display name'}).fill('Hero guest');
    await page.getByRole('button', {name:'Review visit'}).click();
    await page.getByRole('heading', {name:'Review your visit'}).waitFor();
    assert.match(await page.locator('#visit-summary').textContent(), /321 · At level 40/);
    assert.match(await page.locator('#ttw-review-readiness').textContent(), /Hero via Myth/);
    assert.match(await page.locator('#ttw-review-readiness').textContent(), /negative Hero Points/);
    await page.getByRole('button', {name:'Save preferences'}).click();
    await page.getByRole('heading', {name:'Preferences saved'}).waitFor();
    assert.equal(submissions.length,1);
    assert.deepEqual(submissions[0].skip, ['myth_gzo_crazy','myth_gzo_legit','myth_gzo_modded']);
    assert.deepEqual(submissions[0].targets, {myth_hero:321});
  } finally {
    await browser.close();
  }
});

test('Wonderlands guests can keep, replace, or skip a Myth preset and set a Skeleton Key minimum', async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({viewport: {width:320,height:800}, locale:'en-US'});
    page.setDefaultTimeout(5000);
    const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const gearCode = 'WL(BQAAAADAP4A78mFAgToEtPhIUnwYAQAACA==)';
    const errors = [], submissions = [];
    let defaultPreset = 'myth_gzo_modded';
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname.endsWith('/activity')) return route.fulfill({json:{ok:true,activity:{visits:1,customizations:0}}});
      if (url.pathname === api) {
        if (url.searchParams.get('view') === 'rankings') return route.fulfill({json:{ok:true,game:'ttw',rankings:[]}});
        const serverTime = Date.now();
        const offers = [
          {id:'loot',value:2}, {id:'myth_rank',value:3500}, {id:defaultPreset,value:true},
          {id:'myth_hero',value:4_947_015}, {id:'hero_stats',value:true}, {id:'skeleton_keys',value:500}
        ];
        return route.fulfill({json:{ok:true,game:'ttw',serverTime,lobbies:[{
          id, hostName:'Preset host', openSlots:1, expiresAt:serverTime + 60_000, lootType:'unverified',
          ttwVisits:2, ttwMythChoice:true, ttwGearLimit:2, offers, optional:offers.map(offer => offer.id),
          adjustable:['loot','myth_rank','myth_hero','skeleton_keys']
        }]}});
      }
      if (url.pathname === `${api}/ttw/${id}/visits`) {
        submissions.push(req.postDataJSON());
        return route.fulfill({json:{ok:true,visitTargets:true,visitGear:true,ttwVisits:2}});
      }
      if (req.method() !== 'GET' || !url.pathname.startsWith('/afk-lobbies/')) return route.abort();
      return route.fulfill({path:path.join(root,url.pathname), ...(url.pathname.endsWith('.mjs') ? {contentType:'text/javascript'} : {})});
    });

    const form = page.locator('#visit-form');
    const picker = form.getByRole('group', {name:'Ynot / GZO Myth preset'});
    const summary = page.locator('#visit-summary');
    const review = async () => {
      await page.getByRole('button', {name:'Review visit'}).click();
      await page.getByRole('heading', {name:'Review your visit'}).waitFor();
    };
    const save = async () => {
      await page.getByRole('button', {name:'Save preferences'}).click();
      await page.getByRole('heading', {name:'Preferences saved'}).waitFor();
    };
    const openVisit = async name => {
      await page.goto(origin + ttw);
      await page.getByRole('button', {name:'Customize my visit', exact:true}).click();
      await form.getByRole('textbox', {name:'Your exact SHiFT display name'}).fill(name);
    };
    const edit = () => page.getByRole('button', {name:'Edit selection'}).click();
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

    await openVisit('Preset guest');
    assert.equal(await picker.getByRole('radio').count(),4);
    for (const points of ['2,400', '5,910', '21,100,089']) {
      await picker.getByRole('radio',{name:new RegExp(`${points} points`)}).waitFor();
    }
    const modded = picker.getByRole('radio',{name:/^Modded Myth.*Host default/});
    assert.equal(await modded.isChecked(),true);
    assert.match(await picker.textContent(),/higher node ranks stay/);
    await form.getByRole('checkbox',{name:'Myth Rank target (XP only)',exact:true}).waitFor();
    await form.getByRole('checkbox',{name:/^Hero via Myth/}).waitFor();
    await form.getByRole('checkbox',{name:'Spend available Hero Points',exact:true}).waitFor();
    assert.equal(await fits(),true);
    await review();
    assert.match(await summary.textContent(),/Modded Myth · Host default · 5,910 points/);
    assert.equal(await page.getByRole('button',{name:'Save preferences'}).isVisible(),false);
    assert.equal(submissions.length,0);
    await edit();
    await modded.press('ArrowRight');
    const crazy = picker.getByRole('radio',{name:/^Crazy modded Myth/});
    assert.equal(await crazy.isChecked(),true);
    await review();
    assert.match(await summary.textContent(),/Crazy modded Myth · 21,100,089 points/);
    assert.match(await page.locator('#ttw-review-readiness').textContent(),/Crazy modded Myth/);
    assert.equal(await fits(),true);
    await save();
    assert.deepEqual(submissions[0].skip,[]);
    assert.deepEqual(submissions[0].targets,{myth_preset:'myth_gzo_crazy'});

    await page.setViewportSize({width:1280,height:800});
    defaultPreset = 'myth_gzo_crazy';
    await openVisit('Another preset guest');
    const skip = picker.getByRole('radio',{name:'Skip this preset'});
    await page.getByRole('button',{name:'Clear optional'}).click();
    assert.equal(await skip.isChecked(),true);
    await page.getByRole('button',{name:'Use host defaults'}).click();
    assert.equal(await crazy.isChecked(),true);
    assert.equal(await fits(),true);
    await picker.getByRole('radio',{name:/^Max legit Myth/}).check();
    await form.getByRole('checkbox',{name:'Max Skeleton Keys',exact:true}).uncheck();
    await form.getByRole('spinbutton',{name:'Skeleton Keys target',exact:true}).fill('42');
    await form.getByRole('button',{name:'Paste codes'}).click();
    await form.getByRole('textbox',{name:'Paste WL item codes'}).fill(gearCode);
    await form.getByRole('button',{name:'Add codes'}).click();
    await review();
    assert.match(await summary.textContent(),/Max legit Myth · 2,400 points/);
    assert.match(await summary.textContent(),/Skeleton Keys42/);
    await save();
    assert.deepEqual(submissions[1].skip,[]);
    assert.deepEqual(submissions[1].targets,{myth_preset:'myth_gzo_legit',skeleton_keys:42});
    assert.deepEqual(submissions[1].gear,[gearCode]);

    await openVisit('Skip preset guest');
    await skip.check();
    await form.getByRole('checkbox',{name:'Skeleton Keys',exact:true}).uncheck();
    await review();
    assert.match(await summary.textContent(),/Ynot \/ GZO Myth presetSkip/);
    await save();
    assert.deepEqual(submissions[2].skip,['myth_gzo_crazy','skeleton_keys']);
    assert.equal(Object.hasOwn(submissions[2],'targets'),false);
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
});
