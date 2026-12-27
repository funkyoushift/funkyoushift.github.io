# AFK Player for your own website

Both downloads run on your own website. Customize the layout, colors and wording. No approval, API key, account, backend, iframe or credit link is required.

## Install

1. Extract the ZIP. Upload the contents of `public/` together to a folder on any HTTPS website. Open its `index.html`. The page reads live listings and can submit a guest request immediately.
2. For the controller, edit `index.html`, `controller.css` and `controller.js`. For a custom interface, start with the SDK ZIP's level and gear picker in `example.js`. You can also import just `afk-player.js` if you only need the API client.
3. To try the package locally with Python installed, run the command below in the extracted folder. Visit `http://127.0.0.1:8000/`. Browser modules and hashing need an HTTP loopback address or HTTPS. The example uses the live service, so only submit when you intend to join.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

To upgrade from the snapshot version, back up your edits, update the whole `public/` folder once and reapply your changes. Future item catalog updates arrive automatically. Keep private files out of the public directory.

## Browse the loot catalog

Choose a host that accepts custom item codes and select **Browse loot catalog**. In the controller, open **Customize visit** first and keep loot enabled. The catalog starts at 100 items per page. Choose 25, 50, 100 or 200 without losing selections. Tap a preview for the full-size card. **Use codes** applies your choices to the form. Only the Send button submits a request.

Both downloads fetch [the live item catalog](https://www.funkyoushift.com/afk-lobbies/catalog.json) when a player opens the picker. Reopening checks for updates after five minutes. The picker keeps its current results while the player is browsing. Missing images can use [calculated previews](https://www.funkyoushift.com/afk-lobbies/calculated-cards.json) on demand. Preview images load from their original providers.

If the live catalog fails, the picker labels the last good copy in the tab or uses your bundled backup. It tries the feed again on the next open after one minute. Keep both JSON files in place. Your site hosts all scripts and controls. Only catalog data refreshes automatically.

To keep the picker in your own interface, retain the two dialogs in `index.html`, the `catalog.css` stylesheet, both JSON files and the three modules `afk-player.js`, `catalog-picker.js` and `loot-catalog.js` together. Call `openLootCatalog({codes, limits: row.limits, apply})` from `catalog-picker.js` on a button click. Pass an array of existing codes and an `apply(items)` callback to save the confirmed array. Pass the optional `quantity` when the player sets a loot quantity.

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
* If you use a Content Security Policy, allow your own origin and `https://msbt-community-library.screename53.workers.dev` in connect-src and img-src. Allow `https://www.funkyoushift.com` in connect-src for automatic catalog updates. For catalog images, also allow `https://save-editor.be`, `https://godroll.the-tacklebox.fish` and `https://cdn.prod.website-files.com` in img-src.

## Direct guest API

Send JSON to `POST https://msbt-community-library.screename53.workers.dev/afk/partners/requests` with `Content-Type: application/json`. The browser SDK does this for you. Send no cookies or authorization headers.

Pass `lobbyId` and `nameHash` with a nonempty `preferences` object, a host-offered `hunter` and `buildId` pair, or both. The hash is the lowercase hexadecimal SHA-256 of the UTF-8 bytes of `lobbyId + '\n' + shiftName.trim()`. Keep the exact case. Send no raw name, visitor ID or leaderboard settings.

Each site origin and each submitting IP address have a limit of six attempts per minute, including rejected choices. Clients without an Origin use their IP. A successful response contains `ok: true` and `expiresAt`. Check settings on HTTP 400, refresh expired listings on 404 and wait at least a minute on 429. Host controls and one-time pickup remain with the host.
