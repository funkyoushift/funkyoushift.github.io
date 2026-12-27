import { visitBuilds } from './visit-builds.mjs';
import { API_PATH, GAMES, LEASE_MS, LOOT_LABELS, SESSION_ID, VISIT_MS, normalizeListing, preferences, visitKey } from './protocol.mjs';

const requested = new URLSearchParams(location.search).get('game');
const game = 'bl3';
const { title, offers } = GAMES[game];
const byId = (id) => document.getElementById(id);
const endpoint = new URL(API_PATH, location.origin);
endpoint.searchParams.set('game', game);

const list = byId('list');
const filter = byId('filter');
const refreshButton = byId('refresh');
const state = byId('state');
const lootColors = { legit: '#66f1d5', modded: '#ffab82', mixed: '#d5afff', unverified: '#ffcf74', none: '#b5c7d7' };
let rows = [];
let status = 'loading';
let inFlight = false;
let poll;
let expiry;
let lastRender;
let visitVersion = 0;
let activeVisit;
let directoryScroll = 0;
let rankingRequest = 0;
let lastRankingRefresh = 0;

const visitGroups = [
  ['Guest loot', ['loot']],
  ['Guardian Rank', ['guardian', 'guardian_tokens', 'guardian_stats']],
  ['Character', ['level', 'skills', 'passive', 'sdus', 'equipment', 'mayhem', 'cosmetics']],
  ['Currencies', ['cash', 'eridium']],
  ['Keys', ['gold_key', 'diamond_key', 'vault_card_1', 'vault_card_2', 'vault_card_3']],
];
const number = value => value.toLocaleString();
const visitLabel = (offer, row) => ({
  guardian_tokens:'Tokens left after spending',
  level:`Reach level ${offer.value}`,
  loot:row.buildLootOnly ? 'Community build gear' : row.adjustable?.includes('loot') ? 'Random items per visit' : 'Items per visit'
})[offer.id] ?? offers[offer.id][0];

function visitChoice(offer, row) {
  const line = element('div', null, 'visit-choice');
  const include = element('input');
  const label = element('label');
  const labelText = visitLabel(offer, row);
  const optional = row.optional.includes(offer.id);
  include.type = 'checkbox';
  include.checked = true;
  include.disabled = !optional;
  include.setAttribute('aria-label', labelText);
  const name = element('span');
  const text = element('span', labelText);
  name.append(text);
  label.append(include, name);
  line.append(label);
  if (!row.adjustable?.includes(offer.id)) {
    const value = typeof offer.value === 'number' && offer.id !== 'level' && !(offer.id === 'loot' && row.buildLootOnly) ? number(offer.value) : '';
    line.append(element('span', [value, optional ? '' : 'Locked'].filter(Boolean).join(' · '), 'visit-fixed'));
    return { offer, optional, include, line, text, labelText };
  }
  const amount = element('input', null, 'visit-amount');
  Object.assign(amount, { type:'number', min:1, max:offer.value, step:1, value:offer.value, required:true });
  amount.setAttribute('aria-label', labelText + ' target');
  const range = element('span', `1 – ${number(offer.value)}`, 'visit-cap');
  range.id = `visit-limit-${offer.id}`;
  amount.setAttribute('aria-describedby', range.id);
  name.append(range);
  const max = element('input');
  max.type = 'checkbox';
  max.checked = true;
  const maxLabel = element('label', null, 'visit-max');
  maxLabel.append(max, document.createTextNode('Max'));
  max.setAttribute('aria-label', 'Max ' + labelText);
  let manual = String(offer.value);
  function setMax(on) {
    if (on && !amount.disabled) manual = amount.value;
    max.checked = on;
    amount.value = on ? String(offer.value) : manual;
    sync();
  }
  function sync() {
    max.disabled = !include.checked;
    amount.disabled = !include.checked || max.checked;
    if (max.checked) amount.value = String(offer.value);
  }
  amount.oninput = () => { manual = amount.value; };
  max.onchange = () => setMax(max.checked);
  sync();
  line.append(amount, maxLabel);
  return { offer, optional, include, line, text, labelText, amount, max, sync, setMax };
}

