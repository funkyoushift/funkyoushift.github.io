import { createAfkClient } from './afk-player.js';

const api = createAfkClient();
const $ = id => document.getElementById(id);
const names = {
  level: 'Character level', spec: 'Specialization', sdu: 'Max SDUs', mayhem: 'Mayhem rank',
  uvhm: 'UVHM tier', vault_levels: 'Vault Card level', cash: 'Cash', eridium: 'Eridium',
  keys: 'Keys per card', cosmetics: 'Cosmetics & skins', loot: 'Loot quantity', item_level: 'Item level'
};
const offers = { ...names, challenges: 'Challenges', random_build: 'Random builds', random_build_some: 'Random builds for select classes' };
const idPattern = /^[0-9a-f]{32}$/;
const byHunter = row => Object.entries(row.builds || {});
const hasBuilds = row => byHunter(row).some(([, b]) => b.mode === 'random' && b.count > 0);
const customizable = row => idPattern.test(row.lobbyId) &&
  (hasBuilds(row) || row.limits?.serials || Object.keys(names).some(key => row.limits?.[key]));
const hasPreview = row => idPattern.test(row.lootPreview?.previewId);
const clock = time => new Date(time).toLocaleTimeString();
const fields = new Map();
let lobbies = [], active, lastRead, nextRead = 0, timer, reading = false, ready = false;

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function lobbyCard(row) {
  const card = element('article', '', 'lobby');
  const title = element('div', '', 'row');
  const host = element('h2', '');
  host.append(element('bdi', row.hostName));
  const copy = element('button', 'Copy name');
  copy.type = 'button';
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(row.hostName);
      copy.textContent = 'Copied';
    } catch {
      window.getSelection()?.selectAllChildren(host);
      copy.textContent = 'Copy manually';
    }
    setTimeout(() => { copy.textContent = 'Copy name'; }, 2200);
  };
  title.append(host, copy);
  card.append(element('div', 'SHiFT host', 'eyebrow'), title);
  const kind = row.lootSource === 'host' && ['legit', 'modded', 'mixed'].includes(row.lootType)
    ? row.lootType : 'unverified';
  const loot = row.offers.some(o => o.id === 'loot');
  card.append(element('p', 'Host defaults · ' + (loot ? kind + ' loot' : 'no loot')));
  const list = element('ul', '');
  for (const { id, value } of row.offers) {
    const label = Object.hasOwn(offers, id) ? offers[id] : 'Other boost';
    list.append(element('li', label + (Number.isSafeInteger(value) ? ' ' + value.toLocaleString() : '')));
  }
  if (!list.children.length) list.append(element('li', 'No default boosts'));
  card.append(list);
  if (customizable(row) || hasPreview(row)) {
    const label = customizable(row) ? (ready ? 'Customize visit' : 'View settings') : 'View loot';
    const open = element('button', label, 'primary open');
    open.type = 'button';
    open.onclick = () => openVisit(row);
    card.append(open);
  } else card.append(element('p', 'Join directly in game.'));
  return card;
}

function render() {
  clearTimeout(timer);
  const now = Date.now();
  lobbies = lobbies.filter(row => row.expiresAt > now);
  $('lobbies').replaceChildren(...lobbies.map(lobbyCard));
  $('mode').hidden = ready || !lobbies.length;
  const count = lobbies.length;
  if (!lastRead) $('directory').textContent = 'Could not check lobbies. Refresh to try again.';
  else if (count) $('directory').replaceChildren(element('strong', count + (count === 1 ? ' open lobby' : ' open lobbies')),
    ' · Updated ' + clock(lastRead));
  else $('directory').textContent = 'No open lobbies right now. Checking again soon.';
  if (active && !active.done && !active.sending) checkVisit();
  if (!document.hidden) {
    const expiry = lobbies.reduce((t, row) => Math.min(t, row.expiresAt), Infinity);
    timer = setTimeout(() => Date.now() >= nextRead ? refresh() : render(), Math.max(0, Math.min(expiry, nextRead) - now));
  }
}

