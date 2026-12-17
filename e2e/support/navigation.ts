import { expect, type Page } from '@playwright/test';

/**
 * Va sur `chemin` en tenant compte des caprices de WebKit : sa navigation échoue parfois par « Frame with specified is
 * not from the specified page » (le service worker change de page au même instant), ou rend une page vide (les modules
 * JS échouent par « Load failed »). On retente alors la navigation, sans exiger l'état « load », qui peut traîner
 * indéfiniment sous WebKit à cause du média et du service worker.
 */
export async function aller(page: Page, chemin: string): Promise<void> {
  const chercher = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Adresse absolue si le contexte n'a pas de `baseURL` (fixture `page` seule).
  const attendu = chemin.startsWith('http') ? new RegExp(`${chercher(chemin.replace(/^https?:\/\/[^/]+/, ''))}$`)
    : new RegExp(`${chercher(chemin)}(\\?|$|/)`);
  let essai = 0;
  for (;;) {
    essai++;
    try {
      await page.goto(chemin, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main, [data-test]').first()).toBeAttached({ timeout: 15_000 });
      break;
    } catch (e) {
      if (essai >= 3) throw e;
    }
    await page.waitForTimeout(500);
  }
  await expect(page).toHaveURL(attendu);
}