function groupChoices(choices, content, section) {
  const used = new Set(visitGroups.flatMap(([, ids]) => ids));
  const groups = [...visitGroups, ['Other offers', choices.map(c => c.offer.id).filter(id => !used.has(id))]];
  return groups.flatMap(([label, ids], index) => {
    const subset = choices.filter(choice => ids.includes(choice.offer.id));
    if (!subset.length) return [];
    const box = element('div', null, 'visit-group');
    const heading = element('h3', label === 'Guardian Rank and Myth' ? (game === 'bl3' ? 'Guardian Rank' : 'Myth Rank') : label, 'visit-group-title');
    heading.id = `visit-${section}-${index}`;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-labelledby', heading.id);
    box.append(heading);
    const items = element('div', null, 'visit-group-body');
    items.append(...subset.map(content));
    box.append(items);
    return [box];
  });
}

async function copyHost(name, feedback) {
  try {
    await navigator.clipboard.writeText(name);
    feedback.textContent = 'Copied. Search for this SHiFT name in game.';
  } catch {
    feedback.textContent = 'Select the displayed SHiFT name to copy it.';
  }
}

function lootDetails(row) {
  const details = [];
  if (row.builds) details.push(row.builds.skills ? 'Choose a level 72 build with gear and saved passive ranks.' : 'Choose a level 72 gear set for your Vault Hunter.');
  if (row.buildDefaults) {
    const who = row.buildDefaults.hunters.join(', ');
    details.push('Default builds for ' + who + (row.buildDefaults.skills ? ' include saved passive ranks.' : ' include gear.'));
  } else if (row.buildLootOnly && !row.builds) details.push('The host supplies gear by character class.');
  if (game === 'bl3' && row.lootType === 'legit' && (row.buildDefaults || row.builds))
    details.push('Item checks may leave some gear slots empty.');
  if (row.builds?.skills || row.buildDefaults?.skills)
    details.push('Skip guest loot to decline the entire build. Higher passive ranks are kept.');
  if (row.guaranteedCount) {
    const amount = row.guaranteedCount;
    details.push(`The first ${number(amount)} ${amount === 1 ? 'item is' : 'items are'} guaranteed within your chosen amount.`);
  }
  if (row.classMatching === 'random') details.push('The draw prioritizes up to two mods for your class, then fills from the whole pool.');
  if (row.classMatching === 'all') details.push('Class mods for other characters are skipped unless guaranteed.');
  return details.join(' ');
}

function showHost(row) {
  byId('visit-game').textContent = title;
  byId('visit-host').textContent = row.hostName;
  const loot = row.offers.find(offer => offer.id === 'loot');
  const stats = [];
  if (loot && !row.buildLootOnly) stats.push([row.buildDefaults || row.builds ? 'Regular loot' : 'Items per visit', loot.value]);
  if (row.distinctLootCount) stats.push(['Distinct serials', row.distinctLootCount]);
  for (const [id, label] of [['guardian', 'Guardian Rank'], ['guardian_tokens', 'Tokens left'], ['myth', 'Myth floor per stat']]) {
    const offer = row.offers.find(offer => offer.id === id);
    if (offer) stats.push([label, offer.value]);
  }
  if (stats.length < 4) stats.push(['Open slots', row.openSlots]);
  byId('visit-host-metrics').replaceChildren(...stats.map(([label, value]) => {
    const stat = element('div');
    stat.append(element('dt', label), element('dd', number(value)));
    return stat;
  }));
  byId('visit-host-details').textContent = [
    'The host’s defaults apply when there’s no saved request for your arrival.',
    ...(row.adjustable?.length ? ['Balances use minimum targets.'] : []),
    ...(loot && row.adjustable?.includes('loot') ? ['Random loot is drawn on each eligible visit.'] : []),
    lootDetails(row)
  ].join(' ');
}

