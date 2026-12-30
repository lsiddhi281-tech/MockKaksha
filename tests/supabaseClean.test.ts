import { describe, expect, it } from 'vitest';
import { cleanSupabaseKey, cleanSupabaseUrl } from '../lib/supabase/clean';

describe('cleanSupabaseUrl', () => {
  const good = 'https://abcdxyz.supabase.co';
  it('leaves a correct address alone', () => expect(cleanSupabaseUrl(good)).toBe(good));
  it('removes a trailing slash', () => expect(cleanSupabaseUrl(`${good}/`)).toBe(good));
  it('removes the /rest/v1 tail that the Data API page shows', () => {
    expect(cleanSupabaseUrl(`${good}/rest/v1`)).toBe(good);
    expect(cleanSupabaseUrl(`${good}/rest/v1/`)).toBe(good);
    expect(cleanSupabaseUrl(`${good}/auth/v1`)).toBe(good);
  });
  it('removes quotes and spaces', () => {
    expect(cleanSupabaseUrl(`"${good}"`)).toBe(good);
    expect(cleanSupabaseUrl(`'${good}/' `)).toBe(good);
    expect(cleanSupabaseUrl(`  ${good}\n`)).toBe(good);
  });
  it('adds https when it is missing', () => expect(cleanSupabaseUrl('abcdxyz.supabase.co')).toBe(good));
  it('keeps http for a local Supabase', () => expect(cleanSupabaseUrl('http://127.0.0.1:54321/')).toBe('http://127.0.0.1:54321'));
  it('does not crash on empty or nonsense input', () => {
    expect(cleanSupabaseUrl('')).toBe('');
    expect(typeof cleanSupabaseUrl('not a url at all')).toBe('string');
  });
});

describe('cleanSupabaseKey', () => {
  it('leaves a key alone', () => expect(cleanSupabaseKey('eyJabc.def-ghi_jkl')).toBe('eyJabc.def-ghi_jkl'));
  it('removes quotes, spaces and line breaks', () => {
    expect(cleanSupabaseKey('"eyJabc.def"')).toBe('eyJabc.def');
    expect(cleanSupabaseKey('  eyJabc.def \r\n')).toBe('eyJabc.def');
    expect(cleanSupabaseKey('eyJabc\n.def')).toBe('eyJabc.def');
  });
});
