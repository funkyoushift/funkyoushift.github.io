// Node.js 22+. Run behind HTTPS. This process only serves the files listed below.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {parseEnv} from 'node:util';

const upstream = 'https://msbt-community-library.screename53.workers.dev';
const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/afk-player.js', ['afk-player.js', 'text/javascript']],
  ['/controller.js', ['controller.js', 'text/javascript']],
  ['/controller.css', ['controller.css', 'text/css']],
  ['/example.js', ['example.js', 'text/javascript']]
]);
let env = {};
try { env = parseEnv(await readFile(new URL('./.env', import.meta.url), 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const origin = process.env.AFK_ORIGIN ?? env.AFK_ORIGIN;
const key = process.env.AFK_KEY ?? env.AFK_KEY;
const configured = Boolean(origin && key);
if ((origin || key) && (!configured || !/^afkp_v1_[a-f0-9]{64}$/.test(key)
    || !origin.startsWith('https://') || origin.length > 300 || new URL(origin).origin !== origin)) {
  throw Error('Check AFK_ORIGIN and AFK_KEY. Run keygen.mjs for a new site.');
}
const proof = configured && createHash('sha256').update(key).digest('hex');
const maxBytes = 135168;
const fail = (status, message) => Object.assign(new Error(message), {httpStatus:status});

async function selection(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''))
    throw fail(415, 'Expected JSON.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    if ((size += chunk.length) > maxBytes) throw fail(413, 'Request too large.');
    chunks.push(chunk);
  }
  let data;
  try { data = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(Buffer.concat(chunks))); }
  catch { throw fail(400, 'Invalid JSON.'); }
  if (!data || typeof data !== 'object' || Object.keys(data).some(k =>
      !['lobbyId','nameHash','preferences','hunter','buildId'].includes(k)) ||
      !/^[0-9a-f]{32}$/.test(data.lobbyId) || !/^[0-9a-f]{64}$/.test(data.nameHash))
    throw fail(400, 'Use the AFK Player SDK to submit a selection.');
  return JSON.stringify(data);
}

async function relay(route, body) {
  // Never forward a browser-supplied destination, credential, cookie or IP header.
  const response = await fetch(upstream + '/afk/partners/' + route, {
    method:body ? 'POST' : 'GET', redirect:'error', signal:AbortSignal.timeout(12000),
    headers:{Authorization:'Bearer ' + key, 'X-AFK-Origin':origin,
      ...(body ? {'Content-Type':'application/json'} : {})},
    body
  });
  return {status:response.status, data:await response.json()};
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'; connect-src 'self' " + upstream + "; img-src 'self' " + upstream);
  function send(status, data, type = 'application/json') {
    res.writeHead(status, {'Content-Type':type + '; charset=utf-8'});
    res.end(type === 'application/json' ? JSON.stringify(data) : data);
  }
  try {
    const path = req.url;
    if (req.method === 'GET' && files.has(path)) {
      const [file, type] = files.get(path);
      return send(200, await readFile(new URL('./public/' + file, import.meta.url)), type);
    }
    if (req.method === 'GET' && path === '/.well-known/afk-player.txt' && configured)
      return send(200, proof + '\n', 'text/plain');
    if (req.method === 'GET' && path === '/api/afk/status') {
      if (!configured) return send(200, {ready:false});
      const {status, data} = await relay('status');
      return send(200, {ready:status === 200 && data.ready === true});
    }
    if (req.method === 'POST' && path === '/api/afk/requests') {
      if (!configured) throw fail(503, 'This site is in read-only mode.');
      if (req.headers.origin !== origin || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin'))
        throw fail(403, 'Submit from the approved site.');
      const {status, data} = await relay('requests', await selection(req));
      if (status === 200 && data.ok === true && Number.isSafeInteger(data.expiresAt))
        return send(200, {ok:true, expiresAt:data.expiresAt});
      return send(status >= 400 ? status : 502, {ok:false, message:data.message || 'Request unavailable.'});
    }
    throw fail(404, 'Not found.');
  } catch (error) {
    if (error.code === 'ENOENT') return send(404, {ok:false, message:'Not found.'});
    send(error.httpStatus || 502, {ok:false, message:error.httpStatus ? error.message : 'Unable to confirm the AFK response.'});
  }
});
server.listen(Number(process.env.PORT || 3000), process.env.HOST || '127.0.0.1', () => {
  console.log('AFK Player listening on port', server.address().port, configured ? '(configured)' : '(read-only)');
});
