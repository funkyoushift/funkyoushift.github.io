// The website checks the same WL envelope used by gear-item-card.js. Native
// acceptance, short-footer repair and recipient verification stay on the host.
export const TTW_VISITS = 2;
export const TTW_AMOUNTS = ['level','gold','moon_orbs','lost_souls','skeleton_keys','myth','myth_rank','myth_hero','loot'];
const mythPresets = {
  myth_gzo_legit: ['Ynot / GZO Max legit Myth · 2,400-point preset', true],
  myth_gzo_modded: ['Ynot / GZO Modded Myth · 5,910-point preset', true],
  myth_gzo_crazy: ['Ynot / GZO Crazy modded Myth · 21,100,089-point preset', true]
};
export const TTW_MYTH_PRESETS = Object.freeze(Object.keys(mythPresets));
export const TTW_EXTRA = {
  class_earned: ['Level 40 and spend available skill points', true],
  hero_max: ['Max Hero stats (Modded) · Hero Points may go negative', true],
  myth_rank: ['Myth Rank target (XP only)', 2_147_483_647],
  skeleton_keys: ['Skeleton Keys', 2_147_483_647],
  myth_hero: ['Hero via Myth · minimum per Hero node (six nodes)', 4_947_015],
  ...mythPresets
};

const table = Array.from({length:256}, (_, index) => {
  let crc = index;
  for (let i=0;i<8;i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  return crc;
});

function validEnvelope(raw) {
  if (raw.length < 15 || raw[0] !== 5) return false;
  const seed = new DataView(raw.buffer).getInt32(1);
  const payload = new Uint8Array(raw.length - 5);
  const rotation = (seed & 31) % payload.length;
  let state = BigInt((seed >> 5) >>> 0);
  for (let i=0;i<payload.length;i++) {
    if (seed) state = (state * 0x10a860c1n) % 0xfffffffbn;
    payload[(i+rotation)%payload.length] = raw[i+5] ^ Number(state & 255n);
  }
  let crc = -1;
  for (let i=0;i<raw.length;i++) {
    const byte = i<5 ? raw[i] : i<7 ? 255 : payload[i-5];
    crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
  }
  crc = ~crc;
  return ((crc ^ (crc >>> 16)) & 65535) === ((payload[0] << 8) | payload[1]);
}

export function verifyWonderlandsItems(gear, limit) {
  if (!Number.isSafeInteger(limit) || limit < 1 || !Array.isArray(gear) || !gear.length || gear.length > limit)
    throw new TypeError('Choose items within this host’s advertised gear count.');
  // Repeated entries are intentional copies in Wonderlands.
  return Array.from(gear, (code,i) => {
    const match = typeof code === 'string' && code.length <= 4096 && /^WL\(([A-Za-z0-9+/]+={0,2})\)$/u.exec(code);
    if (match && match[1].length % 4 === 0) {
      const decoded = atob(match[1]);
      if (btoa(decoded) === match[1] && validEnvelope(Uint8Array.from(decoded, c=>c.charCodeAt(0)))) return code;
    }
    throw new TypeError('Check the Wonderlands code on line ' + (i+1) + '.');
  });
}

export function ttwMythOffer({ttwVisits, ttwMythChoice, offers, optional}) {
  if (ttwVisits !== TTW_VISITS || ttwMythChoice !== true) return undefined;
  const presets = offers.filter(({id}) => TTW_MYTH_PRESETS.includes(id));
  const offer = presets[0];
  if (presets.length === 1 && offer.value === true && optional?.includes(offer.id)) return offer.id;
}

// These fields never appear on BL3 or an older Wonderlands listing.
export function ttwMetadata(game, input, offers, optional) {
  const {ttwVisits, ttwGearLimit, ttwMythChoice} = input;
  if (ttwVisits === undefined && ttwGearLimit === undefined && ttwMythChoice === undefined) {
    if (game === 'ttw' && offers.some(o => Object.hasOwn(TTW_EXTRA, o.id)))
      throw new TypeError('Use the current Wonderlands visit protocol for this profile.');
    return {};
  }
  if (game !== 'ttw' || ttwVisits !== TTW_VISITS)
    throw new TypeError('Unsupported Wonderlands visit protocol.');
  if (offers.some(({id}) => (id === 'myth_hero' || TTW_MYTH_PRESETS.includes(id)) && !optional.includes(id)))
    throw new TypeError('Myth preset and Hero via Myth offers must be skippable.');
  const metadata = {ttwVisits};
  if (ttwMythChoice !== undefined) {
    if (!ttwMythOffer({ttwVisits,ttwMythChoice,offers,optional}))
      throw new TypeError('Myth preset selection requires one optional GZO preset offer.');
    metadata.ttwMythChoice = true;
  }
  if (ttwGearLimit === undefined) return metadata;
  const draw = offers.find(o => o.id === 'loot')?.value;
  if (!Number.isSafeInteger(draw) || !Number.isSafeInteger(ttwGearLimit) || ttwGearLimit < 1 ||
      ttwGearLimit > draw || !optional.includes('loot') || input.lootType !== 'unverified')
    throw new TypeError('Guest items require an optional Wonderlands item list.');
  return {...metadata,ttwGearLimit};
}