async function checkServer() {
  try {
    const res = await fetch('/api/afk/status', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    return res.ok && (await res.json()).ready === true;
  } catch { return false; }
}

async function refresh() {
  if (reading || document.hidden) return;
  clearTimeout(timer);
  reading = $('refresh').disabled = true;
  try {
    const [data, enabled] = await Promise.all([api.lobbies(), checkServer()]);
    lobbies = data.lobbies.filter(row => typeof row?.hostName === 'string' && Array.isArray(row.offers)
      && Number.isFinite(row.expiresAt) && row.expiresAt > Date.now());
    ready = enabled;
    lastRead = Date.now();
  } catch {
    lobbies = [];
    lastRead = null;
  } finally {
    reading = $('refresh').disabled = false;
    nextRead = Date.now() + (lobbies.length ? 45000 : 90000);
    render();
  }
}

function result(message, error = false) {
  $('result').textContent = message;
  $('result').classList.toggle('error', error);
  if (message) $('result').focus();
}

function checkVisit() {
  const { row } = active;
  const current = lobbies.find(r => r.hostName === row.hostName && r.lobbyId === row.lobbyId &&
    r.lootPreview?.previewId === row.lootPreview?.previewId && r.expiresAt > Date.now());
  const options = r => JSON.stringify([r.offers, r.limits, r.builds]);
  if (!current || options(row) !== options(current) || ready !== active.ready) {
    active.stale = true;
    $('options').disabled = $('submit').disabled = true;
    $('preview').hidden = true;
    result('Lobby details changed or became unavailable. Close this panel and refresh the list.', true);
  }
  return !active.stale;
}

function buildFields(row) {
  fields.clear();
  $('fields').replaceChildren();
  const limits = row.limits || {};
  for (const [key, label] of Object.entries(names)) {
    const max = limits[key];
    if (!max) continue;
    const wrap = element('label', label);
    const offer = row.offers.find(o => o.id === key);
    const baseline = key === 'item_level' ? 'Host levels' : 'Default ' + (offer ? offer.value?.toLocaleString() ?? 'on' : 'off');
    const field = document.createElement(max === true ? 'select' : 'input');
    if (max === true) {
      field.add(new Option('Host default', ''));
      field.add(new Option('On', 'true'));
      field.add(new Option('Skip', 'false'));
    } else {
      Object.assign(field, { type: 'number', min: key === 'item_level' ? '1' : '0', max: String(max),
        step: '1', inputMode: 'numeric', placeholder: 'Host default' });
    }
    field.id = 'pref-' + key;
    fields.set(key, field);
    wrap.append(element('small', baseline + (max === true ? '' : ' · Max ' + max.toLocaleString())), field);
    $('fields').append(wrap);
  }
  $('uvhm').hidden = !limits.uvhm;
  $('codes').hidden = !limits.serials;
  $('pref-serials').value = '';
  $('settings').hidden = !fields.size;
  $('lootOnly').hidden = !limits.loot || ![...fields.keys()].some(k => !['loot', 'item_level'].includes(k));
}

function chooseHunter() {
  const builds = active.builds?.[$('hunter').value] || [];
  $('buildChoice').replaceChildren(...builds.map(b => new Option(b.label, b.id)));
  $('buildChoice').disabled = !$('hunter').value || $('hunter').disabled;
}

async function loadBuilds(visit) {
  $('hunter').replaceChildren(new Option('Host default', ''));
  chooseHunter();
  $('builds').hidden = !hasBuilds(visit.row);
  if ($('builds').hidden) return;
  $('buildStatus').textContent = 'Loading builds…';
  try {
    const { builds } = await api.builds(visit.row.lobbyId);
    if (active !== visit) return;
    visit.builds = builds;
    for (const [hunter, choices] of Object.entries(builds)) {
      if (choices.length) $('hunter').add(new Option(hunter, hunter));
    }
    $('buildStatus').textContent = 'Join with the matching class to use your selected build.';
  } catch {
    if (active === visit) $('buildStatus').textContent = 'Builds unavailable. Reopen the lobby to try again.';
  }
}

const skippingLoot = () => fields.get('loot')?.valueAsNumber === 0;
const codes = () => $('pref-serials').value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);

function inspectCodes(list) {
  const limits = active.row.limits;
  const cap = limits.serials === 'unlimited' ? Infinity : limits.serials;
  const quantity = fields.get('loot')?.valueAsNumber;
  const max = Number.isInteger(quantity) ? Math.min(cap, quantity) : cap;
  const bytes = list.length ? new TextEncoder().encode(JSON.stringify(list)).length : 0;
  let error = '';
  if (list.length > max) error = 'Remove codes or increase the loot quantity.';
  else if (bytes > 131072) error = 'The code list exceeds 128 KiB.';
  else if (list.some(code => code.length > (limits.serial_chars ?? 1024))) error = 'A code exceeds this host’s character limit.';
  else if (list.some(code => !code.startsWith('@U'))) error = 'Each code must start with @U.';
  $('meter').textContent = list.length + (Number.isFinite(max) ? ' / ' + max : '') + ' codes · ' +
    bytes.toLocaleString() + ' / 131,072 bytes' + (error ? ' · ' + error : '');
  $('meter').classList.toggle('error', !!error);
  return error;
}

