import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createAfkClient} from './afk-player.js';

const lobbyId = '0123456789abcdef'.repeat(2);
const preview = 'c'.repeat(32);
const build = {hunter:'Vex', buildId:'11111111-1111-4111-8111-111111111111'};
const base = 'https://msbt-community-library.screename53.workers.dev/afk/';
const user = {lobbyId, shiftName:'   ExAmple_\u00e9\ud83c\udfae   '};
const expectedHash = createHash('sha256').update(lobbyId + '\nExAmple_é🎮').digest('hex');

test('community builds use public approved gear and reject altered, mismatched or withdrawn folders', async () => {
  const folder = {items:[{serial:'@UAbC'}, {serial:'@UaBc'}, {serial:'@UAbC'}]};
  const digest = createHash('sha256').update(JSON.stringify(folder)).digest('hex');
  const row = {id:build.buildId, status:'approved', digest, item_count:3, oversized_count:0,
    build:{name:'Example', hunter:'Vex', authors:['Guest']}};
  const {api,calls} = fixture({ok:true,folders:[row,{...row,status:'withdrawn'},{...row,oversized_count:1}]});
  const choices = await api.communityBuilds('Vex');
  assert.equal(choices.length,1);
  assert.match(calls[0].url,/\/api\/v1\/folders\?hunter=Vex&limit=100&offset=0$/);
  const resolve = patch => fixture({ok:true,...row,folder,...patch}).api.communityCodes(choices[0]);
  assert.deepEqual(await resolve({}),folder.items.map(item=>item.serial));
  for (const patch of [{status:'withdrawn'}, {item_count:2}, {folder:{items:folder.items.slice().fill({serial:'@Ux'})}}])
    await assert.rejects(resolve(patch));
});

function fixture(data = {ok:true}, status = 200) {
  const calls = [];
  const api = createAfkClient({fetchImpl:async (url, options) => {
    calls.push({url, ...options});
    return data instanceof Response ? data : Response.json(data, {status});
  }});
  return {api, calls};
}

test('public reads address the correct IDs, preserve JSON and omit credentials', async () => {
  const result = {ok:true, lobbies:[{lobbyId}], extra:true};
  const {api, calls} = fixture(result);
  assert.deepEqual(await api.lobbies(), result);
  await api.builds(lobbyId);
  await api.lootPreview(preview);
  await api.lootPreview(preview, 13);
  assert.deepEqual(calls.map(call => call.url), [
    base + 'lobbies', base + 'builds?lobby=' + lobbyId,
    base + 'loot-preview?lobby=' + preview + '&page=0', base + 'loot-preview?lobby=' + preview + '&page=13'
  ]);
  for (const call of calls) {
    assert.equal(call.credentials, 'omit');
    assert.equal(call.method, 'GET');
    assert.equal(call.referrerPolicy, 'no-referrer');
    assert.equal(call.headers, undefined);
    assert.equal(call.body, undefined);
  }
  const serialHash = 'a'.repeat(64), contentHash = 'b'.repeat(64);
  assert.equal(api.lootCardUrl(preview, serialHash, contentHash),
    base + 'loot-card?lobby=' + preview + '&serial=' + serialHash + '&v=' + contentHash);
  assert.throws(() => api.lootCardUrl(preview, serialHash, 'bad'), /Invalid/);
  await assert.rejects(api.builds(lobbyId + '&x=1'), /Invalid/);
  await assert.rejects(api.lootPreview(lobbyId, -1), /Invalid/);
  await assert.rejects(api.lootPreview(preview, '0'), /Invalid/);
  assert.equal(calls.length, 4);
});

test('submit sends the exact lobby-bound hash, preserves zero, flags, serial order, duplicates and case', async () => {
  const confirmation = {ok:true, expiresAt:2000000000000, activity:{customizations:101}};
  const {api, calls} = fixture(confirmation);
  const preferences = {level:0, cosmetics:false, sdu:true, loot:3, serials:['@UABC+9', '@Uabc+9', '@UABC+9']};
  assert.deepEqual(await api.submit({...user, preferences, ...build}), confirmation);
  assert.equal(calls.length, 1);
  const [call] = calls;
  assert.equal(call.url, base + 'partners/requests');
  assert.equal(call.method, 'POST');
  assert.equal(call.mode, 'cors');
  assert.equal(call.referrerPolicy, 'no-referrer');
  assert.equal(call.redirect, 'error');
  assert.equal(call.credentials, 'omit');
  assert.deepEqual(call.headers, {'Content-Type':'application/json'});
  assert.deepEqual(JSON.parse(call.body), {lobbyId, nameHash:expectedHash, preferences, ...build});
  assert(!JSON.stringify(call).includes(user.shiftName.trim()));
  await api.submit({...user, ...build});
  await api.submit({...user, preferences:{loot:0}});
  assert.deepEqual(JSON.parse(calls[1].body), {lobbyId, nameHash:expectedHash, ...build});
  assert.deepEqual(JSON.parse(calls[2].body), {lobbyId, nameHash:expectedHash, preferences:{loot:0}});
});

test('rejects extra identity or metadata, invalid selections and oversized lists before any fetch', async () => {
  const {api, calls} = fixture();
  const choices = [
    {website:{name:user.shiftName}}, {visitorId:'abc'}, {nameHash:expectedHash},
    {shiftName:'  '}, {lobbyId:'?name=' + user.shiftName}, {hunter:user.shiftName}, {buildId:'bad'},
    {preferences:{name:user.shiftName}}, {preferences:{level:user.shiftName}},
    {preferences:{serials:[user.shiftName]}}, {preferences:{serials:[{serial:'@UA', name:user.shiftName}]}},
    {preferences:{sdu:1}}, {preferences:{loot:1.2}}, {preferences:{serial_chars:8192}},
    {preferences:{serials:['@U' + 'x'.repeat(131067)]}}
  ];
  for (const invalid of choices) await assert.rejects(api.submit({...user, ...build, ...invalid}));
  await assert.rejects(api.submit(user));
  await assert.rejects(api.submit({...user, hunter:'Vex'}));
  assert.equal(calls.length, 0);
});

test('HTTP failures, API failures and non-JSON responses never confirm or retry', async () => {
  for (const [data, status, message] of [
    [{ok:false, message:'Full queue.'}, 429, 'Full queue.'],
    [{ok:false, message:'Unknown lobby.'}, 200, 'Unknown lobby.'],
    [new Response('Bad gateway', {status:502}), 502, 'Unable to confirm the AFK response (HTTP 502).']
  ]) {
    const {api, calls} = fixture(data, status);
    await assert.rejects(api.submit({...user, ...build}), {message, status});
    assert.equal(calls.length, 1);
  }
});
