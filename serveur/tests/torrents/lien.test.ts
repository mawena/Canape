import { describe, expect, it } from 'vitest';
import { sourceDepuisLien } from '../../src/modules/mediatheque/torrents/lien.ts';

describe('sourceDepuisLien', () => {
  it('refuse les adresses internes et les schémas non http', async () => {
    await expect(sourceDepuisLien('http://127.0.0.1:9696/x')).rejects.toThrow();
    await expect(sourceDepuisLien('file:///etc/passwd')).rejects.toThrow();
  });
  it('suit une redirection vers un magnet', async () => {
    const h = '0123456789abcdef0123456789abcdef01234567';
    const f = (async () => new Response(null, { status: 302, headers: { location: `magnet:?xt=urn:btih:${h}&dn=Test` } })) as unknown as typeof fetch;
    const s = await sourceDepuisLien('https://example.com/a', f);
    expect('magnet' in s && s.infoHash).toBe(h);
  });
  it('refuse un contenu qui n’est pas un .torrent', async () => {
    const f = (async () => new Response('<html>')) as unknown as typeof fetch;
    await expect(sourceDepuisLien('https://example.com/a', f)).rejects.toThrow();
  });
});
