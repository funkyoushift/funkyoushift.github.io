import {TTW_EXTRA,TTW_VISITS,TTW_AMOUNTS,TTW_MYTH_PRESETS,ttwMetadata,ttwMythOffer,verifyWonderlandsItems} from './ttw-items.mjs?v=ttw-myth-2';
import {BL3_MAX_GEAR,checkGear} from './guest-items.mjs?v=bl3-gear-1';
export const API_PATH = '/afk-lobbies/api/v1/lobbies';
export const LEASE_MS = 90_000;
export const HEARTBEAT_MS = 30_000;
export const OBSERVATION_MS = 45_000;
export const VISIT_MS = 5 * 60_000;
export const GUEST_KEY = /^[a-f0-9]{64}$/;
export const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const M = 2_147_483_647;
const BUILD_HASH = /^[a-f0-9]{64}$/;
const BUILD_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BUILD_HUNTERS = ['Amara', 'FL4K', 'Moze', 'Zane'];

function exactFields(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function buildOffer(value) {
  if (!exactFields(value, ['catalog', 'skills']) || typeof value.catalog !== 'string' ||
      !BUILD_HASH.test(value.catalog) || typeof value.skills !== 'boolean')
    throw new TypeError('Invalid BL3 build offer.');
  return {catalog:value.catalog, skills:value.skills};
}

function buildChoice(listing, value) {
  if (!listing.offers.some(offer => offer.id === 'loot') ||
      !exactFields(value, ['catalog', 'hunter', 'id', 'digest']) ||
      value.catalog !== buildOffer(listing.builds).catalog || !BUILD_HUNTERS.includes(value.hunter) ||
      typeof value.id !== 'string' || value.id.length > 100 || !BUILD_ID.test(value.id) ||
      typeof value.digest !== 'string' || !BUILD_HASH.test(value.digest))
    throw new TypeError('Choose a build from this lobby’s current catalog.');
  // Never accept serials or skill ranks from a guest. The host resolves this pinned reference.
  return {catalog:value.catalog, hunter:value.hunter, id:value.id, digest:value.digest};
}

const shared = { loot: ['Items per visit', 10_000], sdus: ['Max SDUs', true], cosmetics: ['Cosmetics', true] };
export const GAMES = {
  bl3: {
    title: 'Borderlands 3',
    offers: { ...shared, level: ['Level target', 72], cash: ['Cash', M], eridium: ['Eridium', M],
      mayhem: ['Mayhem', 11], guardian: ['Guardian Rank', M],
      guardian_tokens: ['Unspent Guardian tokens', M], guardian_stats: ['Max Guardian stats', true],
      passive: ['Ranks per passive', M], equipment: ['Equipment slots', true],
      gold_key: ['Golden keys', M], diamond_key: ['Diamond keys', M],
      vault_card_1: ['Vault Card 1 keys', M], vault_card_2: ['Vault Card 2 keys', M],
      vault_card_3: ['Vault Card 3 keys', M], skills: ['Skill points', M] },
  },
  ttw: {
    title: "Tiny Tina's Wonderlands",
    offers: { ...shared, ...TTW_EXTRA, level: ['Level target', 40], gold: ['Gold', M], moon_orbs: ['Moon Orbs', 16_000],
      lost_souls: ['Lost Souls', M], chaos: ['Chaos tier', 100], hero_stats: ['Spend available Hero Points', true],
      skills: ['Skill points', M], wallet: ['Gold and Moon Orbs', true], class: ['Level 40 and active class trees', true],
      equipment: ['Unlock equipment slots', true], myth: ['Myth floor per node (all 28)', M],
      backpack: ['Host backpack delivery', true] },
  },
};
export const LOOT_LABELS = {
  legit: 'Legit loot', modded: 'Modded loot', mixed: 'Mixed loot',
  unverified: 'Unverified loot', none: 'No loot',
};

export function validGame(game) {
  return typeof game === 'string' && Object.hasOwn(GAMES, game);
}

export function normalizeStats(stats) {
  if (stats === undefined) return undefined;
  if (typeof stats?.runId !== 'string' || !/^[a-f0-9]{32}$/.test(stats.runId)) throw new TypeError('Invalid tracked run.');
  const {runId, joins, finished, items} = stats;
  if (![joins, finished, items].every(value => Number.isSafeInteger(value) && value >= 0) ||
      joins > 100_000 || finished > joins || items > finished * 2000) {
    throw new TypeError('Invalid AFK activity totals.');
  }
  return {runId, joins, finished, items};
}

export function normalizeListing(game, input) {
  if (!validGame(game) || !input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Choose a supported game and provide a listing.');
  }
  const { hostName, openSlots, lootType, offers } = input;
  if (typeof hostName !== 'string' || hostName !== hostName.trim()
      || !hostName || Array.from(hostName).length > 64 || /[\p{Cc}\p{Cf}]/u.test(hostName)) {
    throw new TypeError('Provide the exact public SHiFT display name.');
  }
  if (!Number.isInteger(openSlots) || openSlots < 0 || openSlots > 3) {
    throw new TypeError('A listing needs zero to three open guest slots.');
  }
  if (!Array.isArray(offers) || offers.length === 0 || offers.length > Object.keys(GAMES[game].offers).length
      || typeof lootType !== 'string' || !Object.hasOwn(LOOT_LABELS, lootType)) {
    throw new TypeError('Provide the host offers and loot type.');
  }
  const seen = new Set();
  const publicOffers = offers.map((offer) => {
    const id = offer?.id;
    const rules = GAMES[game].offers;
    if (typeof id !== 'string' || !Object.hasOwn(rules, id) || seen.has(id)) {
      throw new TypeError('Each offer must be supported by this game and appear once.');
    }
    const limit = rules[id][1];
    const value = offer.value;
    if (limit === true ? value !== true : !Number.isSafeInteger(value) || value < 1 || value > limit) {
      throw new TypeError(`Invalid value for ${id}.`);
    }
    seen.add(id);
    return { id, value };
  });
  if ((seen.has('loot') || seen.has('backpack')) === (lootType === 'none')) throw new TypeError('Loot type must match the loot offer.');
  const optional = input.optional ?? [];
  if (!Array.isArray(optional) || optional.length > seen.size || new Set(optional).size !== optional.length ||
      optional.some(id => !seen.has(id))) throw new TypeError('Each optional offer must be advertised once.');
  // Only hosts with a target-aware SDK may advertise adjustable amounts.
  const metadata = ttwMetadata(game,input,publicOffers,optional);
  const adjustable = input.adjustable ?? [];
  if (!Array.isArray(adjustable) || new Set(adjustable).size !== adjustable.length ||
      adjustable.some(id => !optional.includes(id) || (game === 'bl3'
        ? ['level','mayhem'].includes(id) || GAMES[game].offers[id][1] === true
        : metadata.ttwVisits !== TTW_VISITS || !TTW_AMOUNTS.includes(id)))) throw new TypeError('Invalid adjustable offers.');
  if (seen.has('skeleton_keys') && !adjustable.includes('skeleton_keys'))
    throw new TypeError('Skeleton Keys must be optional and adjustable.');
  const distinct = input.distinctLootCount;
  const distinctLootCount = game === 'bl3' && seen.has('loot') &&
    Number.isSafeInteger(distinct) && distinct > 0 && distinct <= GAMES.bl3.offers.loot[1] ? distinct : undefined;
  const stats = normalizeStats(input.stats);
  const loot = game === 'bl3' && publicOffers.find(offer => offer.id === 'loot');
  const gearLimit = input.gearLimit;
  if (gearLimit !== undefined && (!loot || !optional.includes('loot') || input.buildLootOnly ||
      lootType !== 'unverified' || !Number.isSafeInteger(gearLimit) || gearLimit < 1 || gearLimit > Math.min(BL3_MAX_GEAR,loot.value)))
    throw new TypeError('Guest items require a customizable BL3 gear pool.');
  if (input.builds !== undefined && !loot) throw new TypeError('Only BL3 hosts offering loot may offer builds.');
  const builds = input.builds === undefined ? undefined : buildOffer(input.builds);
  let buildDefaults;
  if (input.buildDefaults !== undefined) {
    const defaults = input.buildDefaults;
    if (!loot || !exactFields(defaults, ['hunters', 'skills']) || typeof defaults.skills !== 'boolean' ||
        (builds && builds.skills !== defaults.skills) || !Array.isArray(defaults.hunters) ||
        !defaults.hunters.length || defaults.hunters.length > BUILD_HUNTERS.length ||
        new Set(defaults.hunters).size !== defaults.hunters.length ||
        !defaults.hunters.every(hunter => BUILD_HUNTERS.includes(hunter)))
      throw new TypeError('Invalid BL3 class build defaults.');
    buildDefaults = {hunters:[...defaults.hunters].sort(), skills:defaults.skills};
  }
  if (input.buildLootOnly !== undefined &&
      (input.buildLootOnly !== true || loot?.value !== 1 || adjustable.includes('loot')))
    throw new TypeError('A BL3 build-only offer must be a single non-adjustable loot selection.');
  const guaranteedCount = loot && Number.isSafeInteger(input.guaranteedCount) &&
    input.guaranteedCount > 0 && input.guaranteedCount <= loot.value ? input.guaranteedCount : undefined;
  const classMatching = loot && ['all', 'random'].includes(input.classMatching) ? input.classMatching : undefined;
  return { hostName, openSlots, lootType, offers: publicOffers, ...metadata, ...(adjustable.length ? { adjustable } : {}),
    ...(optional.length ? { optional } : {}), ...(distinctLootCount ? { distinctLootCount } : {}),
    ...(guaranteedCount ? { guaranteedCount } : {}), ...(classMatching ? { classMatching } : {}),
    ...(builds ? { builds } : {}), ...(input.buildLootOnly ? { buildLootOnly:true } : {}),
    ...(buildDefaults ? {buildDefaults} : {}), ...(gearLimit ? {gearLimit} : {}),
    ...(stats ? { stats } : {}) };
}

export function normalizeSkip(listing, skip) {
  if (!Array.isArray(skip) || skip.length === 0 || skip.length > (listing.optional?.length ?? 0) ||
      new Set(skip).size !== skip.length || skip.some(id => !listing.optional.includes(id))) {
    throw new TypeError('Choose one or more optional offers to skip.');
  }
  return [...skip].sort();
}

// Validate at submission, claim and desktop receipt. Never substitute host defaults for a bad target.
export function preferences(listing, skip, targets = {}, build = undefined, gear = undefined) {
  if (!Array.isArray(skip) || !targets || typeof targets !== 'object' || Array.isArray(targets))
    throw new TypeError('Invalid visit preferences.');
  const ids = skip.length ? normalizeSkip(listing, skip) : [];
  const choices = {};
  for (const id of Object.keys(targets).sort()) {
    const value = targets[id];
    if (id === 'myth_preset') {
      const offeredPreset = ttwMythOffer(listing);
      if (!offeredPreset || ids.includes(offeredPreset) || !TTW_MYTH_PRESETS.includes(value))
        throw new TypeError('Choose a supported Wonderlands Myth preset or skip the offered preset.');
      choices[id] = value;
      continue;
    }
    const max = listing.offers.find(offer => offer.id === id)?.value;
    if (!listing.adjustable?.includes(id) || ids.includes(id) || !Number.isSafeInteger(max) ||
        !Number.isSafeInteger(value) || value < 1 || value > max) throw new TypeError('Invalid visit amount.');
    choices[id] = value;
  }
  if (gear !== undefined) {
    if (build !== undefined || ids.includes('loot') || Object.hasOwn(choices,'loot'))
      throw new TypeError('Choose either a build, custom items, or host loot.');
    return {skip:ids, targets:choices, gear:listing.ttwVisits === TTW_VISITS
      ? verifyWonderlandsItems(gear,listing.ttwGearLimit) : checkGear(gear,listing.gearLimit)};
  }
  if (build === undefined) return { skip: ids, targets: choices };
  if (ids.includes('loot') || Object.hasOwn(choices, 'loot'))
    throw new TypeError('A build replaces the loot selection. Clear the custom loot amount or skip.');
  return { skip: ids, targets: choices, build:buildChoice(listing, build) };
}

export async function visitKey(session, displayName) {
  if (!SESSION_ID.test(session) || typeof displayName !== 'string' || !displayName ||
      displayName !== displayName.trim() || Array.from(displayName).length > 64 ||
      /[\p{Cc}\p{Cf}\p{Cs}]/u.test(displayName)) throw new TypeError('Enter the exact SHiFT display name.');
  const key = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${session}\n${displayName}`));
  return Array.from(new Uint8Array(key), byte => byte.toString(16).padStart(2, '0')).join('');
}
