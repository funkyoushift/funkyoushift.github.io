/** AFK Player browser SDK. Serve this ES module on HTTPS or localhost. */
const base = 'https://msbt-community-library.screename53.workers.dev/afk/';
const hunters = new Set(['Amon', 'C4SH', 'Harlowe', 'Loveless', 'Rafa', 'Vex']);
const quantities = new Set(['level', 'spec', 'cash', 'eridium', 'keys', 'vault_levels', 'mayhem', 'uvhm', 'loot', 'item_level']);
const buildPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const serialPattern = /^@U[0-9A-Za-z!#$%&()*+\-;<=>?@^_\x60{/}~]+$/;
const encoder = new TextEncoder();

function hexId(value, length = 32) {
  if (typeof value !== 'string' || value.length !== length || !/^[0-9a-f]+$/.test(value)) {
    throw new Error('Invalid lobby, preview or card ID.');
  }
  return value;
}

function record(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Only copy known primitives. Never forward form objects, arbitrary metadata or consent fields.
function preferencesForHost(input) {
  if (!record(input) || !Object.keys(input).length) throw new Error('Choose at least one setting.');
  const result = {};
  for (const [key, value] of Object.entries(input)) {
    if (quantities.has(key) && Number.isSafeInteger(value) && value >= (key === 'item_level' ? 1 : 0)) {
      result[key] = value;
    } else if ((key === 'sdu' || key === 'cosmetics') && typeof value === 'boolean') {
      result[key] = value;
    } else if (key === 'serials' && Array.isArray(value) && value.length) {
      result.serials = [];
      let bytes = 1;
      for (const code of value) {
        if (typeof code !== 'string' || !serialPattern.test(code)) throw new Error('Use complete @U item codes.');
        bytes += code.length + 3; // Encoded items are ASCII and need no JSON escaping.
        if (bytes > 131072) throw new Error('The item list exceeds 128 KiB.');
        result.serials.push(code);
      }
    } else {
      throw new Error('Unsupported AFK setting or value.');
    }
  }
  return result;
}

async function guestBody(input) {
  const fields = ['lobbyId', 'shiftName', 'preferences', 'hunter', 'buildId'];
  if (!record(input) || Object.keys(input).some(key => !fields.includes(key))) {
    throw new Error('Unexpected AFK request fields.');
  }
  const {lobbyId, shiftName, preferences, hunter, buildId} = input;
  const body = {lobbyId: hexId(lobbyId)};
  if (typeof shiftName !== 'string' || !shiftName.trim()) throw new Error('Enter your exact SHiFT display name.');
  if (hunter !== undefined || buildId !== undefined) {
    if (!hunters.has(hunter) || typeof buildId !== 'string' || !buildPattern.test(buildId)) {
      throw new Error('Choose a hunter and a build offered by this lobby.');
    }
    body.hunter = hunter;
    body.buildId = buildId;
  }
  if (preferences !== undefined) body.preferences = preferencesForHost(preferences);
  if (!body.preferences && !body.buildId) throw new Error('Choose a setting or a build.');
  if (!globalThis.crypto?.subtle) throw new Error('Open this page on HTTPS or localhost to submit a request.');
  const bytes = encoder.encode(lobbyId + '\n' + shiftName.trim());
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  body.nameHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return JSON.stringify(body);
}

/**
 * Create a browser client. The optional fetchImpl lets tests supply fixture responses.
 * Public reads need no key. Submit through the included same-origin server only.
 * Lobby methods return the complete JSON response or throw an Error.
 * Use error.status for HTTP failures. A network failure can leave delivery uncertain.
 *
 * @param {{fetchImpl?: typeof fetch}} [options]
 */
export function createAfkClient({fetchImpl = (...args) => globalThis.fetch(...args)} = {}) {
  async function request(path, body, root = base) {
    const response = await fetchImpl(body ? '/api/afk/requests' : root + path, {
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      ...(globalThis.AbortSignal?.timeout ? {signal: AbortSignal.timeout(20000)} : {}),
      ...(body
        ? {method: 'POST', mode: 'same-origin', referrerPolicy: 'strict-origin',
           headers: {'Content-Type': 'application/json'}, body}
        : {method: 'GET', mode: 'cors', referrerPolicy: 'no-referrer'})
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || data?.ok !== true) {
      const error = new Error(typeof data?.message === 'string' && data.message
        ? data.message : 'Unable to confirm the AFK response (HTTP ' + response.status + ').');
      error.status = response.status;
      throw error;
    }
    return data;
  }

  const folders = path => request(path, undefined, new URL('/api/v1/folders', base).href);
  return {
    /** Approved community gear by hunter. For hosts that accept item codes. */
    async communityBuilds(hunter) {
      if (!hunters.has(hunter)) throw new Error('Choose a hunter.');
      let offset = 0;
      const builds = [];
      do {
        const page = await folders('?hunter=' + encodeURIComponent(hunter) + '&limit=100&offset=' + offset);
        for (const row of page.folders) {
          if (row.status !== 'approved' || row.oversized_count || !buildPattern.test(row.id) ||
              row.build?.hunter !== hunter || !Number.isSafeInteger(row.item_count) || row.item_count < 1) continue;
          const label = row.build.name || row.title;
          const author = row.build.authors?.join(', ') || row.creator;
          builds.push({hunter, id:row.id, digest:hexId(row.digest,64), count:row.item_count,
            label:author ? label + ' · ' + author : label});
        }
        if (page.next != null && (!Number.isSafeInteger(page.next) || page.next <= offset || page.next > 100000))
          throw new Error('Invalid community build page.');
        offset = page.next;
      } while (offset != null);
      return builds;
    },

    /** Returns item codes in their original order after checking the current folder. */
    async communityCodes(build) {
      if (!buildPattern.test(build?.id) || !hunters.has(build.hunter)) throw new Error('Choose a build.');
      const data = await folders('/' + build.id);
      if (data.status !== 'approved' || data.id !== build.id || data.oversized_count ||
          data.build?.hunter !== build.hunter || data.digest !== build.digest ||
          data.item_count !== build.count || !Array.isArray(data.folder?.items) || data.folder.items.length !== build.count)
        throw new Error('This build changed. Reload the list.');
      const bytes = encoder.encode(JSON.stringify(data.folder));
      const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      const digest = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2,'0')).join('');
      if (digest !== build.digest) throw new Error('Community build integrity check failed.');
      return preferencesForHost({serials:data.folder.items.map(item => item.serial)}).serials;
    },

    /** Lists current hosts. Some lobbies only advertise offers and have no lobbyId. */
    lobbies() {
      return request('lobbies');
    },

    /** Returns selectable builds grouped by hunter, using the listing's lobbyId. */
    async builds(lobbyId) {
      return request('builds?lobby=' + hexId(lobbyId));
    },

    /** Pass listing.lootPreview.previewId. Pages start at zero. */
    async lootPreview(previewId, page = 0) {
      if (!Number.isSafeInteger(page) || page < 0 || page > 999999999) throw new Error('Invalid loot page.');
      return request('loot-preview?lobby=' + hexId(previewId) + '&page=' + page);
    },

    /** Returns an image URL for an item's existing generatedCard, without requesting generation. */
    lootCardUrl(previewId, serialHash, contentHash) {
      return base + 'loot-card?lobby=' + hexId(previewId) + '&serial=' + hexId(serialHash, 64)
        + '&v=' + hexId(contentHash, 64);
    },

    /**
     * Call once per explicit request. The browser hashes the trimmed, case-sensitive
     * SHiFT name with this lobby's ID. Only the digest goes to the server.
     * Use the listing's limits. Omit defaults and keep explicit zero and false values.
     * Pass preferences, an offered hunter/buildId pair, or both.
     * @param {{lobbyId:string, shiftName:string, preferences?:Record<string,number|boolean|string[]>, hunter?:string, buildId?:string}} selection
     * @returns {Promise<{ok:true,expiresAt:number}>} Join before expiresAt (Unix milliseconds).
     */
    async submit(selection) {
      return request('requests', await guestBody(selection));
    }
  };
}
