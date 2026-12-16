// Recherche assistée par un modèle de langage (« recherche IA ») : comprendre une phrase libre, en déduire le film ou
// la série et les bonnes requêtes (dont françaises), puis classer les résultats. Le modèle ne voit jamais que des
// noms, tailles et nombres de sources ; les liens magnet restent vérifiés par le serveur.
//
// Service compatible OpenAI (`POST <adresse>/chat/completions`) : Venice, OpenRouter, Mistral, LM Studio… Clé
// facultative (un serveur local n'en demande pas). Réglages dans l'admin, sinon variables CANAPE_IA_*.
import type { ResultatRecherche } from './recherche.ts';

export interface ConfigIa {
  adresse: string;
  modele: string;
  cle: string;
}

/** Borne ce que le modèle renvoie : longueur, nombre de requêtes, caractères acceptés. */
const REQUETES_MAX = 6;

export interface Interpretation {
  titre: string;
  annee: number | null;
  /** `film`, `serie` ou `inconnu`. */
  type: 'film' | 'serie' | 'inconnu';
  /** Requêtes à lancer, en clair, déjà courtes. La première est la meilleure. */
  requetes: string[];
  /** Une phrase pour l'utilisateur : ce que la phrase a laissé comprendre. */
  explication: string;
  /** Pourquoi relancer à la main : titre trop incertain, etc. */
  doute: string | null;
}

export interface Classement {
  /** Identifiants (source:hash) des résultats retenus, dans l'ordre, avec leur raison. */
  ordre: Array<{ id: string; raison: string }>;
  /** Ce que le modèle dit de l'ensemble (version, langue, pièges). */
  bilan: string;
}

const nettoyerChaine = (v: unknown, max = 200): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const blocJson = (t: string): unknown => {
  const m = /\{[\s\S]*\}/.exec(t);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
};

/** La réponse du service est bien celle d'un modèle (quelques contrôles, sans dépendre d'un format précis). */
async function appeler(ia: ConfigIa, messages: Array<{ role: string; content: string }>, maxTemps = 30_000): Promise<string> {
  const url = `${ia.adresse.replace(/\/+$/, '')}/chat/completions`;
  const entetes: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (ia.cle) entetes['Authorization'] = `Bearer ${ia.cle}`;
  let r: Response;
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: entetes,
      body: JSON.stringify({ model: ia.modele, messages, temperature: 0.2, max_tokens: 1200, stream: false }),
      signal: AbortSignal.timeout(maxTemps),
    });
  } catch (e) {
    throw new Error(`Le service d'IA est injoignable (${(e as Error).message}).`);
  }
  if (!r.ok) throw new Error(`Le service d'IA a répondu ${r.status}.`);
  const j = (await r.json().catch(() => null)) as { choices?: Array<{ message?: { content?: unknown } }> } | null;
  const content = j?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new Error("Le service d'IA n'a rien renvoyé d'utilisable.");
  return content;
}

const CONSIGNE = `Tu aides à retrouver un film ou une série sur des index de torrents publics (The Pirate Bay, EZTV).
On te donne une phrase en français, parfois vague (« le film de SF avec Sigourney Weaver où l'alien sort du ventre ») ou
approximative. Réponds UNIQUEMENT par un objet JSON, sans texte autour :
{"titre": "titre exact le plus probable", "annee": 1979 ou null, "type": "film"|"serie"|"inconnu",
 "requetes": ["3 à 5 requêtes courtes, du plus précis au plus large"],
 "explication": "une phrase : ce que la phrase désigne, en clair",
 "doute": "ce qui reste incertain, ou null"}

Règles des requêtes :
- Mots du titre seulement, sans accents, sans mots vides. Pas de guillemets, pas de nom de site.
- Pour un film ou une série, ajoute au moins une requête avec « FRENCH » quand une version française est plausible.
- Les épisodes d'une série : « Titre S01 » ou « Titre S01E01 » selon la demande.
- N'invente pas : si le titre est inconnu de toi, mets "inconnu", reprends les mots de la phrase et dis-le dans "doute".`;

