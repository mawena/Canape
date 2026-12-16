import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { creerAppTest, creerUtilisateur, MOT_DE_PASSE_TEST, requete, type AppTest } from '../aides.ts';

describe('comptes : données personnelles', () => {
  let t: AppTest;
  before(async () => { t = await creerAppTest(); });
  after(() => t.fermer());

  test('export : le JSON contient le profil, jamais le mot de passe haché', async () => {
    const u = await creerUtilisateur(t, { role: 'viewer' });
    const r = await requete(t.app, 'GET', '/api/compte/export', { utilisateur: u });
    assert.equal(r.statusCode, 200);
    assert.match(String(r.headers['content-disposition']), /attachment/);
    const j = r.json();
    assert.equal(j.profil.prenom, u.prenom);
    assert.equal(j.profil.mot_de_passe, undefined);
    assert.ok(Array.isArray(j.films) && Array.isArray(j.sessions));
  });

  test('suppression : mot de passe exigé, dernier administrateur protégé', async () => {
    const admin = await creerUtilisateur(t, { role: 'admin' });
    const u = await creerUtilisateur(t, { role: 'viewer' });
    const sans = await requete(t.app, 'DELETE', '/api/compte', { utilisateur: u, corps: { motDePasse: 'faux' } });
    assert.equal(sans.statusCode, 403);
    const dernier = await requete(t.app, 'DELETE', '/api/compte', { utilisateur: admin, corps: { motDePasse: MOT_DE_PASSE_TEST } });
    assert.equal(dernier.statusCode, 409);
    const ok = await requete(t.app, 'DELETE', '/api/compte', { utilisateur: u, corps: { motDePasse: MOT_DE_PASSE_TEST } });
    assert.equal(ok.statusCode, 204);
    assert.equal((t.db.prepare('SELECT COUNT(*) AS n FROM utilisateurs WHERE id = ?').get(u.id) as { n: number }).n, 0);
  });
});
