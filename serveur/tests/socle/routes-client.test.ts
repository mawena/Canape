import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { estRouteClient } from '../../src/commun/routes-client.ts';

const dossierRoutes = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../client/src/routes');

/** Chemins des pages du client, paramètres remplacés par une valeur d'exemple. */
function pagesDuClient(dossier = dossierRoutes, base = ''): string[] {
  const pages: string[] = [];
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    if (e.isFile() && e.name === '+page.svelte') pages.push(base === '' ? '/' : base);
    if (e.isDirectory() && !e.name.startsWith('_')) {
      const segment = e.name.replace(/^\[.+\]$/, 'abc123');
      pages.push(...pagesDuClient(path.join(dossier, e.name), `${base}/${segment}`));
    }
  }
  return pages;
}

test('toute page du client est une route connue du serveur', () => {
  const pages = pagesDuClient();
  assert.ok(pages.length > 10);
  for (const p of pages) assert.ok(estRouteClient(p), `route manquante côté serveur : ${p}`);
});

test('les chemins inconnus ne sont pas des routes', () => {
  for (const p of ['/nimporte', '/seances/a/b', '/admin/rien', '/connexion/x', '/cgu-bidon']) {
    assert.equal(estRouteClient(p), false, p);
  }
});
