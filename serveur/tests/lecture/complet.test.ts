// L'original est remplacé par un seul fichier complet : mêmes pistes audio et sous-titres, image préparée.
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import type { PlanDeLecture } from '@canape/partage';
import { creerAppTest, creerUtilisateur, get, post, type AppTest, type UtilisateurTest } from '../aides.ts';
import { attendreQue, creerFilmDeTest, dossierMedias, ffmpegSync, fauxMediatheque, installerFaux, nettoyer } from './aides-lecture.ts';

describe('lecture : un seul fichier complet par film', () => {
  let dossier: string;
  let t: AppTest;
  let u: UtilisateurTest;
  let id: string;
  const faux = fauxMediatheque();

  before(async () => {
    dossier = dossierMedias();
    writeFileSync(path.join(dossier, 'fr.srt'), '1\n00:00:01,000 --> 00:00:03,000\nBonjour le monde\n');
    const source = path.join(dossier, 'deux.mkv');
    ffmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=25:duration=6', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6',
      '-f', 'lavfi', '-i', 'sine=frequency=880:duration=6', '-i', path.join(dossier, 'fr.srt'),
      '-map', '0:v', '-map', '1:a', '-map', '2:a', '-map', '3:s', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
      '-c:a', 'ac3', '-c:s', 'srt', '-metadata:s:a:0', 'language=eng', '-metadata:s:a:1', 'language=fre', '-metadata:s:a:1', 'title=VFF',
      '-metadata:s:s:0', 'language=fre', '-metadata:s:s:0', 'title=Forced', '-disposition:a:0', '0', '-disposition:a:1', 'default', source,
    ]);
    t = await creerAppTest({ env: { CANAPE_TRANSCODAGE_FILS: '2', CANAPE_PREPARATION_AUTO: '0' }, avantPret: (app) => installerFaux(app, faux) });
    u = await creerUtilisateur(t, { role: 'admin' });
    const film = creerFilmDeTest(t, faux, u.id, source);
    id = film.id;
    // Le faux service relit la base, comme la vraie médiathèque après le remplacement.
    faux.obtenir = (i) => {
      const f = faux.films.get(i);
      if (!f) return null;
      const l = t.db.prepare('SELECT fichier, analyse FROM films WHERE id = ?').get(i) as { fichier: string; analyse: string };
      return { ...f, fichier: l.fichier, cheminAbsolu: path.join(t.config.films, l.fichier), analyse: JSON.parse(l.analyse) };
    };
  });
  after(async () => {
    await t.fermer();
    nettoyer(dossier);
  });

  test('la préparation reçoit les deux langues et les sous-titres, puis l’original disparaît', async () => {
    const piste = faux.obtenir(id)!.analyse!.audio[1]!.index;
    const r = await post(t.app, `/api/films/${id}/preparations`, { pisteAudio: piste }, u);
    assert.ok(r.statusCode < 300, r.body);
    await attendreQue(() => faux.obtenir(id)!.fichier === `${id}/complet.mp4` && !existsSync(path.join(t.config.films, id, 'original.mkv')), 90_000);
    const analyse = faux.obtenir(id)!.analyse!;
    assert.deepEqual(analyse.audio.map((a) => [a.codec, a.langue, a.titre, a.parDefaut]), [['aac', 'fre', 'VFF', true], ['aac', 'eng', null, false]]);
    assert.deepEqual(analyse.sousTitres.map((s) => [s.codec, s.langue, s.force]), [['mov_text', 'fre', true]]);
    const p = JSON.parse((await get(t.app, `/api/films/${id}/lecture`, u)).body) as PlanDeLecture;
    assert.equal(p.mode, 'direct');
    assert.equal(p.raison, 'Version préparée, lue directement');
    assert.match((await get(t.app, p.sousTitres[0]!.url, u)).body, /Bonjour le monde/);
  });
});
