import {createHash, randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';

const origin = process.argv[2];
let site;
try { site = new URL(origin); } catch {}
if (!site || site.protocol !== 'https:' || origin !== site.origin || origin.length > 300) {
  console.error('Use your exact HTTPS origin, e.g. node keygen.mjs https://example.org');
  process.exit(1);
}
const secret = 'afkp_v1_' + randomBytes(32).toString('hex');
const fingerprint = createHash('sha256').update(secret).digest('hex');
try {
  writeFileSync(new URL('./.env', import.meta.url),
    'AFK_ORIGIN=' + origin + '\nAFK_KEY=' + secret + '\n', {flag:'wx', mode:0o600});
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Keeping your existing .env. Move it to secure storage before making a replacement.' : 'Could not save .env.');
  process.exit(1);
}
console.log('Keep .env private. Restart the server. Share only the following two lines for approval.');
console.log(origin);
console.log(fingerprint);
