import { visitBuilds } from './visit-builds.mjs';
import { browseGear, visitGear } from './gear-picker.mjs?v=game-pages-1';
import { API_PATH, GAMES, LEASE_MS, LOOT_LABELS, SESSION_ID, VISIT_MS, normalizeListing, preferences, visitKey } from './protocol.mjs?v=ttw-myth-2';
import { TTW_MYTH_PRESETS, ttwMythOffer } from './ttw-items.mjs?v=ttw-myth-2';

const requested = new URLSearchParams(location.search).get('game');
// Older cached games.html did not set data-game.
const game = document.body.dataset.game || 'bl3';
const { title, offers } = GAMES[game];
const byId = (id) => document.getElementById(id);
const endpoint = new URL(API_PATH, location.origin);
byId('browse-gear').onclick=()=>browseGear();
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

const mythPresets = {
  myth_gzo_legit: ['Max legit Myth', 2_400],
  myth_gzo_modded: ['Modded Myth', 5_910],
  myth_gzo_crazy: ['Crazy modded Myth', 21_100_089]
};
const mythAllocations = ['myth', ...TTW_MYTH_PRESETS, 'myth_hero'];
const visitGroups = game === 'ttw' ? [
  ['Gear', ['loot','backpack']],
  ['Character', ['level','class','class_earned','hero_stats','hero_max','sdus','equipment','skills']],
  ['Myth', ['myth_rank', ...mythAllocations]],
  ['Currencies', ['gold','wallet','moon_orbs','lost_souls']],
  ['Keys', ['skeleton_keys']]
] : [
  ['Guest loot', ['loot']],
  ['Guardian Rank', ['guardian', 'guardian_tokens', 'guardian_stats']],
  ['Character', ['level', 'skills', 'passive', 'sdus', 'equipment', 'mayhem', 'cosmetics']],
  ['Currencies', ['cash', 'eridium']],
  ['Keys', ['gold_key', 'diamond_key', 'vault_card_1', 'vault_card_2', 'vault_card_3']],
];
const number = value => value.toLocaleString();
const visitLabel = (offer, row) => ({
  guardian_tokens:'Tokens left after spending',
  level:game === 'ttw' ? 'Character level' : 'Reach level '+offer.value,
  loot:game === 'ttw' ? 'Host item list' : row.buildLootOnly ? 'Community build gear' : row.adjustable?.includes('loot') ? 'Random items per visit' : 'Items per visit'
})[offer.id] ?? offers[offer.id][0];

const level40Labels = {
  hero_max:'Max Hero stats', hero_stats:'Spend Hero Points', myth_rank:'Myth XP', myth:'Myth minimum',
  ...Object.fromEntries(TTW_MYTH_PRESETS.map(id => [id, mythPresets[id][0]])),
  myth_hero:'Hero via Myth'
};
const includesOffer = choice => choice.preset ? Boolean(choice.preset.selected()) : choice.include.checked;

function updateReadiness(choices, target) {
  const note = byId(target);
  if (game !== 'ttw' || !note) return;
  const selected = choices.filter(includesOffer);
  const dependent = selected.filter(c=>level40Labels[c.offer.id]);
  const leveling = choices.find(c=>['class','class_earned','level'].includes(c.offer.id));
  const level = leveling?.include.checked
    ? leveling.offer.id === 'level' ? (leveling.amount?.valueAsNumber ?? leveling.offer.value) : 40
    : 0;
  const needs40 = level !== 40;
  note.hidden = dependent.length === 0;
  note.dataset.already = String(needs40);
  const context = !leveling ? 'No level boost is offered.' : !leveling.include.checked ? 'You skipped leveling.'
    : !Number.isInteger(level) || level < 1 || level > 40 ? 'Check your level target.'
    : 'Your level target is ' + level + '.';
  const reason = needs40
    ? context + ' Keep these choices if you are already level 40. The host skips them below level 40.'
    : 'Your plan includes leveling. The game checks your level when each step runs.';
  const heading = 'Level 40 required · ' + dependent.map(c=>level40Labels[c.preset?.selected() ?? c.offer.id]).join(' · ');
  const baseHero = selected.find(c => c.offer.id === 'hero_max');
  const caution = baseHero ? ' Direct base Hero edits can leave negative Hero Points after rejoining. Players have reported crashes.' +
    (baseHero.optional ? ' Uncheck Max Hero stats to skip this edit.' : '') +
    (choices.some(c => c.offer.id === 'myth_hero') ? ' Hero via Myth uses bonus nodes and leaves base stats alone.' : '') : '';
  if (note.hidden) note.replaceChildren();
  else if (note.textContent !== heading + reason + caution)
    note.replaceChildren(element('strong',heading),document.createTextNode(reason + caution));
  if (target === 'ttw-readiness') {
    for (const c of choices.filter(c=>level40Labels[c.offer.id])) {
      const label = c.line.querySelector('.ttw-note');
      label.hidden = !includesOffer(c);
      label.textContent = needs40 ? 'Already level 40? Keep this selected. Otherwise it will be skipped.' : 'Requires level 40';
    }
  }
}

