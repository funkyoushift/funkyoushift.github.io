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
      {id:'myth_gzo_crazy', value:true}, {id:'myth_hero', value:4_947_015}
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
    await page.getByRole('button', {name:'Save preferences'}).click();
    await page.getByRole('heading', {name:'Preferences saved'}).waitFor();
    assert.equal(submissions.length,1);
    assert.deepEqual(submissions[0].skip, ['myth_gzo_crazy','myth_gzo_legit','myth_gzo_modded']);
    assert.deepEqual(submissions[0].targets, {myth_hero:321});
  } finally {
    await browser.close();
  }
});