function syncLoot() {
  const skip = skippingLoot();
  if (fields.has('item_level')) fields.get('item_level').disabled = skip;
  $('hunter').disabled = skip;
  $('buildChoice').disabled = skip || !$('hunter').value;
  $('pref-serials').disabled = skip;
  $('community').hidden = skip;
  $('meter').hidden = skip;
  if (!skip && !$('codes').hidden) inspectCodes(codes());
  for (const button of $('items').querySelectorAll('button')) button.disabled = skip || !!active.sending;
}

function itemCard(item, row) {
  const card = element('article', '');
  const title = element('div', '', 'row');
  const section = item.section === 'guaranteed' ? 'Guaranteed' : 'Loot pool';
  title.append(element('strong', section + ' × ' + item.count.toLocaleString()));
  if (row.limits?.serials) {
    const add = element('button', 'Add code', 'add');
    add.type = 'button';
    add.disabled = skippingLoot() || !!active.sending;
    add.onclick = () => {
      const field = $('pref-serials');
      field.value = [...codes(), item.serial].join('\n');
      inspectCodes(codes());
      add.textContent = 'Added';
      setTimeout(() => { add.textContent = 'Add code'; }, 1200);
    };
    title.append(add);
  }
  card.append(title, element('code', item.serial));
  if (item.generatedCard) {
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = 'Host item card';
    img.onerror = () => img.remove();
    img.src = api.lootCardUrl(row.lootPreview.previewId, item.generatedCard.serialHash, item.generatedCard.contentHash);
    card.append(img);
  }
  return card;
}

async function preview(page) {
  const visit = active;
  if (!visit || visit.loading || visit.stale) return;
  visit.loading = true;
  $('pages').hidden = true;
  $('items').replaceChildren();
  $('previewStatus').textContent = 'Loading items…';
  try {
    const data = await api.lootPreview(visit.row.lootPreview.previewId, page);
    if (active !== visit) return;
    $('items').replaceChildren(...data.items.map(item => itemCard(item, visit.row)));
    $('items').scrollTop = 0;
    $('previewStatus').textContent = data.items.length
      ? (data.mode === 'random' ? 'Random loot pool' : 'Full loot pool') : 'No item codes in this preview.';
    visit.page = page;
    $('pages').hidden = data.pages <= 1;
    $('page').textContent = (page + 1) + ' / ' + data.pages;
    $('previous').disabled = page === 0;
    $('next').disabled = page + 1 >= data.pages;
  } catch {
    visit.page = undefined;
    if (active === visit) $('previewStatus').textContent = 'Preview unavailable. Close and reopen the preview to retry.';
  } finally { visit.loading = false; }
}

function resetCommunity() {
  $('community').open = false;
  $('classChoice').value = $('folderStatus').textContent = '';
  $('folder').replaceChildren();
  $('folder').disabled = $('addSet').disabled = true;
  active.lookup = null;
}

$('classChoice').onchange = async () => {
  const hunter = $('classChoice').value;
  const lookup = active.lookup = {};
  const folder = $('folder');
  folder.replaceChildren();
  folder.disabled = $('addSet').disabled = true;
  $('folderStatus').textContent = hunter ? 'Loading builds…' : '';
  if (!hunter) return;
  try {
    const builds = await api.communityBuilds(hunter);
    if (active?.lookup !== lookup) return;
    lookup.builds = builds;
    for (const build of builds) {
      const option = new Option(build.label + ' · ' + build.count + ' items');
      option.disabled = Number.isInteger(active.row.limits.serials) && build.count > active.row.limits.serials;
      folder.add(option);
    }
    folder.selectedIndex = builds.findIndex((_, i) => !folder.options[i].disabled);
    folder.disabled = $('addSet').disabled = folder.selectedIndex < 0;
    $('folderStatus').textContent = !builds.length ? 'No published builds for this hunter.' :
      folder.disabled ? 'These sets exceed the host’s code limit.' : 'Adds gear only. Your character and skills stay the same.';
  } catch {
    if (active?.lookup === lookup) $('folderStatus').textContent = 'Builds unavailable. Choose a hunter to retry.';
  }
};

$('addSet').onclick = async () => {
  const lookup = active.lookup;
  const build = lookup?.builds?.[$('folder').selectedIndex];
  if (!build || skippingLoot()) return;
  $('folder').disabled = $('addSet').disabled = true;
  $('folderStatus').textContent = 'Checking item codes…';
  try {
    const items = await api.communityCodes(build);
    if (active?.lookup !== lookup || active.sending || active.done || skippingLoot()) {
      if (active?.lookup === lookup) $('folderStatus').textContent = 'No codes added.';
      return;
    }
    const combined = codes().concat(items);
    const error = inspectCodes(combined);
    if (error) {
      inspectCodes(codes());
      $('folderStatus').textContent = error;
    } else {
      $('pref-serials').value = combined.join('\n');
      $('folderStatus').textContent = 'Added ' + items.length + ' codes. Review your choices before sending.';
    }
  } catch (error) {
    if (active?.lookup === lookup) $('folderStatus').textContent = error.message;
  } finally {
    if (active?.lookup === lookup) $('folder').disabled = $('addSet').disabled = false;
  }
};