function mythChoice(offer) {
  const labelText = 'Ynot / GZO Myth preset';
  const line = element('div', null, 'visit-choice visit-myth');
  const picker = element('fieldset');
  const guide = element('p', 'Each preset sets minimum node ranks. Your higher node ranks stay.', 'visit-myth-guide');
  const hint = element('span', 'Requires level 40', 'visit-cap ttw-note');
  guide.id = 'visit-myth-guide';
  hint.id = 'visit-myth-level';
  picker.setAttribute('aria-describedby', `${guide.id} ${hint.id}`);
  const options = element('div', null, 'visit-myth-options');
  const inputs = new Map();
  for (const id of [...TTW_MYTH_PRESETS, '']) {
    const label = element('label', null, 'visit-myth-option');
    const input = element('input');
    Object.assign(input, {type:'radio', name:'visit-myth-preset', value:id, checked:id === offer.id});
    const detail = element('span', null, 'visit-myth-detail');
    if (id) {
      const [title, points] = mythPresets[id];
      detail.append(element('span', title), element('span', `${number(points)} points`, 'visit-cap'));
      if (id === offer.id) detail.append(element('span', 'Host default', 'visit-myth-default'));
    } else {
      detail.append(element('span', 'Skip this preset'));
    }
    label.append(input, detail);
    options.append(label);
    inputs.set(id, input);
  }
  picker.append(element('legend', labelText), guide, hint, options);
  line.append(picker);
  return { offer, line, labelText, preset: {
    selected: () => picker.querySelector('input:checked').value,
    reset: on => { inputs.get(on ? offer.id : '').checked = true; }
  } };
}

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
  if (game === 'ttw' && level40Labels[offer.id]) {
    const hint = element('span','Requires level 40','visit-cap ttw-note');
    hint.id = 'need-40-' + offer.id;
    include.setAttribute('aria-describedby',hint.id);
    name.append(hint);
  }
  label.append(include, name);
  line.append(label);
  if (!row.adjustable?.includes(offer.id)) {
    const value = typeof offer.value === 'number' && (game === 'ttw' || offer.id !== 'level') && !(offer.id === 'loot' && row.buildLootOnly) ? number(offer.value) : '';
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
  if (game === 'ttw') {
    const offered = new Set(row.offers.map(o => o.id));
    const hasAllocation = mythAllocations.some(id => offered.has(id));
    if (hasAllocation || offered.has('myth_rank'))
      details.push('Myth requires level 40 and changes account-wide progression.');
    if (hasAllocation) {
      details.push('Allocation minimums preserve higher node ranks. Updated hosts try to sync allocations automatically. Spend one point, save, and rejoin only if the host confirms a staged allocation.');
      details.push('Large or modded Myth allocations may affect game stability.');
    }
    if (offered.has('myth_hero'))
      details.push('Hero via Myth raises only the six Hero bonus nodes and preserves base Hero stats and Hero Points.');
    if (row.offers.some(o => o.id === 'backpack') && row.offers.some(o => o.id === 'loot'))
      details.push('The host’s item list and backpack are separate. Choose either or both. Backpack contents depend on the host’s inventory.');
    if (offered.has('myth_rank')) details.push('Myth Rank adds XP and preserves current allocations.');
    if (row.offers.some(o => o.id === 'hero_max')) details.push('Max Hero stats require level 40. Your unspent points can go negative.');
    if (row.offers.some(o => o.id === 'hero_stats')) details.push('Spending available Hero Points requires level 40.');
  }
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
  for (const [id, label] of [['guardian', 'Guardian Rank'], ['guardian_tokens', 'Tokens left'], ['myth', 'Myth floor per node'], ['myth_rank', 'Myth Rank target']]) {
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
    ...(game === 'bl3' && loot && row.adjustable?.includes('loot') ? ['Random loot is drawn on each eligible visit.'] : []),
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
  const defaultPreset = ttwMythOffer(row);
  const choices = row.offers.map(offer => offer.id === defaultPreset ? mythChoice(offer) : visitChoice(offer, row));
  const preset = choices.find(choice => choice.preset)?.preset;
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

  const builds = game === 'bl3' ? visitBuilds(row, choices, isCurrent) : null;
  const gear = visitGear(row,choices,builds,isCurrent);

  const levelChoice = choices.find(c=>c.offer.id==='level');
  if (game === 'ttw' && levelChoice?.amount) {
    const refreshEligibility = ()=>updateReadiness(choices,'ttw-readiness');
    levelChoice.amount.addEventListener('input',refreshEligibility);
    levelChoice.max.addEventListener('change',refreshEligibility);
  }
  function updateCount() {
    updateReadiness(choices,'ttw-readiness');
    builds?.sync();
    gear?.sync();
    const selected = choices.filter(includesOffer).length;
    byId('visit-count').textContent = `${selected} of ${choices.length} selected`;
  }
  function setAll(on) {
    builds?.reset();
    gear?.reset();
    for (const choice of choices) {
      choice.preset?.reset(on);
      if (choice.optional) choice.include.checked = on;
      if (on && choice.setMax) choice.setMax(true);
      choice.sync?.();
    }
    updateCount();
  }
  for (const choice of choices) (choice.include ?? choice.line).onchange = () => {
    if (choice.offer.id==='loot' && !includesOffer(choice)) builds?.reset();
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
      const skip = choices.filter(choice => !includesOffer(choice)).map(choice => choice.offer.id);
      const targets = Object.fromEntries(choices.filter(c => c.amount && c.include.checked && !c.max.checked)
        .map(c => [c.offer.id, c.amount.valueAsNumber]));
      const presetId = preset?.selected();
      if (presetId && presetId !== defaultPreset) targets.myth_preset = presetId;
      const build = builds?.reference();
      const codes = gear?.selection();
      if (build || codes) delete targets.loot;
      const visit = preferences(row, skip, targets, build, codes);
      if (codes && !visit.gear) throw Error('Refresh the page to request your items.');
      if (build && !visit.build) throw Error('This site cannot confirm build requests. Refresh before joining.');
      const signature = JSON.stringify([key, visit]);
      selection = { key, ...visit, signature };
      heading.textContent = 'Review your visit';
      updateReadiness(choices,'ttw-review-readiness');
      byId('visit-confirm-guest').textContent = displayName + ' joining ' + row.hostName;
      byId('visit-summary').replaceChildren(...groupChoices(choices, ({offer, optional, labelText, preset}) => {
        const skipped = visit.skip.includes(offer.id);
        const value = visit.targets[offer.id] ?? offer.value;
        const item = element('div', null, 'visit-summary-row');
        if (preset) {
          const presetId = visit.targets.myth_preset ?? offer.id;
          const [title, points] = mythPresets[presetId];
          const defaultLabel = presetId === offer.id ? ' · Host default' : '';
          const summary = `${title}${defaultLabel} · ${number(points)} points · At level 40`;
          item.append(element('span', labelText), element('strong', skipped ? 'Skip' : summary,
            skipped ? 'visit-skipped' : undefined));
          return item;
        }
        if (offer.id === 'loot' && visit.gear) {
          const summary = element('strong',gear.summary());
          if (game === 'bl3') summary.classList.add('bl3-gear-scroll');
          item.append(element('span','Your gear · '+visit.gear.length),summary);
          return item;
        }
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
          skipped ? 'Skip' : [amount, game === 'ttw' && level40Labels[offer.id] ? 'At level 40' : optional ? (amount ? '' : 'Included') : 'Locked'].filter(Boolean).join(' · '),
          skipped ? 'visit-skipped' : undefined));
        return item;
      }, 'summary'));
      const changed = Boolean(build || visit.gear || visit.skip.length || Object.keys(visit.targets).length);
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
    const terms = listing => JSON.stringify([listing.offers, listing.optional, listing.adjustable, listing.builds, listing.buildLootOnly, listing.buildDefaults, listing.gearLimit, listing.ttwVisits, listing.ttwGearLimit, listing.ttwMythChoice]);
    if (terms(current) !== terms(row)) {
      message.textContent = 'The host changed the offer. Go back and open the current listing before joining.';
      return;
    }
    submit.disabled = edit.disabled = true;
    const {key, skip, targets, build, signature, gear:items} = selection;
    if (prior?.signature !== signature) prior = {signature, requestId:crypto.randomUUID(), startedAt:Date.now()};
    try {
      const hasTargets = Object.keys(targets).length > 0;
      const response = await fetch(`${API_PATH}/${game}/${row.id}/visits`, {
        method:'POST', credentials:'omit', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(8_000),
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({guestKey:key, requestId:prior.requestId, skip, ...(hasTargets ? {targets} : {}), ...(build ? {build} : {}), ...(items ? {gear:items} : {})}),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'The request could not be saved.');
      if (row.ttwVisits && result.ttwVisits !== row.ttwVisits) throw Error('This directory could not confirm Wonderlands visits.');
      if (build && result.visitBuilds !== true) throw Error('This directory could not confirm your build.');
      if (items && result.visitGear !== true) throw Error('Your items were not confirmed. Refresh before joining.');
      if (hasTargets && result.visitTargets !== true) throw new Error('This directory could not confirm your selected targets.');
      if (!isCurrent()) return;
      void refreshActivity();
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

function card(row, expanded) {
  const box = element('article');
  box.style.setProperty('--tone', lootColors[row.lootType]);
  const host = element('h2');
  host.append(element('bdi', row.hostName));
  const heading = element('div', null, 'hostHeading');
  heading.append(element('small', 'SHiFT host'), element('p', `${LOOT_LABELS[row.lootType]} · Host-reported`, 'kind'));
  box.append(heading, host, element('p', row.openSlots === 1 ? '1 open slot' : `${row.openSlots} open slots`, 'open-slots'));
  if (row.activity) box.append(element('p', `${number(row.activity.joins)} tracked visits · ${number(row.activity.items)} verified items this run`, 'caution'));
  const lootNote = lootDetails(row);
  if (lootNote) box.append(element('p', lootNote, 'caution'));

  const actions = element('div', null, 'hostActions');
  const customizable = Boolean(row.optional?.length || row.builds);
  if (customizable) {
    const gearLimit = row.ttwGearLimit || row.gearLimit;
    if(gearLimit) actions.append(element('span','Choose your own items · up to '+gearLimit,'gear-tag'));
    const visit = element('button', 'Customize my visit', 'choose visitAction visit-button');
    visit.type = 'button';
    visit.addEventListener('click', () => customize(row, visit));
    actions.append(visit);
  }
  const copy = element('button', 'Copy SHiFT name', customizable ? 'secondaryAction' : 'choose visitAction');
  const feedback = element('p', null, 'hint');
  feedback.setAttribute('role', 'status');
  copy.type = 'button';
  copy.addEventListener('click', () => copyHost(row.hostName, feedback));
  actions.append(copy);
  box.append(actions, feedback);

  const items = element('ul', null, 'hostOffers');
  for (const { id, value } of row.offers) {
    const isBuild = id === 'loot' && row.buildLootOnly;
    const label = element('li', isBuild ? 'Community build gear' : offers[id][0]);
    if (!isBuild && typeof value === 'number') label.append(element('b', ` ${number(value)}`));
    items.append(label);
  }
  const details = element('details', null, 'hostDetails');
  details.dataset.lobby = row.id;
  details.open = expanded ?? (!customizable || matchMedia('(min-width: 840px)').matches);
  details.append(element('summary', 'Host defaults'), items);
  box.append(details);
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
    if (shown.length) {
      const expanded = new Map([...list.querySelectorAll('.hostDetails')].map(details => [details.dataset.lobby, details.open]));
      list.replaceChildren(...shown.map(row => card(row, expanded.get(row.id))));
    }
    else {
      const empty = element('div', null, 'empty');
      const [heading, hint] = status === 'offline' ? ['Directory unavailable', 'Try Refresh again.'] :
        status === 'loading' ? ['Checking for hosts…', 'Looking for active AFK sessions.'] :
        rows.length ? ['No matches', 'Choose another loot type or select All lobbies.'] :
        ['No public lobbies right now', game === 'ttw' ? 'In Wonderlands Boosting Tools, open AFK → Automation, choose Check public hosting, then enable List on FunkYouSHiFT before you start.' : 'Browse shared gear or find other players in the community while you wait.'];
      empty.append(element('h2', heading), element('p', hint));
      if (status === 'ready' && !rows.length) {
        const links = element('div', null, 'more');
        for (const [href, label] of [game === 'ttw' ? ['/wonderlands/', 'Wonderlands Boosting Tools'] : ['/borderlands-3-item-codes.html', 'Browse BL3 gear'], ['/borderlands-discord.html', 'Find players on Discord']]) {
          const link = element('a', label);
          link.href = href;
          links.append(link);
        }
        empty.append(links);
      }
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
      : game === 'ttw' ? 'No ranked visits yet. Hosts appear after the first new guest joins a shared run.'
      : `No hosts have opted in to the ${title} rankings yet.`;
  } catch {
    if (sequence !== rankingRequest) return;
    table.hidden = true;
    message.textContent = 'Rankings are unavailable. Try Refresh rankings.';
  } finally {
    if (sequence === rankingRequest) refresh.disabled = false;
  }
}

let lastActivity, nextActivityRead=0;
async function refreshActivity(countLoad=false) {
  nextActivityRead=Date.now()+300_000;
  try {
    const response=await fetch(API_PATH+'/'+game+'/activity',{
      credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      signal:AbortSignal.timeout(8000),
      ...(countLoad ? {method:'POST',headers:{'Content-Type':'application/json'},body:'{}',keepalive:true} : {})
    });
    if (!response.ok) throw Error('Counts unavailable');
    const {ok,activity}=await response.json();
    const {visits,customizations}=activity||{};
    if (!ok || ![visits,customizations].every(n=>Number.isSafeInteger(n)&&n>=0)) throw Error('Invalid counts');
    if (lastActivity && (visits<lastActivity.visits || customizations<lastActivity.customizations)) return;
    lastActivity=activity;
    byId('pageVisitors').textContent=visits.toLocaleString();
    byId('customVisitors').textContent=customizations.toLocaleString();
    byId('activityError').hidden=true;
  } catch {
    // A lost POST response may have committed. Recovery is always read-only.
    if (countLoad) return refreshActivity();
    if (!lastActivity) byId('pageVisitors').textContent=byId('customVisitors').textContent='—';
    byId('activityError').hidden=false;
  }
}

async function refresh() {
  if (Date.now()>=nextActivityRead) void refreshActivity();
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

if (game === 'bl3' && requested === 'ttw') {
  // Older shared links must reach Wonderlands before any BL3 visit is counted.
  const target = new URL('./wonderlands.html', location.href);
  target.search = location.search;
  target.searchParams.delete('game');
  target.hash = location.hash;
  location.replace(target.href);
} else if (requested !== null && requested !== game) {
  document.title = 'AFK lobbies | FunkYouSHiFT';
  byId('game-title').textContent = 'Choose a game';
  byId(game + '-game-link').removeAttribute('aria-current');
  byId('game-content').hidden = true;
  byId('game-rankings-link').hidden = true;
  byId('unsupported-game').hidden = false;
  state.hidden = true;
} else {
  // This is the only load-counting call. All later refreshes are reads.
  void refreshActivity(true);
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
