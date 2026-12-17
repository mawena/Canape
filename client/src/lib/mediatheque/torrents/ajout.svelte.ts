// Ajout d'un résultat de recherche aux téléchargements (partagé par la liste et la page de détails).
import { toast } from '$lib/ui/index.ts';
import { telechargements } from './telechargements.svelte.ts';

class Ajouts {
  /** Ids déjà envoyés (réactif : le bouton passe à « Ajouté »). */
  faits = $state(new Set<string>());

  async ajouter(r: { id: string; magnet: string }): Promise<void> {
    if (this.faits.has(r.id)) return;
    this.faits = new Set(this.faits).add(r.id);
    try {
      const t = await telechargements.ajouter({ magnet: r.magnet });
      toast.ok(t.nom ? `« ${t.nom} » est en route.` : 'C’est parti : le film arrive dans ta galerie.');
    } catch (e) {
      const s = new Set(this.faits); s.delete(r.id); this.faits = s;
      toast.erreur(e instanceof Error ? e.message : 'L’ajout a échoué.');
    }
  }
}
export const ajouts = new Ajouts();

export async function copier(texte: string, libelle = 'Nom copié.'): Promise<void> {
  try { await navigator.clipboard.writeText(texte); toast.ok(libelle); } catch { toast.erreur('Copie impossible sur ce navigateur.'); }
}