function openVisit(row) {
  active = { row, ready };
  resetCommunity();
  const canCustomize = !!customizable(row);
  const canSend = canCustomize && ready;
  $('host').textContent = row.hostName;
  $('demo').hidden = !canCustomize || ready;
  $('options').hidden = !canCustomize;
  $('identity').hidden = $('guestName').disabled = $('submit').disabled = !canSend;
  $('guestName').value = '';
  $('options').disabled = false;
  $('preview').hidden = !hasPreview(row);
  $('preview').open = !canCustomize && hasPreview(row);
  $('items').replaceChildren();
  $('buildInfo').textContent = byHunter(row).filter(([, b]) => b.mode === 'fixed')
    .map(([hunter, b]) => hunter + ' · ' + b.label).join(' / ');
  $('buildInfo').hidden = !$('buildInfo').textContent;
  result('');
  buildFields(row);
  loadBuilds(active);
  syncLoot();
  $('visit').showModal();
  $('visit').scrollTop = 0;
  checkVisit();
}

function selection() {
  const { row } = active;
  const payload = { lobbyId: row.lobbyId, shiftName: $('guestName').value.trim() };
  if (!payload.shiftName) throw Error('Enter your exact SHiFT display name.');
  const prefs = {};
  for (const [key, input] of fields) {
    if (!input.disabled && input.value !== '') {
      prefs[key] = input.tagName === 'SELECT' ? input.value === 'true' : input.valueAsNumber;
    }
  }
  if (!skippingLoot()) {
    if ($('hunter').value) {
      payload.hunter = $('hunter').value;
      payload.buildId = $('buildChoice').value;
    }
    if (row.limits?.serials && codes().length) {
      prefs.serials = codes();
      const error = inspectCodes(prefs.serials);
      if (error) throw Error(error);
      if (!payload.hunter && prefs.loot === undefined && prefs.serials.length <= row.limits.loot) {
        prefs.loot = prefs.serials.length;
      }
    }
  }
  if (Object.keys(prefs).length) payload.preferences = prefs;
  else if (!payload.hunter) throw Error('Choose a build or change a setting. To use the defaults, join directly in game.');
  return payload;
}

$('request').onsubmit = async event => {
  event.preventDefault();
  const visit = active;
  if (!visit || visit.done || visit.sending || $('submit').disabled || !checkVisit()) return;
  try {
    const payload = selection();
    visit.sending = $('options').disabled = $('submit').disabled = true;
    syncLoot();
    result('Sending request…');
    const receipt = await api.submit(payload);
    if (active !== visit) return;
    if (!(receipt.expiresAt > Date.now())) throw Error('Request expired. Please try again.');
    visit.done = true;
    $('identity').hidden = $('options').hidden = $('preview').hidden = true;
    $('guestName').value = $('pref-serials').value = '';
    result('Request received. Join this host before ' + clock(receipt.expiresAt) + ' using the same name' +
      (payload.hunter ? ' and ' + payload.hunter : '') + '.');
  } catch (error) {
    if (active !== visit) return;
    visit.sending = $('options').disabled = $('submit').disabled = false;
    syncLoot();
    if (checkVisit()) result(error.status === 429 ? 'Too many requests. Wait a minute and try again.' :
      error.message || 'Could not confirm your request. Check your connection.', true);
  }
};

$('reset').onclick = () => {
  resetCommunity();
  for (const input of fields.values()) input.value = '';
  $('hunter').value = $('pref-serials').value = '';
  chooseHunter();
  syncLoot();
  result('');
};
$('lootOnly').onclick = () => {
  for (const [key, input] of fields) {
    if (key !== 'loot' && key !== 'item_level') input.value = input.tagName === 'SELECT' ? 'false' : '0';
  }
  if (skippingLoot()) fields.get('loot').value = '';
  syncLoot();
};
$('hunter').onchange = chooseHunter;
$('fields').oninput = syncLoot;
$('pref-serials').oninput = () => inspectCodes(codes());
$('preview').ontoggle = () => {
  if (active && $('preview').open && active.page === undefined) preview(0);
};
$('previous').onclick = () => preview(active.page - 1);
$('next').onclick = () => preview(active.page + 1);
$('close').onclick = () => $('visit').close();
$('visit').onclose = () => {
  active = null;
  $('guestName').value = $('pref-serials').value = '';
  $('preview').open = false;
};
$('refresh').onclick = refresh;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(timer);
  else if (Date.now() >= nextRead) refresh();
  else if (!reading) render();
});
refresh();
