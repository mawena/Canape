import { test, expect, televerser, FILM_WEBM } from './support/fixtures.ts';

test('clips : filtre par genre et lecture aléatoire qui démarre seule', async ({ ouvrir, monde, browserName }) => {
  const ids = [await televerser(monde.serveur, monde.requeteAdmin, FILM_WEBM, 'Un - Premier.webm'), await televerser(monde.serveur, monde.requeteAdmin, FILM_WEBM, 'Deux - Second.webm')];
  for (const [i, id] of ids.entries()) {
    const r = await monde.requeteAdmin.patch(`${monde.serveur.url}/api/films/${id}`, { headers: { Origin: monde.serveur.url }, data: { categorie: 'musique', genres: [i ? 'Rap' : 'Pop'] } });
    expect(r.status()).toBeLessThan(300);
  }
  const { page } = await ouvrir(monde.admin);
  await page.goto('/musique');
  await expect(page.getByRole('tab', { name: 'Clips (2)' })).toHaveAttribute('aria-selected', 'true');
  if (process.env['VUE']) await page.screenshot({ path: `${process.env['VUE']}-${test.info().project.name}.png` });
  await page.getByTestId('genre-musique').filter({ hasText: 'Rap' }).click();
  await expect(page.getByRole('tab', { name: 'Clips (1)' })).toBeVisible();
  await page.getByTestId('genre-musique').filter({ hasText: 'Rap' }).click();
  await page.getByTestId('lire-aleatoire').click();
  await expect(page).toHaveURL(/\/regarder\?films=/);
  // La lecture elle-même n'est pas fiable sous le WebKit de test.
  if (browserName === 'webkit') return;
  const video = page.getByTestId('lecteur').locator('video');
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0).catch(() => false), { timeout: 20_000 }).toBe(true);
});
