// Run the copyable no-SDK example with an isolated guest service.
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const {webcrypto, createHash} = require('node:crypto');

test('website example reads the public feeds and submits only allowed choices', async () => {
  const html = readFileSync(join(__dirname, '../../afk-lobbies/index.html'), 'utf8');
  const source = html.match(/<code id="webExample">([\s\S]*?)<\/code>/)[1]
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  const api = 'https://msbt-community-library.screename53.workers.dev/afk/';
  const row = {lobbyId:'a'.repeat(32), expiresAt:Date.now()+90000, limits:{level:40, loot:5, serials:2}};
  const item = {serial:'@UAbC0123'};
  const posts = [];
  const fetch = async (url, options) => {
    assert.equal(options.credentials, 'omit');
    if (url === api+'lobbies') return Response.json({ok:true,lobbies:[row,{...row,expiresAt:0}]});
    if (url === 'https://www.funkyoushift.com/afk-lobbies/catalog.json')
      return Response.json({version:1,items:[item]});
    assert.equal(url, api+'partners/requests');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['Content-Type'], 'application/json');
    posts.push(JSON.parse(options.body));
    return posts.length === 1 ? Response.json({ok:true,expiresAt:row.expiresAt})
      : Response.json({ok:false,message:'Wait a minute'}, {status:429});
  };
  const {listHosts,listItems,sendVisit} = runInNewContext(source+'\n({listHosts,listItems,sendVisit})',
    {fetch, TextEncoder, crypto:webcrypto});
  assert.deepEqual(await listHosts(), [row]);
  assert.deepEqual(await listItems(), [item]);
  await assert.rejects(sendVisit(row, 'Guest', {level:41}), /level/);
  await assert.rejects(sendVisit({...row,limits:{}}, 'Guest', {item}), /item/);
  await assert.rejects(sendVisit({...row,expiresAt:0}, 'Guest', {item}), /Refresh/);
  assert.equal(posts.length, 0);
  assert.equal(await sendVisit(row, ' Guest ', {level:0,item}), row.expiresAt);
  const nameHash = createHash('sha256').update(row.lobbyId+'\nGuest').digest('hex');
  assert.deepEqual(posts, [{lobbyId:row.lobbyId, nameHash, preferences:{level:0, serials:[item.serial], loot:1}}]);
  await assert.rejects(sendVisit(row, 'Guest', {level:40}), /Wait a minute/);
  assert.equal(posts.length, 2);
});
