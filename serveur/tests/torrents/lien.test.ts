import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sourceDepuisLien } from '../../src/modules/mediatheque/torrents/lien.ts';

test('lien : refuse les adresses internes et les schémas non http', async () => {
  await assert.rejects(sourceDepuisLien('http://127.0.0.1:9696/x'));
  await assert.rejects(sourceDepuisLien('file:///etc/passwd'));
});

test('lien : suit une redirection vers un magnet', async () => {
  const h = '0123456789abcdef0123456789abcdef01234567';
  const f = (async () => new Response(null, { status: 302, headers: { location: `magnet:?xt=urn:btih:${h}&dn=Test` } })) as unknown as typeof fetch;
  const s = await sourceDepuisLien('https://example.com/a', f);
  assert.equal('magnet' in s && s.infoHash, h);
});

test('lien : refuse un contenu qui n’est pas un .torrent', async () => {
  const f = (async () => new Response('<html>')) as unknown as typeof fetch;
  await assert.rejects(sourceDepuisLien('https://example.com/a', f));
});
