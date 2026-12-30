// A private queue per BL3 catalog. Only approved catalog fields cross into GitHub.
import { DurableObject } from "cloudflare:workers";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Review-Key",
  "Access-Control-Max-Age": "86400",
};

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control":"private, no-store",
      "X-Content-Type-Options":"nosniff", "Referrer-Policy":"no-referrer", ...CORS },
  });
}

function trim(value, max) {
  const text = String(value == null ? "" : value).trim();
  return max ? text.slice(0, max) : text;
}

const SERIAL_RE = /^BL3\([A-Za-z0-9+/=\-_]{8,}\)$/;
const TYPES = ["AR", "Pistol", "Shotgun", "SMG", "Sniper", "Heavy", "Grenade", "Shield", "Class Mod", "Artifact", "Other"];
const RARITIES = ["Common", "Uncommon", "Rare", "Epic", "Legendary"];

function validate(payload) {
  const errors = [];
  const name = trim(payload && payload.name, 120);
  const serial = trim(payload && payload.serial).replace(/\s+/g, "");
  const type = trim(payload && payload.type, 40);
  const rarity = trim(payload && payload.rarity, 40);
  const manufacturer = trim(payload && payload.manufacturer, 80);
  const notes = trim(payload && payload.notes, 2000);
  const submitter = trim(payload && payload.submitter, 80);
  const discord = trim(payload && payload.discord, 80);
  const imageUrl = trim(payload && payload.imageUrl, 500);
  if (!name) errors.push({ field: "name", message: "Item name is required." });
  if (!serial) errors.push({ field: "serial", message: "BL3 serial is required." });
  else if (!SERIAL_RE.test(serial)) errors.push({ field: "serial", message: "Serial must look like BL3(...) base64." });
  if (type && !TYPES.includes(type)) errors.push({ field: "type", message: "Unknown item type." });
  if (rarity && !RARITIES.includes(rarity)) errors.push({ field: "rarity", message: "Unknown rarity." });
  if (imageUrl && !/^https?:\/\//i.test(imageUrl)) {
    errors.push({ field: "imageUrl", message: "Image URL must start with http(s)://" });
  }
  return {
    ok: !errors.length,
    errors,
    value: { name, serial, type, rarity, manufacturer, notes, submitter, discord, imageUrl },
  };
}

function categoryFor(item) {
  if (["AR", "SMG", "Pistol", "Shotgun", "Sniper", "Heavy"].includes(item.type)) return "Weapons";
  if (item.type === "Grenade") return "Grenades";
  if (item.type === "Shield") return "Shields";
  if (item.type === "Class Mod") return "Class Mods";
  if (item.type === "Artifact") return "Artifacts";
  return "Other";
}

async function githubFile(env, path) {
  const res = await fetch(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}`,
    {
      redirect: "manual",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "funkyoushift-bl3-codes",
      },
    }
  );
  if (res.status === 404) return { sha: null, data: { ok: true, count: 0, items: [] } };
  if (!res.ok) throw new Error(`GitHub read failed (${res.status})`);
  const meta = await res.json();
  if (!meta.sha || !meta.content) throw new Error("Invalid catalog file.");
  const binary = atob(String(meta.content || "").replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  let text = new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
  const data = JSON.parse(text);
  if (!Array.isArray(data?.items)) throw new Error("Invalid catalog file.");
  return { sha: meta.sha, data };
}

async function publishCatalog(env, data, sha) {
  const path = env.COMMUNITY_PATH;
  if (path !== "codes/data/community.json" || path === env.SUBMISSIONS_PATH) throw new Error("Invalid catalog path.");
  data.count = (data.items || []).length;
  data.ok = true;
  const body = {
    message: "codes: publish approved community item",
    content: btoa(unescape(encodeURIComponent(JSON.stringify(data, null, 2) + "\n"))),
    sha: sha || undefined,
  };
  const res = await fetch(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}`,
    {
      method: "PUT", redirect: "manual",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "funkyoushift-bl3-codes",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );
  if (!res.ok) {
    const error = new Error("Catalog write failed.");
    error.declined = [400,401,403,404,409,422,429].includes(res.status);
    throw error;
  }
}

function reviewOk(req, env) {
  const key = req.headers.get("X-Review-Key") || "";
  return env.REVIEW_KEY && key && key === env.REVIEW_KEY;
}

// Return only the existing catalog schema. No queue state, credentials or Discord contact.
function publicItem(item) {
  return {
    id:item.id, name:item.name, serial:item.serial, type:item.type,
    category:item.category || categoryFor(item), rarity:item.rarity,
    manufacturer:item.manufacturer, notes:item.notes, submitter:item.submitter,
    discord:"", imageUrl:item.imageUrl || "", content:"", source:"community", url:"",
  };
}

async function withdrawalHash(id, key) {
  const input = new TextEncoder().encode(id + "\n" + key);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
}