function showDirectory() {
  if (!activeVisit) return;
  const trigger = activeVisit.trigger;
  activeVisit = undefined;
  visitVersion++;
  byId('visit-page').hidden = true;
  byId('visit-nav-label').hidden = true;
  byId('directory-view').hidden = false;
  document.body.classList.remove('visit-open');
  const fallback = list.querySelector('.visit-button') ?? refreshButton;
  (trigger?.isConnected ? trigger : fallback).focus({preventScroll:true});
  window.scrollTo(0, directoryScroll);
}

function closeVisit() {
  if (history.state?.afkVisitId) history.back();
  else showDirectory();
}

function customize(row, trigger, push = true) {
  const form = byId('visit-form');
  const review = byId('visit-confirm');
  const name = byId('visit-name');
  const message = byId('visit-status');
  const submit = byId('visit-submit');
  const edit = byId('visit-edit');
  const done = byId('visit-done');
  const heading = byId('visit-confirm-title');
  const reviewButton = byId('visit-review');
  const jump = byId('visit-focus');
  const defaults = byId('visit-defaults');
  const version = ++visitVersion;
  const choices = row.offers.map(offer => visitChoice(offer, row));
  const isCurrent = () => activeVisit && version === visitVersion;
  let prior;
  let selection;
  if (!activeVisit) directoryScroll = window.scrollY;
  activeVisit = {row, trigger};
  if (push) history.pushState({afkVisitId:row.id}, '', '#visit');
  byId('directory-view').hidden = true;
  byId('visit-nav-label').hidden = false;
  byId('visit-page').hidden = false;
  document.body.classList.add('visit-open');
  showHost(row);

  form.reset();
  submit.disabled = false;
  edit.disabled = false;
  const copyFeedback = byId('visit-copy-status');
  copyFeedback.textContent = '';
  byId('visit-copy').onclick = () => copyHost(row.hostName, copyFeedback);
  byId('visit-back').onclick = closeVisit;
  byId('visit-options').replaceChildren(...groupChoices(choices, choice => choice.line, 'options'));

  const builds = visitBuilds(row, choices, isCurrent);

  function updateCount() {
    builds?.sync();
    const selected = choices.filter(choice => choice.include.checked).length;
    byId('visit-count').textContent = `${selected} of ${choices.length} selected`;
  }
  function setAll(on) {
    builds?.reset();
    for (const choice of choices) {
      if (choice.optional) choice.include.checked = on;
      if (on && choice.setMax) choice.setMax(true);
      choice.sync?.();
    }
    updateCount();
  }
  for (const choice of choices) choice.include.onchange = () => {
    if (choice.offer.id==='loot' && !choice.include.checked) builds?.reset();
    choice.sync?.();
    updateCount();
  };
  updateCount();
  byId('visit-max-all').onclick = () => setAll(true);
  byId('visit-clear').onclick = () => setAll(false);
  jump.onclick = () => name.focus();

  function showForm() {
    message.textContent = 'Review your choices before saving.';
    review.hidden = true;
    form.hidden = false;
    reviewButton.hidden = false;
    edit.hidden = submit.hidden = done.hidden = true;
    jump.hidden = defaults.hidden = false;
  }
  edit.onclick = () => {
    showForm();
    byId('visit-title').focus();
  };
  defaults.onclick = () => {
    setAll(true);
    message.textContent = 'Host defaults selected. Join in game if you haven’t already saved a request.';
    byId('visit-status').scrollIntoView({block:'nearest'});
  };
  done.onclick = closeVisit;
  showForm();
  byId('visit-title').focus({preventScroll:true});
  window.scrollTo(0, 0);

  form.onsubmit = async event => {
    event.preventDefault();
    const displayName = name.value;
    try {
      const key = await visitKey(row.id, displayName);
      if (!isCurrent()) return;
      const skip = choices.filter(choice => !choice.include.checked).map(choice => choice.offer.id);
      const targets = Object.fromEntries(choices.filter(c => c.amount && c.include.checked && !c.max.checked)
        .map(c => [c.offer.id, c.amount.valueAsNumber]));
      const build = builds?.reference();
      if (build) delete targets.loot;
      const visit = preferences(row, skip, targets, build);
      if (build && !visit.build) throw Error('This site cannot confirm build requests. Refresh before joining.');
      const signature = JSON.stringify([key, visit]);
      selection = { key, ...visit, signature };
      heading.textContent = 'Review your visit';
      byId('visit-confirm-guest').textContent = displayName + ' joining ' + row.hostName;
      byId('visit-summary').replaceChildren(...groupChoices(choices, ({offer, optional}) => {
        const skipped = visit.skip.includes(offer.id);
        const value = visit.targets[offer.id] ?? offer.value;
        const item = element('div', null, 'visit-summary-row');
        if (offer.id === 'loot' && build) {
          item.append(element('span', 'Community build'), element('strong', builds.summary(builds.selected())));
          return item;
        }
        if (offer.id === 'passive' && build && builds.willApply()) {
          item.append(element('span','Passive skills'),element('strong','Saved ranks · keep higher ranks'));
          return item;
        }
        const amount = typeof value === 'number' && !(row.buildLootOnly && offer.id === 'loot') ? number(value) : '';
        item.append(element('span', visitLabel(offer, row)), element('strong',
          skipped ? 'Skip' : [amount, optional ? (amount ? '' : 'Included') : 'Locked'].filter(Boolean).join(' · '),
          skipped ? 'visit-skipped' : undefined));
        return item;
      }, 'summary'));
      const changed = Boolean(build || visit.skip.length || Object.keys(visit.targets).length);
      submit.hidden = !changed;
      done.hidden = Boolean(changed);
      message.textContent = changed ? '' : 'You selected the host’s regular offer. No request is needed.';
      form.hidden = true;
      reviewButton.hidden = jump.hidden = defaults.hidden = true;
      edit.hidden = false;
      review.hidden = false;
      heading.focus();
    } catch (error) {
      if (isCurrent()) message.textContent = error.message;
    }
  };

  submit.onclick = async () => {
    if (!selection || submit.disabled) return;
    const current = rows.find(other => other.id === row.id && other.localExpiry > Date.now());
    if (!current) {
      message.textContent = 'This lobby is no longer listed. Go back and refresh before joining.';
      return;
    }
    const terms = listing => JSON.stringify([listing.offers, listing.optional, listing.adjustable, listing.builds, listing.buildLootOnly, listing.buildDefaults]);
    if (terms(current) !== terms(row)) {
      message.textContent = 'The host changed the offer. Go back and open the current listing before joining.';
      return;
    }
    submit.disabled = edit.disabled = true;
    const {key, skip, targets, build, signature} = selection;
    if (prior?.signature !== signature) prior = {signature, requestId:crypto.randomUUID(), startedAt:Date.now()};
    try {
      const numeric = Object.keys(targets).length > 0;
      const response = await fetch(`${API_PATH}/${game}/${row.id}/visits`, {
        method:'POST', credentials:'omit', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(8_000),
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({guestKey:key, requestId:prior.requestId, skip, ...(numeric ? {targets} : {}), ...(build ? {build} : {})}),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'The request could not be saved.');
      if (build && result.visitBuilds !== true) throw Error('This directory could not confirm your build.');
      if (numeric && result.visitTargets !== true) throw new Error('This directory could not confirm your amounts.');
      if (!isCurrent()) return;
      heading.textContent = 'Preferences saved';
      const deadline = prior.startedAt + VISIT_MS;
      message.textContent = deadline > Date.now()
        ? 'Submitted choices shown above. Join by ' + new Date(deadline).toLocaleTimeString() + '.'
        : 'The request window ended. Return to the lobby listing and submit a fresh request before joining.';
      edit.hidden = submit.hidden = true;
      done.hidden = false;
      done.focus();
    } catch (error) {
      if (!isCurrent()) return;
      message.textContent = (error.name === 'TimeoutError' ? 'The directory did not respond.' : error.message) +
        ' Confirm your request before joining. You can retry the same choices.';
    } finally {
      if (isCurrent()) submit.disabled = edit.disabled = false;
    }
  };

}

window.addEventListener('popstate', () => {
  if (!history.state?.afkVisitId) return showDirectory();
  const row = rows.find(candidate => candidate.id === history.state.afkVisitId);
  if (row) customize(row, undefined, false);
  else showDirectory();
});

function element(tag, text, css) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (css) node.className = css;
  return node;
}

