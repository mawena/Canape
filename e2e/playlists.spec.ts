import { test, expect, televerser, FILM_MKV, FILM_WEBM } from './support/fixtures.ts';

test.describe('Playlists et lecture enchaînée', () => {
  test('créer une playlist depuis la fiche, la lire d’une traite, suivi serveur', async ({ ouvrir, monde, browserName }) => {
    const a = await televerser(monde.serveur, monde.requeteAdmin, FILM_WEBM);
    const b = await televerser(monde.serveur, monde.requeteAdmin, FILM_MKV);
    const { page } = await ouvrir(monde.admin);

    await page.goto(`/galerie/${a}`);
    await page.getByRole('button', { name: 'Ajouter à une playlist' }).click();
    await page.getByLabel('Nouvelle playlist').fill('Vendredi');
    await page.getByRole('button', { name: 'Créer et ajouter' }).click();

    await page.goto(`/galerie/${b}`);
    await page.getByRole('button', { name: 'Ajouter à une playlist' }).click();
    const ajout = page.waitForResponse((r) => r.url().includes('/api/playlists/') && r.request().method() !== 'GET');
    await page.getByTestId('choix-playlists').getByRole('button', { name: /Vendredi/ }).click();
    await ajout; // changer de page avant la réponse annulerait l'ajout

    await page.goto('/playlists');
    await page.getByTestId('playlist').filter({ hasText: 'Vendredi' }).click();
    await expect(page.getByTestId('films-playlist').locator('li')).toHaveCount(2);

    // Réordonner : le second film monte en tête.
    await page.getByTestId('monter').nth(1).click();
    await expect.poll(async () => {
      const l = await (await monde.requeteAdmin.get(`${monde.serveur.url}/api/playlists`)).json() as Array<{ id: string }>;
      const p = await (await monde.requeteAdmin.get(`${monde.serveur.url}/api/playlists/${l[0]!.id}`)).json() as { films: Array<{ id: string }> };
      return p.films[0]!.id;
    }).toBe(b);

    // Lecture enchaînée. Les commandes données au système sont notées pour être appelées comme lui.
    await page.addInitScript(() => {
      const w = window as unknown as { commandes: Record<string, unknown> };
      w.commandes = {};
      const poser = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
      navigator.mediaSession.setActionHandler = (nom, fn) => { w.commandes[nom] = fn; poser(nom, fn); };
    });
    await page.reload();
    await page.getByTestId('lire-playlist').click();
    await expect(page).toHaveURL(/\/regarder\?/);
    await expect(page.getByTestId('file').locator('li')).toHaveCount(2);
    await expect(page.getByTestId('lecteur').locator('video')).toBeVisible();
    // WebKit sous Linux (GStreamer) ne charge pas les vidéos de façon fiable : la lecture est vérifiée par les autres navigateurs.
    if (browserName === 'webkit') return;
    // En cours de lecture : le film suivant, puis le précédent, démarrent sans toucher à « Lecture ».
    const video = page.getByTestId('lecteur').locator('video');
    const joue = () => video.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0).catch(() => false);
    const systeme = (nom: string) => page.evaluate((n) => (window as unknown as { commandes: Record<string, (() => void) | null> }).commandes[n]?.(), nom);
    const proposee = (nom: string) => page.evaluate((n) => !!(window as unknown as { commandes: Record<string, unknown> }).commandes[n], nom);
    await page.getByTestId('lecture').click();
    await expect.poll(joue).toBe(true);
    await page.getByTestId('suivant-bouton').click();
    await expect(page).toHaveURL(/i=1/);
    await expect(page.getByTestId('suivant-bouton')).toBeDisabled();
    await expect.poll(joue).toBe(true);
    // Les commandes du système (touches multimédia, CCS, Jarvis) suivent la file.
    await expect.poll(() => proposee('nexttrack')).toBe(false);
    await systeme('previoustrack');
    await expect(page).not.toHaveURL(/i=1/);
    await expect.poll(joue).toBe(true);
    await expect.poll(() => proposee('previoustrack')).toBe(false);
    await systeme('nexttrack');
    await expect(page).toHaveURL(/i=1/);
    await expect.poll(joue).toBe(true);
    await page.getByTestId('precedent').click();
    await expect(page).not.toHaveURL(/i=1/);
    await expect.poll(joue).toBe(true);
  });

  test('sélection multiple dans la galerie : playlist puis suppression', async ({ ouvrir, monde }) => {
    await televerser(monde.serveur, monde.requeteAdmin, FILM_WEBM);
    await televerser(monde.serveur, monde.requeteAdmin, FILM_MKV);
    const { page } = await ouvrir(monde.admin);
    await page.goto('/galerie');
    await page.getByTestId('selectionner').click();
    await page.getByRole('button', { name: 'Tout cocher' }).click();
    await expect(page.getByTestId('barre-selection')).toContainText('2 sélectionnés');
    await page.getByTestId('selection-playlist').click();
    await page.getByLabel('Nouvelle playlist').fill('Lot');
    await page.getByRole('button', { name: 'Créer et ajouter' }).click();
    await page.getByTestId('selection-supprimer').click();
    await page.getByTestId('confirmer-suppression').click();
    await expect(page.getByTestId('selection-carte')).toHaveCount(0);
  });

  test('suivi : API et reprise', async ({ monde }) => {
    const a = await televerser(monde.serveur, monde.requeteAdmin, FILM_WEBM);
    const r = monde.requeteAdmin; const u = monde.serveur.url;
    const put = await r.put(`${u}/api/films/${a}/suivi`, { data: { position: 10, duree: 30 } });
    expect(put.status()).toBeLessThan(300);
    const suivi = await (await r.get(`${u}/api/suivi?ids=${a}`)).json() as Array<{ position: number; termine: boolean }>;
    expect(suivi[0]?.position).toBe(10);
    expect(suivi[0]?.termine).toBe(false);
    await r.put(`${u}/api/films/${a}/suivi`, { data: { position: 29, duree: 30 } });
    const fin = await (await r.get(`${u}/api/suivi?ids=${a}`)).json() as Array<{ termine: boolean }>;
    expect(fin[0]?.termine).toBe(true);
  });
});
