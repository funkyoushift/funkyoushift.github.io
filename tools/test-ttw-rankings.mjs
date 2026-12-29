import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

class Element {
  children = [];
  classList = { toggle() {} };
  hidden = false;
  listeners = new Map();

  addEventListener(event, listener) {
    this.listeners.set(event, listener);
  }

  removeAttribute() {}

  append(...children) {
    this.children.push(...children);
  }

  replaceChildren(...children) {
    this.children = children;
  }
}

async function openDirectory(t, page, suffix = '') {
  const html = await readFile(new URL(`../afk-lobbies/${page}`, import.meta.url), 'utf8');
  const game = html.match(/<body[^>]*data-game="([^"]+)"/)[1];
  const elements = new Map(Array.from(html.matchAll(/ id="([^"]+)"/g), ([, id]) => [id, new Element()]));
  const byId = id => elements.get(id);
  const tbody = new Element();
  byId('game-rankings-table').querySelector = selector => selector === 'tbody' ? tbody : null;
  byId('game-rankings-table').hidden = true;
  byId('game-rankings-metric').value = 'joins';
  byId('filter').value = 'all';

  const location = new URL(`https://test.invalid/afk-lobbies/${page}${suffix}`);
  const redirects = [];
  location.replace = address => redirects.push(address);
  const requests = [];
  let rankings = [{ hostName: 'Example SHiFT host', joins: 5, items: 9, runs: 2 }];
  let rankingsAvailable = true;
  const fakeFetch = async (address, { method = 'GET' }) => {
    const url = new URL(address, location);
    requests.push({ url, method });
    const metric = url.searchParams.get('metric');
    if (url.searchParams.get('view') === 'rankings') {
      return {
        ok: rankingsAvailable,
        json: async () => ({ ok: rankingsAvailable, game, metric, rankings, total: rankings.length }),
      };
    }
    if (url.pathname.endsWith('/activity')) {
      return { ok: true, json: async () => ({ ok: true, activity: { visits: 12, customizations: 3 } }) };
    }
    return { ok: true, json: async () => ({ ok: true, game, lobbies: [], serverTime: Date.now() }) };
  };

  const globals = {
    location,
    document: {
      body: { dataset: { game } },
      getElementById: byId,
      createElement: () => new Element(),
      addEventListener() {},
    },
    history: {},
    window: { addEventListener() {} },
    fetch: fakeFetch,
  };
  const previous = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  t.after(() => {
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  t.mock.method(globalThis, 'setTimeout', () => {});
  await import(`../afk-lobbies/live/directory.mjs?offline-test=${encodeURIComponent(page + suffix)}`);
  await new Promise(setImmediate);
  return {
    html, game, byId, tbody, requests, redirects,
    emptyRankings() { rankings = []; },
    disableRankings() { rankingsAvailable = false; },
  };
}

for (const [page, title] of [['wonderlands.html', 'Wonderlands'], ['games.html', 'Borderlands 3']]) {
  test(`${title} exposes its own rankings without changing the website visit count`, async t => {
    const { html, game, byId, tbody, requests, emptyRankings, disableRankings } = await openDirectory(t, page);
    const metric = byId('game-rankings-metric');
    const refresh = byId('game-rankings-refresh');
    const table = byId('game-rankings-table');
    const status = byId('game-rankings-status');
    assert.ok(html.includes(`href="#leaderboard" id="game-rankings-link" aria-label="${title} AFK leaderboard"`));
    assert.ok(html.includes(`id="game-rankings-heading">${title} AFK leaderboard</h2>`));
    assert.match(html, /<option value="joins">Guest visits<\/option>\s*<option value="items">Verified items<\/option>\s*<option value="runs">Tracked runs<\/option>/);
    assert.equal(table.hidden, false);
    assert.deepEqual(tbody.children[0].children.map(cell => String(cell.textContent)), ['1', 'Example SHiFT host', '5', '9', '2']);
    assert.match(status.textContent, new RegExp(title));

    metric.value = 'items';
    await metric.listeners.get('change')();
    metric.value = 'runs';
    await metric.listeners.get('change')();
    await refresh.listeners.get('click')();
    assert.deepEqual(
      requests.filter(({ url }) => url.searchParams.get('view') === 'rankings').map(({ url, method }) => [
        method, url.searchParams.get('game'), url.searchParams.get('metric'),
      ]),
      [['GET', game, 'joins'], ['GET', game, 'items'], ['GET', game, 'runs'], ['GET', game, 'runs']],
    );
    assert.deepEqual(requests.filter(({ method }) => method === 'POST').map(({ url }) => url.pathname), [
      `/afk-lobbies/api/v1/lobbies/${game}/activity`,
    ]);

    emptyRankings();
    await refresh.listeners.get('click')();
    assert.equal(table.hidden, true);
    assert.match(status.textContent, game === 'ttw' ? /No ranked visits yet/ : /No hosts have opted in/);
    disableRankings();
    await refresh.listeners.get('click')();
    assert.equal(table.hidden, true);
    assert.match(status.textContent, /Rankings are unavailable/);
    assert.equal(refresh.disabled, false);
  });
}

test('old Wonderlands links keep the leaderboard anchor and avoid a BL3 page visit', async t => {
  const { requests, redirects } = await openDirectory(t, 'games.html', '?game=ttw#leaderboard');
  assert.deepEqual(redirects, ['https://test.invalid/afk-lobbies/wonderlands.html#leaderboard']);
  assert.deepEqual(requests, []);
});