function card(row) {
  const box = element('article');
  box.style.setProperty('--tone', lootColors[row.lootType]);
  const heading = element('h2');
  heading.append(element('bdi', row.hostName));
  box.append(element('small', 'SHiFT host'), heading,
    element('p', `${LOOT_LABELS[row.lootType]} · Host-reported`, 'kind'),
    element('p', row.openSlots === 1 ? '1 open slot' : `${row.openSlots} open slots`, 'open-slots'));
  if (row.activity) box.append(element('p', `${number(row.activity.joins)} tracked visits · ${number(row.activity.items)} verified items this run`, 'caution'));
  if (row.guaranteedCount || row.classMatching || row.builds || row.buildLootOnly || row.buildDefaults) box.append(element('p', lootDetails(row), 'caution'));
  const items = element('ul');
  for (const { id, value } of row.offers) {
    const isBuild = id==='loot' && row.buildLootOnly;
    const label = element('li', isBuild ? 'Community build gear' : offers[id][0]);
    if (!isBuild && typeof value === 'number') label.append(element('b', ` ${value.toLocaleString()}`));
    items.append(label);
  }
  const copy = element('button', 'Copy SHiFT name', 'choose');
  copy.type = 'button';
  copy.addEventListener('click', () => copyHost(row.hostName, byId('copy-status')));
  box.append(copy);
  if (row.optional?.length || row.builds) {
    const visit = element('button', 'Customize My Visit', 'choose visit-button');
    visit.type = 'button';
    visit.addEventListener('click', () => customize(row, visit));
    box.append(visit);
  }
  box.append(items);
  return box;
}