/** Déduit le film, l'année et les requêtes d'une phrase. Lève une `Error` en clair si le service échoue. */
export async function interpreter(ia: ConfigIa, phrase: string): Promise<Interpretation> {
  const texte = await appeler(ia, [
    { role: 'system', content: CONSIGNE },
    { role: 'user', content: phrase },
  ]);
  const j = blocJson(texte) as Record<string, unknown> | null;
  if (!j) throw new Error("L'IA a répondu dans un format inattendu.");
  const requetes = (Array.isArray(j.requetes) ? j.requetes : [])
    .map((r) => nettoyerChaine(r, 120))
    .filter((r) => r.length >= 2)
    .slice(0, REQUETES_MAX);
  const titre = nettoyerChaine(j.titre, 200);
  if (titre) requetes.unshift(titre);
  const annee = typeof j.annee === 'number' && j.annee > 1870 && j.annee < 2200 ? Math.floor(j.annee) : null;
  const type = j.type === 'film' || j.type === 'serie' ? j.type : 'inconnu';
  return {
    titre, annee, type, requetes: [...new Set(requetes)].slice(0, REQUETES_MAX),
    explication: nettoyerChaine(j.explication, 300) || (titre ? `Recherche de « ${titre} »${annee ? ` (${annee})` : ''}.` : ''),
    doute: nettoyerChaine(j.doute, 300) || null,
  };
}

const CONSIGNE_CLASSEMENT = `Tu choisis les bons torrents pour un film ou une série, dans une liste de résultats d'index
publics. On te donne l'intention (« détail »), la version demandée (VF, VOSTFR, peu importe) et les résultats.
Réponds UNIQUEMENT par un objet JSON :
{"ordre": [{"id": "source:hash", "raison": "en quelques mots : pourquoi celui-ci"}],
 "bilan": "une ou deux phrases : la meilleure version disponible, ce qui manque (VF absente, qualité faible…)"}

Règles :
- Garde d'abord les langues demandées. Écarte les échantillons, bandes-annonces, packs d'une autre série, doublons,
  cam/TS médiocres quand une version propre existe, et tout ce qui ne correspond pas au titre voulu.
- Trie par adéquation, puis qualité (BluRay/1080p/2160p avant WEB-DL, avant DVDRip, avant cam), puis nombre de sources.
- Ne renvoie que des identifiants de la liste reçue, 15 au plus. Liste vide si rien ne correspond.`;

/** Classe les résultats retenus. Lève une `Error` en clair si le service échoue. */
export async function classerParIa(ia: ConfigIa, intention: string, version: string, resultats: ResultatRecherche[]): Promise<Classement> {
  // Seule une vue courte part au modèle : identifiant, nom, taille, sources ; pas de lien magnet.
  const vus = resultats.slice(0, 120).map((r) => `${r.id} | ${Math.round(r.taille / 1e6)} Mo | ${r.seeders} sources | ${r.nom}`);
  const texte = await appeler(ia, [
    { role: 'system', content: CONSIGNE_CLASSEMENT },
    { role: 'user', content: `Intention : ${intention}\nVersion : ${version}\nRésultats :\n${vus.join('\n')}` },
  ], 40_000);
  const j = blocJson(texte) as { ordre?: unknown; bilan?: unknown } | null;
  if (!j) throw new Error("L'IA a répondu dans un format inattendu.");
  const connus = new Set(resultats.map((r) => r.id));
  const ordre = (Array.isArray(j.ordre) ? j.ordre : [])
    .map((o) => ({ id: nettoyerChaine((o as { id?: unknown })?.id, 80), raison: nettoyerChaine((o as { raison?: unknown })?.raison, 200) }))
    .filter((o, i, l) => connus.has(o.id) && l.findIndex((x) => x.id === o.id) === i)
    .slice(0, 15);
  return { ordre, bilan: nettoyerChaine(j.bilan, 400) };
}
