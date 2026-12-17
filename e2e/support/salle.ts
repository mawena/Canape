import { expect, type APIRequestContext, type Page } from '@playwright/test';
import type { ServeurCanape } from './serveur.ts';

/** Crée une séance (API) pour `filmId`, avec les `invites` (identifiants de compte) ; rend son identifiant. */
export async function creerSeance(s: ServeurCanape, requete: APIRequestContext, filmId: string, invites: number[], titre = 'Soirée de test'): Promise<string> {
  const r = await requete.post(`${s.url}/api/seances`, { headers: { Origin: s.url }, data: { filmId, titre, invites } });
  expect(r.status(), await r.text()).toBeLessThan(300);
  return ((await r.json()) as { id: string }).id;
}

/** Va à la salle : sas, puis « Entrer dans la salle ». */
export async function entrerDansLaSalle(page: Page, seanceId: string): Promise<void> {
  await page.goto(`/seances/${seanceId}`);
  await expect(page.getByTestId('sas')).toBeVisible();
  await page.getByTestId('entrer-salle').click();
  await expect(page.getByTestId('salle')).toBeVisible();
  await expect(page.getByTestId('salle')).toHaveAttribute('data-liaison', 'ouvert');
}

/**
 * Rétablit une lecture en cours chez `page` (hôte). Un film d'essai ne dure que 25 s : sous charge ou à la fin des
 * contrôles il peut être fini, et l'écran de fin recouvre les commandes. On ferme cet écran, on repart du début et on
 * relance. Rend vrai dès que la salle est de nouveau en lecture.
 */
export async function relancerLaLecture(page: Page): Promise<boolean> {
  if ((await page.getByTestId('salle').getAttribute('data-lecture')) === 'true') return true;
  if (await page.getByTestId('fin-seance').count()) await page.getByTestId('revoir-fin').click();
  // « Depuis le début » (s'il est proposé) plutôt que « Reculer de 10 s » : la position de fin ne s'y prête pas.
  if (await page.getByTestId('depuis-le-debut').count()) await page.getByTestId('depuis-le-debut').click();
  else await page.getByTestId('reculer').click();
  await page.getByTestId('lecture').click();
  if ((await page.getByTestId('salle').getAttribute('data-lecture')) !== 'true') {
    // Masqué derrière le voile, WebKit peut rester à 0:00 sans jamais charger (le média en pause ne charge pas) : le
    // serveur garde alors tout le monde en attente. On force le chargement puis la lecture depuis la page.
    await page.evaluate(() => {
      const v = document.querySelector('video');
      if (!v) return;
      v.load();
      void v.play().catch(() => {});
    }).catch(() => {});
    await page.waitForTimeout(1_000);
  }
  return (await page.getByTestId('salle').getAttribute('data-lecture')) === 'true';
}

/**
 * Attend, en relançant au besoin, que `page` soit en lecture ; puis que `pageSuivie` le voie aussi. `autres` : les
 * pages de participants supplémentaires (salle à trois), qui peuvent elles aussi retenir tout le monde.
 */
export async function attendreLaLecture(page: Page, pageSuivie: Page, timeout = 30_000, autres: Page[] = []): Promise<void> {
  // Le serveur attend que tout le monde soit prêt : si c'est `pageSuivie` qui bloque, relancer `page` ne suffit pas.
  await expect.poll(async () => {
    const etats = await Promise.all([page, pageSuivie, ...autres].map((p) => relancerLaLecture(p)));
    return etats.every(Boolean);
  }, { timeout }).toBe(true);
  await expect(pageSuivie.getByTestId('salle')).toHaveAttribute('data-lecture', 'true');
}