function render() {
  clearTimeout(expiry);
  const now = Date.now();
  rows = rows.filter(row => row.localExpiry > now);
  const shown = rows.filter(row => filter.value === 'all' || row.lootType === filter.value);
  byId('count').textContent = status === 'ready'
    ? `${shown.length === rows.length ? rows.length : `${shown.length} of ${rows.length}`} ${rows.length === 1 ? 'lobby' : 'lobbies'}`
    : '';
  const signature = JSON.stringify([status, rows.length, shown.map(({ localExpiry, ...row }) => row)]);
  if (signature !== lastRender) {
    lastRender = signature;
    if (shown.length) list.replaceChildren(...shown.map(card));
    else {
      const empty = element('div', null, 'empty');
      const [heading, hint] = status === 'offline' ? ['Directory unavailable', 'Try Refresh again.'] :
        status === 'loading' ? ['Checking for hosts…', 'Looking for active AFK sessions.'] :
        rows.length ? ['No matches', 'Choose another loot type or select All lobbies.'] :
        ['No public lobbies right now', 'Check back when a host is accepting players.'];
      empty.append(element('h2', heading), element('p', hint));
      list.replaceChildren(empty);
    }
  }
  if (rows.length && !document.hidden) expiry = setTimeout(render, Math.min(...rows.map(row => row.localExpiry - now)));
}

