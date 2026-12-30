// Checks your .env.local WITHOUT showing any secret. Run it with:
//     node --env-file=.env.local scripts/check-env.mjs
// It prints what kind of key is in each place, never the key itself.

const pick = (...names) => {
  for (const n of names) if (process.env[n]) return { name: n, value: process.env[n].trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '') };
  return null;
};

function kindOf(value) {
  if (value.startsWith('sb_publishable_')) return 'public';
  if (value.startsWith('sb_secret_')) return 'secret';
  const parts = value.split('.');
  if (parts.length === 3) {
    try {
      const role = JSON.parse(Buffer.from(parts[1], 'base64url').toString()).role;
      if (role === 'anon') return 'public';
      if (role === 'service_role') return 'secret';
      return `role "${role}"`;
    } catch {
      /* not a readable key */
    }
  }
  return 'unrecognised';
}

let problems = 0;
const ok = (m) => console.log(`  OK    ${m}`);
const bad = (m) => {
  problems++;
  console.log(`  FIX   ${m}`);
};

console.log('\nChecking .env.local\n');

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!url) bad('NEXT_PUBLIC_SUPABASE_URL is missing.');
else {
  try {
    const u = new URL(/^https?:\/\//i.test(url.trim()) ? url.trim().replace(/^["']+|["']+$/g, '') : `https://${url.trim()}`);
    if (!u.hostname.endsWith('.supabase.co') && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') bad(`The URL host "${u.hostname}" does not look like a Supabase project (expected something.supabase.co).`);
    else ok(`URL host is ${u.hostname}`);
    if (u.pathname !== '/' && u.pathname !== '') bad(`The URL has extra text after the domain ("${u.pathname}"). It should end at .supabase.co`);
  } catch {
    bad('NEXT_PUBLIC_SUPABASE_URL is not a valid address.');
  }
}

const pub = pick('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
const sec = pick('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY');

if (!pub) bad('The public key (NEXT_PUBLIC_SUPABASE_ANON_KEY) is missing.');
else if (kindOf(pub.value) === 'public') ok(`${pub.name} holds a PUBLIC key, as it should.`);
else bad(`${pub.name} holds a ${kindOf(pub.value)} key. It must hold the PUBLIC key (called "anon" or "publishable").`);

if (!sec) bad('The secret key (SUPABASE_SERVICE_ROLE_KEY) is missing.');
else if (kindOf(sec.value) === 'secret') ok(`${sec.name} holds a SECRET key, as it should.`);
else bad(`${sec.name} holds a ${kindOf(sec.value)} key. It must hold the SECRET key (called "service_role" or "secret"). This is what causes "permission denied for table attempts".`);

if (pub && sec && pub.value === sec.value) bad('The public key and the secret key are the same text. They must be two different keys.');

console.log(problems === 0 ? '\nAll good. If you still get "permission denied", run supabase/fix-permissions.sql in the SQL Editor.\n' : `\n${problems} thing(s) to fix. After changing .env.local, stop and restart "npm run dev".\n`);
process.exit(problems === 0 ? 0 : 1);