const unknown = () => ({code:404,error:"Unknown submission or receipt."});
const busy = () => ({code:409,error:"Approval is in progress or awaiting confirmation. Refresh the queue."});
const timestamp = () => new Date().toISOString();

export class CodeReviewQueue extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.active = new Set();
    ctx.blockConcurrencyWhile(async () => {
      // A NULL payload denotes a local decision over a read-only historical record.
      this.sql.exec("CREATE TABLE IF NOT EXISTS queue (id TEXT PRIMARY KEY, payload TEXT, status TEXT NOT NULL, reviewed TEXT, receipt TEXT)");
    });
  }

  async scheduleCleanup() {
    if ((await this.ctx.storage.getAlarm()) === null)
      await this.ctx.storage.setAlarm(Date.now() + 86400000);
  }

  async alarm() {
    const before = new Date(Date.now() - 30 * 86400000).toISOString();
    // Never touch original public records, historical decision overlays, or pending work.
    this.sql.exec("DELETE FROM queue WHERE payload IS NOT NULL AND status IN ('approved','rejected') AND reviewed <= ?",before);
    if (this.sql.exec("SELECT count(*) AS n FROM queue WHERE payload IS NOT NULL AND reviewed IS NOT NULL").one().n)
      await this.ctx.storage.setAlarm(Date.now() + 86400000);
  }

  add(item, receipt) {
    this.sql.exec("INSERT INTO queue (id,payload,status,receipt) VALUES (?,?,'pending',?)",
      item.id, JSON.stringify(item), receipt);
    const pending = this.sql.exec("SELECT count(*) AS n FROM queue WHERE payload IS NOT NULL AND status IN ('pending','publishing')").one().n;
    return {id:item.id,pending};
  }

  withdraw(id, receipt) {
    const row = this.sql.exec("SELECT status FROM queue WHERE id=? AND receipt=?",id,receipt).toArray()[0];
    if (!row) return unknown();
    if (row.status !== "pending") return busy();
    this.sql.exec("DELETE FROM queue WHERE id=? AND receipt=? AND status='pending'",id,receipt);
    return {withdrawn:true};
  }

  // Legacy public rows remain unchanged. Merge private decisions only in the authenticated view.
  list(legacy) {
    const items = new Map(legacy.map(item => [item.id,item]));
    for (const row of this.sql.exec("SELECT id,payload,status,reviewed FROM queue ORDER BY rowid")) {
      const item = row.payload ? JSON.parse(row.payload) : items.get(row.id);
      if (!item) continue;
      item.status = row.status === "publishing" ? "pending" : row.status;
      if (row.status === "publishing") item.approvalPending = true;
      if (row.reviewed) item.reviewedAt = row.reviewed;
      items.set(row.id,item);
    }
    return {count:items.size,items:Array.from(items.values())};
  }

  async review(id, action) {
    // A retry after a lost network response must reconcile the same item before
    // letting another action claim it. Conditional GitHub writes protect other IDs.
    if (this.active.has(id)) return busy();
    this.active.add(id);
    try {
      const row = this.sql.exec("SELECT payload,status FROM queue WHERE id=?",id).toArray()[0];
      const item = row?.payload ? JSON.parse(row.payload)
        : (await githubFile(this.env,this.env.SUBMISSIONS_PATH)).data.items.find(entry=>entry.id===id);
      if (!item) return unknown();
      const status = row?.status ?? item.status;
      if (status === "approved" || status === "rejected") {
        if ((status === "approved") !== (action === "approve"))
          return {code:409,error:"This submission has already been reviewed."};
        return {item:{...item,status}};
      }
      if (!row) this.sql.exec("INSERT INTO queue (id,status) VALUES (?,'pending')",id);

      let catalogCount;
      const requested = action;
      if (action === "approve" || status === "publishing") {
        // Reserve synchronously before network I/O so withdrawal and publication cannot both win.
        this.sql.exec("UPDATE queue SET status='publishing' WHERE id=?",id);
        let attempted = false;
        try {
          const live = await githubFile(this.env,this.env.COMMUNITY_PATH);
          const rows = live.data.items;
          const published = publicItem(item);
          const index = rows.findIndex(entry=>entry.serial===published.serial);
          if (index >= 0) {
            // Do not invalidate existing catalog links when updating an approved code.
            published.id = rows[index].id || published.id;
            published.url = rows[index].url || published.url;
          }
          const matches = index >= 0 && Object.entries(published).every(([k,v])=>rows[index][k]===v);
          if (matches) action = "approve";
          else if (action === "approve") {
            if (index >= 0) rows[index] = {...rows[index],...published};
            else rows.push(published);
            rows.sort((a,b)=>a.name.localeCompare(b.name));
            attempted = true;
            await publishCatalog(this.env,live.data,live.sha);
          }
          catalogCount = rows.length;
        } catch (error) {
          // Free the receipt after a failed read or explicit refusal. A lost response
          // could still mean the PUT succeeded, so keep that approval reserved.
          if (status !== "publishing" && (!attempted || error.declined))
            this.sql.exec("UPDATE queue SET status='pending' WHERE id=?",id);
          throw error;
        }
      }
      const reviewedAt = timestamp();
      const outcome = action === "approve" ? "approved" : "rejected";
      // Schedule before committing. On a storage failure the reserved operation can be reconciled.
      if (row?.payload) {
        await this.scheduleCleanup();
        if (!this.sql.exec("SELECT id FROM queue WHERE id=?",id).toArray().length) return unknown();
      }
      const remaining = row?.payload ? JSON.stringify({...item,discord:""}) : null;
      this.sql.exec("UPDATE queue SET status=?, reviewed=?, receipt=NULL, payload=? WHERE id=?",outcome,reviewedAt,remaining,id);
      if (action !== requested) return {code:409,error:"Publication was already confirmed. Refresh the queue."};
      return {item:{...item,discord:"",status:outcome,reviewedAt},catalogCount};
    } finally {
      this.active.delete(id);
    }
  }
}

