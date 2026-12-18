import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlanDeLecture } from '@canape/partage';
import { aideQualites, appliquerQualite, connexionFaible, qualiteRetenue, versionsAffichees } from './qualite.ts';

type Etat = 'attente' | 'encours' | 'prete' | 'erreur';
const v = (qualite: '480p' | '720p' | '1080p', etat: Etat, progression = 0) =>
  ({ qualite, etat, progression, taille: null, url: etat === 'prete' ? `/m-${qualite}.mp4` : null });
// Plan tel que le serveur l'envoie : par défaut, la version allégée la plus légère déjà prête.
const plan = (qualites = [v('480p', 'prete'), v('720p', 'attente')]): PlanDeLecture => ({
  mode: 'direct', url: '/m-480p.mp4', duree: 100, pistesAudio: [], sousTitres: [], raison: 'Version 480p, lue directement',
  preparation: { etat: 'prete', progression: 1 }, qualites, originale: { url: '/m.mp4', hauteur: 1080 },
});

test('connexion faible : données réduites ou 2G/3G, jamais sans information', () => {
  assert.equal(connexionFaible({ saveData: true }), true);
  assert.equal(connexionFaible({ effectiveType: '3g' }), true);
  assert.equal(connexionFaible({ effectiveType: '4g' }), false);
  assert.equal(connexionFaible(undefined), false);
});

test('qualité retenue : préférence si prête ; auto = la plus légère si le réseau est faible, l’originale sinon', () => {
  const versions = [v('480p', 'prete'), v('720p', 'prete'), v('1080p', 'attente')];
  assert.equal(qualiteRetenue('720p', versions, false), '720p');
  assert.equal(qualiteRetenue('1080p', versions, false), null); // pas prête : l'originale
  assert.equal(qualiteRetenue('originale', versions, true), null);
  assert.equal(qualiteRetenue('auto', versions, true), '480p');
  assert.equal(qualiteRetenue('auto', versions, false), null);
  assert.equal(qualiteRetenue(null, [v('720p', 'attente')], true), null);
});

test('plan servi : l’adresse suit la qualité retenue, sinon la version originale', () => {
  assert.equal(appliquerQualite(plan(), 'auto', true).url, '/m-480p.mp4');
  assert.match(appliquerQualite(plan(), 'auto', true).raison, /480p/);
  assert.equal(appliquerQualite(plan(), 'auto', false).url, '/m.mp4'); // bonne connexion : l'originale
  assert.equal(appliquerQualite(plan(), 'auto', false).raison, 'Version préparée, lue directement');
  assert.equal(appliquerQualite(plan(), 'originale', true).url, '/m.mp4');
  assert.equal(appliquerQualite(plan(), '720p', true).url, '/m.mp4'); // demandée mais pas prête
  const hls = { ...plan(), mode: 'hls' as const };
  assert.equal(appliquerQualite(hls, 'auto', false), hls);
  const sansVersion = plan([]);
  assert.equal(appliquerQualite(sansVersion, 'auto', true), sansVersion);
});

test('menu : les versions à venir se montrent dès la préparation, avec leur état', () => {
  assert.deepEqual(versionsAffichees(plan()).map((x) => x.qualite), ['480p', '720p']);
  const enPreparation = { ...plan([]), preparation: { etat: 'encours' as const, progression: 0.42 } };
  assert.deepEqual(versionsAffichees(enPreparation).map((x) => `${x.qualite}:${x.etat}`), ['480p:attente', '720p:attente']);
  assert.match(aideQualites(enPreparation, versionsAffichees(enPreparation)) ?? '', /^Après la préparation du film \(42\s?%\)$/);
  assert.deepEqual(versionsAffichees({ ...plan([]), preparation: null }), []);
  assert.deepEqual(versionsAffichees({ ...plan([]), preparation: { etat: 'erreur', progression: 0 } }), []);

  const versions = [v('480p', 'prete'), v('720p', 'encours', 0.5), v('1080p', 'erreur')];
  assert.match(aideQualites(plan(versions), versions) ?? '', /^720p en préparation \(50\s?%\) · 1080p en échec$/);
  assert.equal(aideQualites(plan([v('480p', 'prete')]), [v('480p', 'prete')]), null);
});
