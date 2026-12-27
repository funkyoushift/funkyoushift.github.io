import {validItemCode} from './afk-player.js';
import {browse} from './loot-catalog.js';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function charLimit(limits) {
  const n = limits.serial_chars;
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, 131068) : 1024;
}

// Use the same budget in the dialog, the controller's text field and the example.
export function inspectCodes(codes, limits, quantity) {
  const cap = limits.serials === 'unlimited' ? Infinity : limits.serials || 0;
  const max = Number.isInteger(quantity) ? Math.min(cap, quantity) : cap;
  const bytes = codes.length ? new TextEncoder().encode(JSON.stringify(codes)).length : 0;
  const usage = codes.length + (Number.isFinite(max) ? ' / ' + max : '') + ' codes · ' +
    bytes.toLocaleString() + ' / 131,072 bytes';
  let error = '';
  if (codes.length > max) error = 'Remove codes or increase the loot quantity.';
  else if (bytes > 131072) error = 'The code list exceeds 128 KiB.';
  else if (codes.some(code => code.length > charLimit(limits))) error = 'A code exceeds this host’s character limit.';
  else if (codes.some(code => !validItemCode(code))) error = 'Use one complete @U item code per line.';
  return {error, usage};
}

// browse edits its working list. Cancel must leave the original choices alone.
export function openLootCatalog({codes, limits, quantity, apply}) {
  if (!limits.serials || quantity === 0 || document.getElementById('lootCatalog').open) return;
  browse({
    liveBase: 'https://www.funkyoushift.com/afk-lobbies/',
    codes: [...codes], serialLimit: charLimit(limits), validCode: validItemCode, element, apply,
    inspectCodes: items => inspectCodes(items, limits, quantity)
  });
}