function result(data) {
  if (data.code) return json(data.code,{ok:false,error:data.error});
  return json(200,{ok:true,...data});
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      if (req.method === "GET" && (path.endsWith("/api") || path.endsWith("/api/health"))) {
        return json(200, {
          ok: true,
          service: "funkyoushift-bl3-codes",
          submit: "https://www.funkyoushift.com/codes/api/submit",
          configured: Boolean(env.CODE_QUEUE && env.GITHUB_TOKEN && env.REVIEW_KEY),
          privateQueue: Boolean(env.CODE_QUEUE),
        });
      }
      if (req.method === "GET" && path.endsWith("/api/schema")) {
        return json(200, {
          $id: "funkyou.bl3.item-code-submission",
          version: 1,
          endpoint: "https://www.funkyoushift.com/codes/api/submit",
        });
      }
      const list = req.method === "GET" && path.endsWith("/api/submissions");
      const review = req.method === "POST" && path.endsWith("/api/review");
      const submit = req.method === "POST" && path.endsWith("/api/submit");
      const withdraw = req.method === "POST" && path.endsWith("/api/withdraw");
      if (!(list || review || submit || withdraw)) return json(404,{ok:false,error:"Unknown API route."});
      if ((list || review) && !reviewOk(req,env))
        return json(403,{ok:false,error:"Review key required."});
      if (!env.CODE_QUEUE) return json(503,{ok:false,error:"Private review storage is unavailable. Try again later."});
      const queue = env.CODE_QUEUE.getByName([env.GITHUB_OWNER,env.GITHUB_REPO,env.COMMUNITY_PATH].join("/"));

      if (list) {
        let legacy = [], legacyUnavailable = false;
        try {
          legacy = (await githubFile(env,env.SUBMISSIONS_PATH)).data.items;
        } catch { legacyUnavailable = true; }
        return result({...await queue.list(legacy),privateQueue:true,legacyUnavailable});
      }
      let body;
      if (Number(req.headers.get("content-length"))>65536) return json(413,{ok:false,error:"Request too large."});
      try {
        const reader=req.body?.getReader();
        if (!reader) throw Error();
        const decoder=new TextDecoder("utf-8",{fatal:true});
        let bytes=0, raw="";
        while (true) {
          const {value,done}=await reader.read();
          if (done) break;
          bytes+=value.byteLength;
          if(bytes>65536){await reader.cancel();return json(413,{ok:false,error:"Request too large."});}
          raw+=decoder.decode(value,{stream:true});
        }
        body=JSON.parse(raw+decoder.decode());
      }
      catch { return json(400,{ok:false,error:"JSON body required."}); }
      if (submit) {
        const checked = validate(body);
        if (!checked.ok) return json(400,{ok:false,errors:checked.errors});
        const id = "sub-" + crypto.randomUUID().replace(/-/g,"").slice(0,16);
        const item = {id,...checked.value,category:categoryFor(checked.value),
          source:"community",status:"pending",submittedAt:timestamp()};
        const withdrawalKey = crypto.randomUUID()+crypto.randomUUID();
        const receipt = await queue.add(item,await withdrawalHash(id,withdrawalKey));
        return result({...receipt,privateQueue:true,withdrawalKey});
      }
      const id = trim(body?.id,100);
      if (!id) return json(400,{ok:false,error:"Submission ID required."});
      if (withdraw) {
        if (typeof body?.withdrawalKey !== "string" || body.withdrawalKey.length !== 72) return result(unknown());
        return result(await queue.withdraw(id,await withdrawalHash(id,body.withdrawalKey)));
      }
      if (!["approve","reject"].includes(body?.action))
        return json(400,{ok:false,error:"action must be approve or reject."});
      if (body.action === "approve" && !env.GITHUB_TOKEN)
        return json(503,{ok:false,error:"Publishing is unavailable."});
      return result(await queue.review(id,body.action));
    } catch {
      // Never echo a private row, upstream body, exception detail or token.
      return json(503,{ok:false,error:"The collector could not confirm this action. Refresh before retrying."});
    }
  },
};