async function refreshRankings() {
  const sequence = ++rankingRequest;
  const metric = byId('game-rankings-metric').value;
  const message = byId('game-rankings-status');
  const table = byId('game-rankings-table');
  const refresh = byId('game-rankings-refresh');
  lastRankingRefresh = Date.now();
  refresh.disabled = true;
  const address = new URL(endpoint);
  address.searchParams.set('view', 'rankings');
  address.searchParams.set('metric', metric);
  try {
    const response = await fetch(address, {credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(8_000)});
    const data = await response.json();
    if (!response.ok || !data.ok || data.game !== game || data.metric !== metric || !Array.isArray(data.rankings)) {
      throw new Error('Rankings are unavailable.');
    }
    if (sequence !== rankingRequest) return;
    const rows = data.rankings.filter(row => typeof row.hostName === 'string' &&
      [row.joins, row.items, row.runs].every(value => Number.isSafeInteger(value) && value >= 0));
    table.querySelector('tbody').replaceChildren(...rows.map((row, i) => {
      const tr = element('tr');
      const host = element('th', row.hostName);
      host.scope = 'row';
      tr.append(element('td', i + 1), host, ...[row.joins, row.items, row.runs].map(value => element('td', number(value))));
      return tr;
    }));
    table.hidden = !rows.length;
    message.textContent = rows.length
      ? `Showing ${number(rows.length)} of ${number(data.total)} ranked hosts for ${title}.`
      : `No hosts have opted in to the ${title} rankings yet.`;
  } catch {
    if (sequence !== rankingRequest) return;
    table.hidden = true;
    message.textContent = 'Rankings are unavailable. Try Refresh rankings.';
  } finally {
    if (sequence === rankingRequest) refresh.disabled = false;
  }
}

async function refresh() {
  if (document.hidden || inFlight) return;
  clearTimeout(poll);
  inFlight = true;
  refreshButton.disabled = true;
  try {
    const response = await fetch(endpoint, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(8_000) });
    if (!response.ok) throw new Error('Unavailable.');
    const data = await response.json();
    if (!data.ok || data.game !== game || !Array.isArray(data.lobbies) || !Number.isFinite(data.serverTime)) {
      throw new Error('Invalid directory response.');
    }
    const now = Date.now();
    rows = data.lobbies.flatMap((row) => {
      if (!SESSION_ID.test(row?.id ?? '') || !Number.isFinite(row.expiresAt) || row.expiresAt <= data.serverTime) return [];
      try {
        const { activity } = row;
        const showActivity = activity && [activity.joins, activity.items].every(value => Number.isSafeInteger(value) && value >= 0);
        return [{ ...normalizeListing(game, row), id: row.id, ...(showActivity ? {activity} : {}),
          localExpiry: now + Math.min(LEASE_MS, row.expiresAt - data.serverTime) }];
      } catch {
        return [];
      }
    });
    status = 'ready';
    state.textContent = 'Updated ' + new Date().toLocaleTimeString();
  } catch {
    rows = [];
    status = 'offline';
    state.textContent = 'Offline · Retrying';
  } finally {
    inFlight = false;
    refreshButton.disabled = false;
    state.classList.toggle('ok', status === 'ready');
    render();
    if (Date.now() - lastRankingRefresh >= 60_000) void refreshRankings();
    if (!document.hidden) poll = setTimeout(refresh, rows.length ? 30_000 : 75_000);
  }
}

if (requested !== null && requested !== game) {
  document.title = 'AFK lobbies | FunkYouSHiFT';
  byId('game-title').textContent = 'Choose a game';
  byId('bl3-game-link').removeAttribute('aria-current');
  byId('game-content').hidden = true;
  byId('game-rankings-link').hidden = true;
  byId('unsupported-game').hidden = false;
  state.hidden = true;
} else {
  filter.addEventListener('change', render);
  refreshButton.addEventListener('click', refresh);
  byId('game-rankings-refresh').addEventListener('click', refreshRankings);
  byId('game-rankings-metric').addEventListener('change', refreshRankings);
  if (history.state?.afkVisitId) history.replaceState(null, '', location.pathname + location.search);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearTimeout(poll);
      clearTimeout(expiry);
    } else {
      render();
      refresh();
    }
  });
  render();
  refresh();
}
