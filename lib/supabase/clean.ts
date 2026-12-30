// People copy settings from dashboards, and small slips are easy: a trailing slash, a "/rest/v1/" tail,
// quotes around the value, a missing "https://", a stray space. These helpers repair those slips.

// "https://abc.supabase.co/rest/v1/" -> "https://abc.supabase.co"
export function cleanSupabaseUrl(raw: string): string {
  let v = raw.trim().replace(/^["']+|["']+$/g, '').trim();
  if (v === '') return v;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    return new URL(v).origin; // keeps only scheme + domain, which is all Supabase needs
  } catch {
    return v;
  }
}

// Keys: remove spaces, line breaks and quotes around the value.
export function cleanSupabaseKey(raw: string): string {
  return raw.trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
}
