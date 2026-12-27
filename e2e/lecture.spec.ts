import { test, expect, televerser, FILM_MKV, FILM_WEBM } from './support/fixtures.ts';

test.describe('Lecture sur la fiche', () => {
  test('le lecteur est sur la fiche dès le chargement et lit le film (mode direct) ; la préparation est visible pour le propriétaire', async ({ ouvrir, monde }) => {
    const filmId = await televerser(monde.serveur, monde.requeteAdmin, FILM_WEBM);
    const plan = await (await monde.requeteAdmin.get(`${monde.serveur.url}/api/films/${filmId}/lecture`)).json() as { mode: string; duree: number };
    expect(plan.mode).toBe('direct');
    expect(plan.duree).toBeGreaterThan(20);

    const { page } = await ouvrir(monde.admin);
    await page.goto(`/galerie/${filmId}`);
    await expect(page.getByRole('heading', { name: 'Préparation' })).toBeVisible();
    const video = page.getByTestId('lecteur-seul').locator('video');
    await expect(video).toBeVisible();
    await expect(page.getByRole('button', { name: 'Regarder seul' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Fermer le lecteur' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Lancer une séance' })).toBeVisible();
    await video.evaluate((v: HTMLVideoElement) => { v.muted = true; return v.play(); });
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 20_000 }).toBeGreaterThan(1);
  });

  test('commandes du lecteur : clavier, vitesse, volume, reprise, aide', async ({ ouvrir, monde }) => {
    const filmId = await televerser(monde.serveur, monde.requeteAdmin, FILM_WEBM);
    const { page } = await ouvrir(monde.admin);
    await page.goto(`/galerie/${filmId}`);
    const lecteur = page.getByTestId('lecteur');
    const video = lecteur.locator('video');
    await expect(video).toBeVisible();
    await video.evaluate((v: HTMLVideoElement) => { v.muted = true; });

    // Premier lancement par le gros bouton, puis pause au clavier, avance de 10 s, raccourcis clavier.
    await page.getByTestId('grand-lecture').click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.duration)).toBeGreaterThan(20);
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
    await lecteur.getByTestId('lecture').press('k');
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await lecteur.getByTestId('avancer').click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(10);
    await lecteur.getByTestId('reculer').click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(5);
    await lecteur.getByTestId('lecture').press('5');
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(10);

    // Vitesse par le panneau, puis par le clavier.
    await lecteur.getByTestId('reglages').click();
    await lecteur.getByTestId('vitesse-1.5').click();
    expect(await video.evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(1.5);
    await lecteur.getByTestId('aide').click();
    await expect(lecteur.getByTestId('panneau-aide')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(lecteur.getByTestId('panneau-aide')).toHaveCount(0);
    await lecteur.getByTestId('lecture').press('<');
    expect(await video.evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(1.25);

    // Volume : retenu par l'appareil.
    await lecteur.getByTestId('volume').evaluate((el: HTMLInputElement) => { el.value = '0.4'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(await video.evaluate((v: HTMLVideoElement) => v.volume)).toBeCloseTo(0.4, 1);

    // Reprise : on ferme à plus de 15 s, on rouvre, le lecteur propose de reprendre.
    await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 20; });
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(20);
    await lecteur.getByTestId('lecture').press('k');
    await page.reload();
    await expect(page.getByTestId('lecteur')).toBeVisible();
    await page.getByTestId('grand-lecture').click();
    await expect.poll(() => page.getByTestId('lecteur').locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(19);
  });

  test("le viewer à qui le film est partagé ne voit pas la préparation", async ({ ouvrir, monde }) => {
    const filmId = await televerser(monde.serveur, monde.requeteAdmin, FILM_WEBM);
    const r = await monde.requeteAdmin.patch(`${monde.serveur.url}/api/films/${filmId}`, {
      headers: { Origin: monde.serveur.url }, data: { visibilite: 'tous' },
    });
    expect(r.status()).toBeLessThan(300);
    const { page } = await ouvrir(monde.viewer);
    await page.goto(`/galerie/${filmId}`);
    await expect(page.getByTestId('lecteur-seul')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Préparation' })).toHaveCount(0);
  });

  test('rien n\'est téléchargé avant la lecture', async ({ ouvrir, monde, browserName }) => {
    // WebKit sous Linux (GStreamer) demande le fichier malgré `preload="none"`.
    test.skip(browserName === 'webkit', 'comportement du moteur de test');
    const filmId = await televerser(monde.serveur, monde.requeteAdmin, FILM_WEBM);
    const { page } = await ouvrir(monde.admin);
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    const planArrive = page.waitForResponse((r) => r.url().includes(`/api/films/${filmId}/lecture`));
    await page.goto(`/galerie/${filmId}`);
    await planArrive;
    await expect(page.getByTestId('grand-lecture')).toBeVisible();
    await page.waitForTimeout(1500);
    const media = () => urls.filter((u) => u.includes(`/media/${filmId}/`));
    expect(media()).toEqual([]);
    const video = page.getByTestId('lecteur-seul').locator('video');
    await expect(video).toHaveAttribute('preload', 'none');

    await video.evaluate((v: HTMLVideoElement) => { v.muted = true; });
    await page.getByTestId('grand-lecture').click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 20_000 }).toBeGreaterThan(0);
    expect(media().length).toBeGreaterThan(0);
  });
});

// Lecture convertie : MKV H.264/AAC → HLS. Le Chromium de Playwright ne décode pas le H.264 : le projet « chrome »
// (Google Chrome installé) et WebKit le font ; les autres projets sautent l'essai.
test.describe('Lecture convertie (HLS)', () => {
  test('MKV H.264/AAC : plan hls, la vidéo démarre et avance', async ({ ouvrir, monde, browserName, page: _ }, info) => {
    // Le WebKit de Playwright sous Linux (WebKitGTK, décodage par GStreamer) plante par intermittence en lisant du H.264
    // par MediaSource : page blanche, « Target page closed » (constaté 2 fois sur 3, 12/11/2026). Ce n'est pas Canapé :
    // Safari (macOS, iPhone) décode autrement. L'essai reste actif dans Chromium, Firefox et Chrome.
    test.fixme(browserName === 'webkit' && process.platform === 'linux', 'WebKitGTK plante en lisant du H.264 par MediaSource');
    test.setTimeout(150_000);
    const filmId = await televerser(monde.serveur, monde.requeteAdmin, FILM_MKV);
    const plan = await (await monde.requeteAdmin.get(`${monde.serveur.url}/api/films/${filmId}/lecture`)).json() as { mode: string; url: string };
    expect(plan.mode).toBe('hls');

    const { page } = await ouvrir(monde.admin);
    const decodeH264 = await page.evaluate(() => {
      const v = document.createElement('video');
      return v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"') !== '' || v.canPlayType('application/vnd.apple.mpegurl') !== '';
    }).catch(() => false);
    void decodeH264;
    await page.goto(`/galerie/${filmId}`);
    const peut = await page.evaluate(() => {
      const v = document.createElement('video');
      return v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"') !== '';
    });
    test.skip(!peut, `${info.project.name} (${browserName}) ne décode pas le H.264 : lecture convertie non testable ici.`);
    const video = page.getByTestId('lecteur-seul').locator('video');
    await expect(video).toBeVisible();
    await video.evaluate((v: HTMLVideoElement) => { v.muted = true; return v.play(); });
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 60_000 }).toBeGreaterThan(1.5);
    expect(await video.evaluate((v: HTMLVideoElement) => v.videoWidth)).toBe(320);
  });
});
