# AFK Player for your own website

Both downloads run on your own website. Customize the layout, colors and wording. No approval, API key, account, backend, iframe or credit link is required.

## Install

1. Extract the ZIP. Upload the contents of `public/` together to a folder on any HTTPS website. Open its `index.html`. The page reads live listings and can submit a guest request immediately.
2. For the controller, edit `index.html`, `controller.css` and `controller.js`. For a custom interface, use the SDK ZIP's level picker in `example.js` or import just `afk-player.js` from your own browser module.
3. To try the package locally with Python installed, run the command below in the extracted folder. Visit `http://127.0.0.1:8000/`. Browser modules and hashing need an HTTP loopback address or HTTPS. The example uses the live service, so only submit when you intend to join.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

If you used the first release, replace the old public files with the new ones. The separate proxy and private configuration can be retired. Keep private files out of the public directory.

## Use the SDK in your own interface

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
* Allow `https://msbt-community-library.screename53.workers.dev` in your site's connect-src and img-src if you set a Content Security Policy.

## Direct guest API

Send JSON to `POST https://msbt-community-library.screename53.workers.dev/afk/partners/requests` with `Content-Type: application/json`. The browser SDK does this for you. Send no cookies or authorization headers.

Pass `lobbyId` and `nameHash` with a nonempty `preferences` object, a host-offered `hunter` and `buildId` pair, or both. The hash is the lowercase hexadecimal SHA-256 of the UTF-8 bytes of `lobbyId + '\n' + shiftName.trim()`. Keep the exact case. Send no raw name, visitor ID or leaderboard settings.

Each site origin and each submitting IP address have a limit of six attempts per minute, including rejected choices. Clients without an Origin use their IP. A successful response contains `ok: true` and `expiresAt`. Check settings on HTTP 400, refresh expired listings on 404 and wait at least a minute on 429. Host controls and one-time pickup remain with the host.
