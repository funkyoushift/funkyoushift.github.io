# AFK Player for your own website

Both packages run on your domain. You can change the layout, colors and wording. No iframe, public credit, link back or player login is required.

## Try it locally

1. Extract the ZIP into a **private project folder**. Install Node.js 22 or newer. No npm packages are needed.
2. From that folder run `node server.mjs` and open `http://127.0.0.1:3000/`. This reads live listings. Requests stay off until the site is approved.
3. The controller ZIP has a full interface in `public/index.html`, `controller.css` and `controller.js`. The SDK ZIP includes a small level picker in `public/example.js`. Both use the same `public/afk-player.js`.

## Enable requests on your domain

1. Choose a dedicated HTTPS origin, e.g. `https://lobbies.example.org`. Include a nonstandard port if needed. Omit the path and trailing slash.
2. In the private project folder run `node keygen.mjs https://lobbies.example.org` once using your real origin. The command creates a private `.env` next to the server. Keep it out of Git, web roots, chats, screenshots and browser code. On a managed host you can supply `AFK_ORIGIN` and `AFK_KEY` as server environment variables instead. Keep a secure backup.
3. Restart `node server.mjs` behind your HTTPS reverse proxy. The default listener is 127.0.0.1 on port 3000. Set `HOST` and `PORT` for your hosting environment. Proxy the whole origin to this server for the included UI. For an existing site, serve only the contents of `public/` and proxy `/api/afk/status`, `/api/afk/requests` and `/.well-known/afk-player.txt` to the server on that same origin. Preserve the browser's Origin header. Keep the generated .env file outside the public directory.
4. Check that `https://lobbies.example.org/.well-known/afk-player.txt` shows the 64-character public fingerprint. Send **only your HTTPS origin and fingerprint** to the AFK administrator through [Funk’s Trading Hub](https://discord.gg/funksbth) for approval. Never send the private key. Each site needs its own key.
5. After approval, `/api/afk/status` returns `{"ready":true}`. Reload your page. Requests are limited to six attempts per minute per site and per submitting server IP. If a key is exposed, ask for immediate revocation and replace it with a fresh key and fingerprint.

## Use the SDK in your own interface

For public listings alone, copy `public/afk-player.js` to your static site and import it from a browser module. No key or server setup is needed to read the public data.

```js
import {createAfkClient} from './afk-player.js';
const api = createAfkClient();
const {lobbies} = await api.lobbies();
const open = lobbies.filter(row => row.expiresAt > Date.now());

// Run this only after a player chooses a host and clicks Send.
async function setLevel(row, shiftName, level) {
  if (!row.lobbyId || row.expiresAt <= Date.now() || !row.limits?.level ||
      !Number.isInteger(level) || level < 0 || level > row.limits.level) {
    throw Error('Choose an available host and level.');
  }
  return api.submit({lobbyId:row.lobbyId, shiftName, preferences:{level}});
}
```

* Render host and item text with `textContent`. Hide expired listings. Refresh at most every 45 seconds with hosts, or 90 seconds without hosts. Distinguish failed reads from an empty list. Back off on HTTP 429. Never automatically retry a submission.
* Check the selected row's `limits`. Omit fields to keep host defaults. Use integer 0 to skip a boost, 1 or more for `item_level`, and booleans for `sdu` or `cosmetics`. Only submit settings that host allows. The optional `serial_chars` describes the maximum code length. Preserve the case, order and duplicates in `preferences.serials`. A loot quantity of zero excludes item codes, builds and item level.
* For a selectable build, call `await api.builds(row.lobbyId)` on demand. Choose from `builds[hunter]` and pass the exact `hunter` and `buildId` to `submit`. Supply preferences, a build, or both. For host loot use `await api.lootPreview(row.lootPreview.previewId, 0)` when advertised. Pages start at zero. Use `api.lootCardUrl(previewId, card.serialHash, card.contentHash)` for an existing generated card.
* When the host accepts item codes, use `await api.communityBuilds('Vex')` to list published gear for a hunter. Pass the selected result to `await api.communityCodes(build)` to verify the current folder and obtain its ordered codes for `preferences.serials`. Check host limits before adding the gear.
* The SDK hashes the trimmed, case-sensitive SHiFT name in the browser for this lobby. Do not log the name or add analytics to the input. The hash matches a request to a guest and cannot verify their identity. The latest selection can be claimed once for five minutes. A receipt confirms acceptance. The player still needs to join in game before `expiresAt` (Unix milliseconds).
* Public reads use `https://msbt-community-library.screename53.workers.dev`. Allow it in your site's connect-src and img-src if you set a Content Security Policy. The SDK only posts to your own `/api/afk/requests`. The supplied server handles authentication. Keep it behind your site's usual abuse controls.
