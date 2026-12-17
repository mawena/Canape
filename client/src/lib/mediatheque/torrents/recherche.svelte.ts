// État partagé de la recherche de torrents : la page de détails relit les résultats sans relancer la requête.
import type { ReponseRecherche } from '@canape/partage';
import { rechercher } from './api.ts';
import type { Resultat } from './regroupement.ts';

class EtatRecherche {
  reponse = $state.raw<ReponseRecherche | null>(null);
  /** Mots de la requête qui a produit `reponse`. */
  mots = $state('');
  ia = $state(false);
  version = $state<'peu-importe' | 'vf' | 'vostfr'>('peu-importe');
  enCours = $state(false);
  erreur = $state('');
  /** Query string de la page de recherche (pour le lien « Retour »). */
  retour = '';
  iaDisponible: boolean | null = $state(null);
  private controleur: AbortController | null = null;

  get resultats(): Resultat[] { return (this.reponse?.resultats ?? []) as Resultat[]; }

  async lancer(mots: string, ia = false): Promise<void> {
    mots = mots.trim();
    if (mots.length < 2) return;
    this.controleur?.abort();
    const c = (this.controleur = new AbortController());
    this.enCours = true;
    this.erreur = '';
    try {
      const r = await rechercher({ q: mots, version: this.version, ia }, c.signal);
      this.iaDisponible = r.iaActive;
      this.reponse = r;
      this.mots = mots;
      this.ia = ia && r.iaActive;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      this.erreur = e instanceof Error ? e.message : 'La recherche a échoué.';
    } finally {
      if (this.controleur === c) this.enCours = false;
    }
  }

  annuler(): void { this.controleur?.abort(); }
}

export const etatRecherche = new EtatRecherche();
