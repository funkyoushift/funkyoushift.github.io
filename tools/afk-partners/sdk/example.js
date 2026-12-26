import {createAfkClient} from './afk-player.js';

const api = createAfkClient();
const el = id => document.getElementById(id);
const form = el('level-request');
const host = el('host');
const level = el('level');
const guest = el('guest');

async function showLobbies() {
  const {lobbies} = await api.lobbies();
  const rows = lobbies.filter(row => row.expiresAt > Date.now());
  const eligible = rows.filter(row => row.lobbyId && row.limits?.level > 0);
  const ready = await fetch('/api/afk/status').then(r => r.json()).then(r => r.ready === true).catch(() => false);

  function render() {
    const current = host.value;
    const active = rows.filter(row => row.expiresAt > Date.now());
    el('hosts').replaceChildren(...active.map(row => {
      const li = document.createElement('li');
      li.textContent = row.hostName;
      return li;
    }));
    host.replaceChildren(...eligible.filter(row => row.expiresAt > Date.now())
      .map(row => new Option(row.hostName, row.lobbyId)));
    if (current) host.value = current;
    form.hidden = !ready || !host.options.length;
    el('status').textContent = !active.length ? 'No current listings. Reload to check again.'
      : !ready ? 'Read-only preview. See README.md to enable requests.'
      : !host.options.length ? 'No current host offers level selection.' : 'Choose a host and level below.';
    host.onchange();
    const expiry = Math.min(...active.map(row => row.expiresAt));
    if (active.length) setTimeout(render, Math.max(1, expiry - Date.now()));
  }
  const chosen = () => eligible.find(row => row.lobbyId === host.value);
  host.onchange = () => { level.max = chosen()?.limits.level ?? 0; };
  form.onsubmit = async event => {
    event.preventDefault();
    const row = chosen();
    if (!row || row.expiresAt <= Date.now()) return render();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
      const receipt = await api.submit({lobbyId:row.lobbyId, shiftName:guest.value,
        preferences:{level:level.valueAsNumber}});
      el('result').textContent = 'Join ' + row.hostName + ' before ' + new Date(receipt.expiresAt).toLocaleTimeString() + '.';
      guest.value = '';
    } catch (error) { el('result').textContent = error.message; }
    finally { button.disabled = false; }
  };
  render();
}
showLobbies().catch(() => { el('status').textContent = 'Lobby list unavailable. Try again later.'; });
