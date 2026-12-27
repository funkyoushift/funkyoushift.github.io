import {createAfkClient} from './afk-player.js';
import {openLootCatalog, inspectCodes} from './catalog-picker.js';

const api = createAfkClient();
const el = id => document.getElementById(id);
const form = el('level-request');
const host = el('host');
const level = el('level');
const guest = el('guest');
const button = el('browseLoot');
const result = el('result');

async function showLobbies() {
  const {lobbies} = await api.lobbies();
  const rows = lobbies.filter(row => row.expiresAt > Date.now());
  const eligible = rows.filter(row => row.lobbyId && (row.limits?.level > 0 || row.limits?.serials));
  let selected, codes = [], timer;

  function setCodes(items) {
    codes = items;
    el('itemCount').textContent = codes.length + (codes.length === 1 ? ' item selected' : ' items selected');
    el('clearGear').hidden = !codes.length;
  }
  el('clearGear').onclick = () => setCodes([]);
  host.onchange = () => {
    const row = eligible.find(row => row.lobbyId === host.value && row.expiresAt > Date.now());
    if (row !== selected) {
      el('lootCatalog')?.close();
      selected = row;
      level.value = result.textContent = '';
      setCodes([]);
    }
    level.max = row?.limits.level ?? 0;
    el('levelChoice').hidden = level.disabled = !(row?.limits.level > 0);
    el('gear').hidden = !row?.limits.serials;
  };
  button.onclick = () => {
    const row = selected;
    if (!row?.limits.serials || row.expiresAt <= Date.now()) return render();
    try {
      openLootCatalog({codes, limits:row.limits, apply(items) {
        if (selected === row && row.expiresAt > Date.now()) setCodes(items);
      }});
    } catch (error) { result.textContent = error.message; }
  };

  function render() {
    clearTimeout(timer);
    const now = Date.now();
    const current = host.value;
    const active = rows.filter(row => row.expiresAt > now);
    el('hosts').replaceChildren(...active.map(row => {
      const li = document.createElement('li');
      li.textContent = row.hostName;
      return li;
    }));
    host.replaceChildren(...eligible.filter(row => row.expiresAt > now)
      .map(row => new Option(row.hostName, row.lobbyId)));
    if (current) host.value = current;
    form.hidden = !host.options.length;
    el('status').textContent = !active.length ? 'No current listings. Reload to check again.'
      : !host.options.length ? 'No current host offers level or item selection.' : 'Choose a host below.';
    host.onchange();
    const expiry = Math.min(...active.map(row => row.expiresAt));
    if (active.length) timer = setTimeout(render, Math.max(1, expiry - Date.now()));
  }
  form.onsubmit = async event => {
    event.preventDefault();
    const row = selected;
    if (!row || row.expiresAt <= Date.now()) return render();
    const choices = el('choices');
    if (choices.disabled) return;
    const preferences = {};
    if (!level.disabled && level.value !== '') preferences.level = level.valueAsNumber;
    if (codes.length) {
      const {error} = inspectCodes(codes, row.limits);
      if (error) { result.textContent = error; return; }
      preferences.serials = codes;
      if (codes.length <= row.limits.loot) preferences.loot = codes.length;
    }
    if (!Object.keys(preferences).length) {
      result.textContent = 'Choose at least one available setting before sending.';
      return;
    }
    choices.disabled = true;
    try {
      const receipt = await api.submit({lobbyId:row.lobbyId, shiftName:guest.value, preferences});
      if (selected !== row) return;
      result.textContent = 'Join ' + row.hostName + ' before ' + new Date(receipt.expiresAt).toLocaleTimeString() + '.';
      guest.value = '';
    } catch (error) { if (selected === row) result.textContent = error.message; }
    finally { choices.disabled = false; }
  };
  render();
}
showLobbies().catch(() => { el('status').textContent = 'Lobby list unavailable. Try again later.'; });
