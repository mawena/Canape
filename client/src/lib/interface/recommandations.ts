import type { Film, Suivi } from '@canape/partage';
import { baseSaga, cleSerie } from '../mediatheque/series.ts';

/**
 * « Pour toi » : des films pas encore vus, classés selon les genres de ce qui a déjà été regardé (les titres terminés
 * comptent double, ceux commencés une fois), un léger bonus aux films récents et à ceux d'une saga ou d'une série
 * dont tu as déjà vu un épisode. Une série n'apparaît qu'une fois (son premier épisode non vu).
 */
export function pourToi(films: Film[], suivis: Suivi[], max = 8): Film[] {
  const parId = new Map(films.map((f) => [f.id, f]));
  const vus = new Set(suivis.filter((s) => s.termine).map((s) => s.filmId));
  const commences = new Set(suivis.filter((s) => !s.termine && s.position > 0).map((s) => s.filmId));
  const affinite = new Map<string, number>();
  const seriesVues = new Set<string>();
  const sagasVues = new Set<string>();
  for (const s of suivis) {
    const f = parId.get(s.filmId);
    if (!f) continue;
    const poids = s.termine ? 2 : s.position > 0 ? 1 : 0;
    for (const g of f.genres) affinite.set(g, (affinite.get(g) ?? 0) + poids);
    if (f.saison != null) seriesVues.add(cleSerie(f)); else sagasVues.add(`${f.proprietaireId}|${baseSaga(f.titre)}`);
  }
  if (affinite.size === 0) return [];
  const total = Math.max(...affinite.values());
  const annee = new Date().getFullYear();
  const dejaSerie = new Set<string>();
  const notes: Array<{ f: Film; note: number }> = [];
  for (const f of films) {
    if (f.etat !== 'pret' || f.categorie !== 'film' || vus.has(f.id) || commences.has(f.id)) continue;
    if (f.saison != null) {
      const cle = cleSerie(f);
      if (dejaSerie.has(cle)) continue;
      dejaSerie.add(cle);
      // Une série déjà entamée est dans « Reprendre » : on ne propose que celles qu'on n'a pas encore lancées.
      if (seriesVues.has(cle)) continue;
    }
    let note = f.genres.reduce((n, g) => n + (affinite.get(g) ?? 0) / total, 0);
    if (f.saison == null && sagasVues.has(`${f.proprietaireId}|${baseSaga(f.titre)}`)) note += 1;
    if (note <= 0) continue;
    if (f.annee) note += Math.max(0, 1 - (annee - f.annee) / 30) * 0.5;
    notes.push({ f, note });
  }
  return notes.sort((a, b) => b.note - a.note).slice(0, max).map((x) => x.f);
}
