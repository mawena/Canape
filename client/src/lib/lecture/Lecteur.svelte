<script lang="ts">
  /**
   * <Lecteur filmId="abc" pisteAudio={-1} position={0} />
   *
   * Lecteur autonome, pour regarder seul : charge le plan de lecture, branche la vidéo avec `attacherLecture` et
   * offre ses propres commandes : lecture, barre de temps avec infobulle et tampon, ±10 s, volume, vitesse,
   * langue, qualité, sous-titres (choix, taille, décalage), image dans l'image, plein écran, double-tap sur
   * téléphone, raccourcis clavier (touche « ? » pour la liste), reprise là où on s'était arrêté, commandes
   * du système (écran verrouillé). Dit aussi en une phrase comment le film est lu (« Lu directement »…).
   *
   * Props :
   *   filmId     identifiant du film (obligatoire)
   *   pisteAudio piste audio de départ (index ffprobe) ; absent ou négatif = piste par défaut
   *   position   position de départ en secondes
   *   titre      titre du film, pour les commandes du système
   *   surFin     appelé quand le film se termine
   *   aLaDemande rien n'est téléchargé avant le premier « Lecture » (fiche d'un film) : `preload="none"`, manifeste différé
   *   couverture image montrée tant que la lecture n'a pas commencé (fond du film, sinon affiche)
   *   dureePrevue durée connue d'avance, affichée tant que la vidéo n'a rien chargé
   *   surLecture appelé à chaque départ de lecture (par exemple pour couper la musique)
   *
   * Changer de piste audio recharge le plan et reprend à la même position. Les sous-titres sont ceux du plan
   * (`<track>` ajoutés par `attacherLecture`), activés ici par le menu.
   */
  import { onDestroy, untrack } from 'svelte';
  import Play from '@lucide/svelte/icons/play';
  import Shuffle from '@lucide/svelte/icons/shuffle';
  import Repeat from '@lucide/svelte/icons/repeat';
  import ListVideo from '@lucide/svelte/icons/list-video';
  import SkipBack from '@lucide/svelte/icons/skip-back';
  import SkipForward from '@lucide/svelte/icons/skip-forward';
  import Pause from '@lucide/svelte/icons/pause';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import RotateCw from '@lucide/svelte/icons/rotate-cw';
  import Volume1 from '@lucide/svelte/icons/volume-1';
  import Volume2 from '@lucide/svelte/icons/volume-2';
  import VolumeX from '@lucide/svelte/icons/volume-x';
  import Maximize from '@lucide/svelte/icons/maximize';
  import Minimize from '@lucide/svelte/icons/minimize';
  import Settings from '@lucide/svelte/icons/settings';
  import Captions from '@lucide/svelte/icons/captions';
  import PictureInPicture2 from '@lucide/svelte/icons/picture-in-picture-2';
  import Keyboard from '@lucide/svelte/icons/keyboard';
  import LoaderCircle from '@lucide/svelte/icons/loader-circle';
  import BarreTemps from '../seance/BarreTemps.svelte';
  import { formaterTemps } from '../seance/synchro.ts';
  import { TAILLES_SOUS_TITRES } from '../seance/sous-titres.ts';
  import {
    DEBUT_IGNORE, ecrireReglages, lireReglages, lireReprise, positionDepuisChiffre, retenirReprise, texteVitesse, VITESSES, vitesseVoisine,
  } from './reprise.ts';
  import type { ChoixQualite, PlanDeLecture, Segment } from '@canape/partage';
  import { aideQualites, appliquerQualite, connexionFaible, connexionReseau, qualiteRetenue, versionsAffichees } from './qualite.ts';
  import { ErreurApi } from '../api/client.ts';
  import { Chargement, EtatVide } from '../ui/index.ts';
  import { attacherLecture, chargerPlan, prechargerFilm, chargerSegments, EVENEMENT_ERREUR_LECTURE } from './attacher.ts';
  import { ecrirePrefs, lirePrefs } from '../seance/prefs.ts';
  import { choisirSousTitres, decrireChoix } from '../seance/sous-titres.ts';
  import { declarerLecteur, prendreEnchainement } from './enchainement.ts';
  import { bornerDecalage, decalerPiste, lireDecalage, PAS_DECALAGE, retenirDecalage, texteDecalage } from './decalage.ts';

  interface Props {
    filmId: string;
    pisteAudio?: number;
    position?: number;
    titre?: string;
    surFin?: () => void;
    /** Position retenue (toutes les 5 s, à la pause, au saut et à la fin : `fini` vrai) : pour le suivi côté serveur. */
    /** `immediat` : à envoyer sans attendre (pause, sortie), sinon l'envoi peut être espacé. */
    surProgres?: (filmId: string, position: number, duree: number, fini: boolean, immediat?: boolean) => void;
    /** Épisode ou film suivant : proposé dans les dernières secondes, lancé 8 s après la fin sauf si on annule. */
    suivant?: { libelle: string; action: () => void; filmId?: string } | null;
    /** Épisode ou film précédent : bouton dans la barre de commandes. */
    /** File de lecture (épisodes, playlist) : un bouton l'affiche dans le lecteur, même en plein écran, pour choisir. */
    /** Série du film : le décalage des sous-titres et la fin de l'intro y sont retenus pour tous les épisodes. */
    serie?: string;
    /** Modes de la file (aléatoire, boucle) : boutons dans le panneau de la liste. */
    modes?: { aleatoire: boolean; boucle: boolean; basculerAleatoire: () => void; basculerBoucle: () => void };
    file?: Array<{ id: string; libelle: string; detail?: string; vu?: boolean; action: () => void }>;
    precedent?: { libelle: string; action: () => void } | null;
    aLaDemande?: boolean;
    couverture?: string;
    dureePrevue?: number;
    surLecture?: () => void;
  }
  let {
    filmId, pisteAudio = -1, position = 0, titre = '', surFin, surProgres, suivant = null, precedent = null, file = [], serie, modes, aLaDemande = false, couverture, dureePrevue = 0, surLecture,
  }: Props = $props();

  const DELAI_SUIVANT = 8;
  const FENETRE_SUIVANT = 25;
  let termine = $state(false);
  let decompte = $state(DELAI_SUIVANT);
  let decompteAnnule = $state(false);
  /** La première image est passée : la couverture s'efface et les branchements suivants (langue, qualité) chargent tout de suite. */
  let demarre = $state(false);
  /** Ouvert par Précédent, Suivant ou la liste pendant une lecture : démarre sans attendre « Lecture ». */
  let aLancer = false;
  $effect(() => { void filmId; termine = false; decompteAnnule = false; decompte = DELAI_SUIVANT; demarre = false; aLancer = prendreEnchainement(); });
  $effect(() => {
    if (!termine || !suivant || decompteAnnule || !autoSuivant) return;
    decompte = DELAI_SUIVANT;
    const i = setInterval(() => {
      decompte -= 1;
      if (decompte <= 0) { clearInterval(i); suivant?.action(); }
    }, 1000);
    return () => clearInterval(i);
  });

  let video = $state<HTMLVideoElement | null>(null);
  let plan = $state<PlanDeLecture | null>(null);
  let erreur = $state<string | null>(null);
  let audioChoisi = $state(-1);
  let sousTitresChoisis = $state('');
  let decalage = $state(0);
  const cleDecalage = $derived(serie ? `serie:${serie}` : filmId);
  let reprise = $state(0);
  let qualite = $state<ChoixQualite>(lirePrefs().qualite);
  // Plan relu à l'ouverture des réglages, pour l'état des versions allégées (le plan lu reste tel quel : la vidéo ne bouge pas).
  let frais = $state<PlanDeLecture | null>(null);
  let rechargement = $state(0);

  // Reprise : la position demandée, sinon celle où cet appareil s'était arrêté.
  // Une position serveur toute au début (premier envoi) ne l'emporte pas sur la reprise de cet appareil.
  let repriseAuto = $state(0);
  $effect(() => {
    audioChoisi = pisteAudio;
    const serveur = position >= DEBUT_IGNORE ? position : 0;
    const retenue = serveur > 0 ? 0 : lireReprise(filmId);
    reprise = serveur > 0 ? serveur : retenue;
    repriseAuto = retenue;
  });

  $effect(() => {
    const id = filmId;
    const audio = audioChoisi;
    const choix = qualite;
    void rechargement;
    plan = null;
    frais = null;
    erreur = null;
    let annule = false;
    chargerPlan(id, audio).then(
      (p) => {
        if (!annule) plan = appliquerQualite(p, choix, connexionFaible(connexionReseau()));
      },
      (e: unknown) => {
        if (!annule) erreur = e instanceof ErreurApi && e.statut === 404 ? 'Ce film n’existe plus ou ne t’est pas partagé.' : e instanceof ErreurApi ? e.message : 'Impossible de charger le film.';
      },
    );
    return () => {
      annule = true;
    };
  });

  $effect(() => {
    const v = video;
    const p = plan;
    if (!v || !p) return;
    const detacher = attacherLecture(v, p, { differe: aLaDemande && !untrack(() => demarre), lecture: aLancer });
    // `reprise` est lue au moment voulu, sans être suivie : une position arrivée tard ne rebranche pas la vidéo.
    const aLaMetadonnee = () => {
      if (reprise > 0) v.currentTime = reprise;
    };
    const surErreur = (e: Event) => {
      erreur = (e as CustomEvent<{ message: string }>).detail.message;
    };
    v.addEventListener('loadedmetadata', aLaMetadonnee, { once: true });
    v.addEventListener(EVENEMENT_ERREUR_LECTURE, surErreur);
    sousTitresChoisis = choisirSousTitres(p, lirePrefs().sousTitres, untrack(() => audioChoisi)) ?? '';
    return () => {
      v.removeEventListener(EVENEMENT_ERREUR_LECTURE, surErreur);
      detacher();
    };
  });

  // Position connue après le branchement (suivi du serveur arrivé tard) : appliquée tant que rien n'a été lu.
  $effect(() => {
    const r = reprise;
    const v = untrack(() => video);
    if (v && r > 0 && !untrack(() => demarre) && v.readyState >= 1 && v.currentTime === 0) v.currentTime = r;
  });

  $effect(() => {
    const v = video;
    if (!v || !plan) return;
    for (const piste of Array.from(v.querySelectorAll('track'))) piste.track.mode = piste.id === sousTitresChoisis ? 'showing' : 'disabled';
    decalage = lireDecalage(cleDecalage, sousTitresChoisis);
  });

  $effect(() => {
    const el = Array.from(video?.querySelectorAll('track') ?? []).find((t) => t.id === sousTitresChoisis);
    if (el && plan) decalerPiste(el, decalage);
  });

  /** `pas` positif = sous-titres plus tard ; `null` = remise à zéro. Retenu pour ce film et cette piste. */
  function decaler(pas: number | null): void {
    if (!sousTitresChoisis) return;
    decalage = pas === null ? 0 : bornerDecalage(decalage + pas);
    retenirDecalage(cleDecalage, sousTitresChoisis, decalage);
  }

  /** Même choix que dans les séances : l'appareil le retient pour les films suivants. */
  function retenirSousTitres(): void {
    const prefs = lirePrefs();
    ecrirePrefs({ ...prefs, sousTitres: decrireChoix(plan, sousTitresChoisis || null) });
  }

  // Menu des qualités : états relus à l'ouverture des réglages, version lue d'après le plan en cours.
  const planQualites = $derived(frais ?? plan);
  const versionsMenu = $derived(planQualites ? versionsAffichees(planQualites) : []);
  const aideQualite = $derived(planQualites ? aideQualites(planQualites, versionsMenu) : null);
  /** Version allégée lue, `null` pour l'originale. */
  const qualiteLue = $derived(plan ? qualiteRetenue(qualite, plan.qualites, connexionFaible(connexionReseau())) : null);

  /** La qualité ne touche pas au temps de lecture : le plan est rechargé à la position courante. */
  function changerQualite(q: ChoixQualite): void {
    if (q === qualite && (q === 'auto' || q === 'originale' || qualiteLue === q)) return; // déjà lue
    reprise = video?.currentTime ?? 0;
    if (q === qualite) rechargement++; // version devenue prête depuis : on relit le plan
    qualite = q;
    ecrirePrefs({ ...lirePrefs(), qualite: q });
  }

  /** Ouvre ou ferme les réglages ; à l'ouverture, relit l'état des versions allégées sans recharger la vidéo. */
  function basculerReglages(): void {
    menu = menu === 'reglages' ? null : 'reglages';
    const id = filmId;
    if (menu === 'reglages' && plan) chargerPlan(id, audioChoisi).then((p) => { if (id === filmId) frais = p; }, () => undefined);
  }

  function changerAudio(index: number): void {
    reprise = video?.currentTime ?? 0;
    audioChoisi = index;
  }

  const audioCourant = $derived(plan?.pistesAudio.find((p) => p.parDefaut)?.index);

  // ---- Commandes du lecteur ---------------------------------------------------------------------------------
  const reglages = lireReglages();
  let scene = $state<HTMLDivElement | null>(null);
  let racine = $state<HTMLDivElement | null>(null);
  let temps = $state(0);
  let duree = $state(0);
  // Génériques repérés par les chapitres du fichier : « Passer l'intro » pendant l'opening, « Épisode suivant » pendant l'ending.
  let segments = $state<Segment[]>([]);
  let finIntro = $state(0);
  $effect(() => {
    const id = filmId;
    segments = [];
    chargerSegments(id).then((s) => { if (id === filmId) segments = s; }, () => undefined);
  });
  const segmentCourant = $derived(segments.find((s) => temps >= s.debut && temps < s.fin - 0.5) ?? null);
  const enGenerique = $derived(segmentCourant?.type === 'ending');
  const introRetenue = $derived<Segment | null>(finIntro > 5 && !segments.some((x) => x.type !== 'ending') && temps < finIntro - 0.5 ? { type: 'opening', debut: 0, fin: finIntro } as Segment : null);
  const passable = $derived(segmentCourant && segmentCourant.type !== 'ending' ? segmentCourant : introRetenue);
  const libellePasser = (s: Segment): string => (s.type === 'resume' ? 'Passer le résumé' : "Passer l'intro");
  function passer(s: Segment): void { if (video) { video.currentTime = s.fin; temps = s.fin; } }
  const proposerSuivant = $derived(!!suivant && duree > 0 && (termine || enGenerique || (temps > 0 && duree - temps <= FENETRE_SUIVANT)));
  // Épisode suivant : préparé dès les 40 dernières secondes, pour que « Suivant » démarre tout de suite.
  let prechauffe = '';
  $effect(() => {
    const id = suivant?.filmId;
    if (id && id !== prechauffe && duree > 0 && duree - temps <= 40 && temps > 0) { prechauffe = id; void prechargerFilm(id); }
  });
  // Fin de l'intro retenue par série (bouton des réglages) : « Passer l'intro » dès le début des épisodes suivants.
  const cleIntro = $derived(serie ? `canape.intro.${serie}` : '');
  $effect(() => { finIntro = cleIntro ? Number(localStorage.getItem(cleIntro) ?? 0) || 0 : 0; });
  function marquerIntro(): void {
    if (!cleIntro || !video) return;
    finIntro = Math.round(video.currentTime);
    if (finIntro > 0) localStorage.setItem(cleIntro, String(finIntro)); else localStorage.removeItem(cleIntro);
    retour = { cle: Date.now(), texte: finIntro > 0 ? `Fin de l'intro retenue : ${formaterTemps(finIntro)}` : 'Intro oubliée' };
  }
  let tampon = $state(0);
  let enLecture = $state(false);
  let attente = $state(false);
  let volume = $state(reglages.volume);
  let coupe = $state(reglages.coupe);
  let vitesse = $state(reglages.vitesse);
  let autoSuivant = $state(reglages.autoplay);
  function basculerAutoSuivant(): void {
    autoSuivant = !autoSuivant;
    ecrireReglages({ volume, coupe, vitesse, autoplay: autoSuivant });
  }
  let menu = $state<'reglages' | 'aide' | 'file' | null>(null);
  let actif = $state(true);
  /** Le plein écran porte sur la page entière (pas sur le lecteur) : changer d'épisode recrée le lecteur sans jamais en sortir. */
  let pleinEcran = $state(typeof document !== 'undefined' && document.fullscreenElement === document.documentElement);
  let enImage = $state(false);
  let retour = $state<{ cle: number; texte: string } | null>(null);
  let tailleSt = $state(lirePrefs().tailleSousTitres);
  const peutImage = typeof document !== 'undefined' && document.pictureInPictureEnabled === true;
  let minuteurActif: ReturnType<typeof setTimeout> | undefined;
  let minuteurRetour: ReturnType<typeof setTimeout> | undefined;
  let derniereSauvegarde = 0;

  /** Les commandes se masquent 3 s après la dernière activité, mais seulement pendant la lecture. */
  const visibles = $derived(actif || !enLecture || menu !== null);

  function reveiller(): void {
    actif = true;
    clearTimeout(minuteurActif);
    minuteurActif = setTimeout(() => (actif = false), 3000);
  }

  function annoncer(texte: string): void {
    retour = { cle: (retour?.cle ?? 0) + 1, texte };
    clearTimeout(minuteurRetour);
    minuteurRetour = setTimeout(() => (retour = null), 900);
  }

  function lireOuPause(): void {
    const v = video;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  }

  function aller(s: number, annonce = true): void {
    const v = video;
    if (!v || !(duree > 0)) return;
    const avant = v.currentTime;
    v.currentTime = Math.max(0, Math.min(duree, s));
    temps = v.currentTime;
    if (annonce) annoncer(`${v.currentTime >= avant ? '+' : '−'}${Math.round(Math.abs(v.currentTime - avant))} s`);
  }
  const allerRelatif = (d: number): void => aller((video?.currentTime ?? 0) + d);

  function reglerVolume(v: number): void {
    const x = Math.max(0, Math.min(1, Math.round(v * 20) / 20));
    volume = x;
    coupe = false;
    if (video) { video.volume = x; video.muted = false; }
    ecrireReglages({ volume: x, coupe: false, vitesse, autoplay: autoSuivant });
  }
  function basculerSon(): void {
    coupe = !coupe;
    if (video) video.muted = coupe;
    ecrireReglages({ volume, coupe, vitesse, autoplay: autoSuivant });
  }
  function reglerVitesse(v: number): void {
    vitesse = v;
    if (video) video.playbackRate = v;
    ecrireReglages({ volume, coupe, vitesse: v, autoplay: autoSuivant });
    annoncer(texteVitesse(v));
  }

  async function basculerPleinEcran(): Promise<void> {
    const v = video as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else v?.webkitEnterFullscreen?.(); // iPhone : seul le plein écran natif de la vidéo existe
    } catch {
      /* refusé par le navigateur */
    }
  }
  async function basculerImage(): Promise<void> {
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video?.requestPictureInPicture();
    } catch {
      /* non pris en charge pour cette vidéo */
    }
  }

  /** Passe au choix suivant : aucun → première piste → … → aucun. */
  function suivantSousTitres(): void {
    const cles = ['', ...(plan?.sousTitres.map((s) => s.cle) ?? [])];
    if (cles.length < 2) return annoncer('Pas de sous-titres');
    sousTitresChoisis = cles[(cles.indexOf(sousTitresChoisis) + 1) % cles.length]!;
    retenirSousTitres();
    annoncer(sousTitresChoisis ? `Sous-titres : ${plan?.sousTitres.find((s) => s.cle === sousTitresChoisis)?.libelle ?? ''}` : 'Sous-titres coupés');
  }
  function changerTaille(t: typeof tailleSt): void {
    tailleSt = t;
    ecrirePrefs({ ...lirePrefs(), tailleSousTitres: t });
  }

  function clavier(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const cible = e.target as HTMLElement;
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(cible.tagName)) return;
    const bouton = cible.tagName === 'BUTTON' || cible.getAttribute('role') === 'slider';
    reveiller();
    const k = e.key;
    let pris = true;
    if ((k === ' ' && !bouton) || k === 'k') lireOuPause();
    else if (k === 'ArrowLeft' && cible.getAttribute('role') !== 'slider') allerRelatif(-5);
    else if (k === 'ArrowRight' && cible.getAttribute('role') !== 'slider') allerRelatif(5);
    else if (k === 'j') allerRelatif(-10);
    else if (k === 'l') allerRelatif(10);
    else if (k === 'ArrowUp' && !bouton) { reglerVolume(volume + 0.05); annoncer(`Volume ${Math.round(volume * 100)} %`); }
    else if (k === 'ArrowDown' && !bouton) { reglerVolume(volume - 0.05); annoncer(`Volume ${Math.round(volume * 100)} %`); }
    else if (k === 'm') { basculerSon(); annoncer(coupe ? 'Son coupé' : 'Son rétabli'); }
    else if (k === 'f') void basculerPleinEcran();
    else if (k === 'c' || k === 's') suivantSousTitres();
    else if (k === 'p' && peutImage) void basculerImage();
    else if (k === '>' || (k === '.' && e.shiftKey)) reglerVitesse(vitesseVoisine(vitesse, 1));
    else if (k === '<' || (k === ',' && e.shiftKey)) reglerVitesse(vitesseVoisine(vitesse, -1));
    else if (k === 'Home') aller(0);
    else if (k === 'End') aller(duree - 1, false);
    else if (/^[0-9]$/.test(k)) aller(positionDepuisChiffre(Number(k), duree), false);
    else if (k === '?') menu = menu === 'aide' ? null : 'aide';
    else if (k === 'Escape' && menu) menu = null;
    else pris = false;
    if (pris) e.preventDefault();
  }

  // Geste sur la scène : souris = un clic lit/pause, un double-clic plein écran ; doigt = un tap montre les commandes,
  // un double-tap à gauche/droite recule/avance de 10 s, au centre bascule le plein écran.
  let dernierTap = 0;
  let minuteurTap: ReturnType<typeof setTimeout> | undefined;
  function surScene(e: PointerEvent): void {
    // Les boutons posés sur l'image (grand bouton, reprise, épisode suivant) ont leur propre clic.
    if ((e.target as HTMLElement).closest('button, .commandes, .panneau')) return;
    if (menu) { menu = null; return; }
    if (e.pointerType !== 'touch') { lireOuPause(); return; }
    const maintenant = Date.now();
    const r = scene!.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (maintenant - dernierTap < 320) {
      clearTimeout(minuteurTap);
      dernierTap = 0;
      if (x < 0.35) allerRelatif(-10);
      else if (x > 0.65) allerRelatif(10);
      else void basculerPleinEcran();
    } else {
      dernierTap = maintenant;
      minuteurTap = setTimeout(() => { if (actif && enLecture) actif = false; else reveiller(); }, 320);
    }
  }

  function majTampon(): void {
    const v = video;
    if (!v) return;
    let fin = 0;
    for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime + 0.5 && v.buffered.end(i) > fin) fin = v.buffered.end(i);
    tampon = fin;
  }
  function surTemps(): void {
    const v = video;
    if (!v) return;
    temps = v.currentTime;
    // L'image avance : plus rien à attendre, même si le navigateur n'a pas signalé `playing` après `waiting`.
    if (!v.paused && !v.seeking && v.readyState >= 3 && v.currentTime > 0) { attente = false; demarre = true; }
    majTampon();
    if (v.duration > 0) connue = { filmId, temps: v.currentTime, duree: v.duration };
    // Position retenue au plus toutes les 5 s (et à la pause / la sortie).
    if (Date.now() - derniereSauvegarde > 5000) sauverReprise();
  }
  // Dernière position connue : à la fermeture, la vidéo est déjà détachée (temps remis à zéro), on ne peut plus la relire.
  let connue = { filmId: '', temps: 0, duree: 0 };
  function sauverReprise(immediat = false): void {
    const v = video;
    if (v && v.duration > 0 && v.currentTime > 0) connue = { filmId, temps: v.currentTime, duree: v.duration };
    if (!connue.filmId || !(connue.duree > 0)) return;
    derniereSauvegarde = Date.now();
    retenirReprise(connue.filmId, connue.temps, connue.duree);
    surProgres?.(connue.filmId, connue.temps, connue.duree, false, immediat);
  }

  // Un nouveau film ou une nouvelle vidéo : on repart d'un état propre (volume et vitesse retenus par l'appareil).
  $effect(() => {
    const v = video;
    if (!v) return;
    // Sans `untrack`, toucher au volume ou à la vitesse relançait cet effet et remettait la durée à zéro.
    untrack(() => { v.volume = volume; v.muted = coupe; v.playbackRate = vitesse; });
    temps = 0; duree = 0; tampon = 0;
    const surPleinEcran = (): void => { pleinEcran = document.fullscreenElement === document.documentElement; };
    const entree = (): void => { enImage = true; };
    const sortie = (): void => { enImage = false; };
    document.addEventListener('fullscreenchange', surPleinEcran);
    v.addEventListener('enterpictureinpicture', entree);
    v.addEventListener('leavepictureinpicture', sortie);
    return () => {
      sauverReprise(!termine); // à la sortie, la position part tout de suite (sauf film fini : la fin est déjà notée)
      document.removeEventListener('fullscreenchange', surPleinEcran);
      v.removeEventListener('enterpictureinpicture', entree);
      v.removeEventListener('leavepictureinpicture', sortie);
    };
  });

  // Commandes du système (notification média, écran verrouillé, touches multimédia).
  $effect(() => {
    const v = video;
    if (!v || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (titre && typeof MediaMetadata !== 'undefined') ms.metadata = new MediaMetadata({ title: titre, artist: 'Canapé' });
    const actions: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ['play', () => void v.play()],
      ['pause', () => v.pause()],
      ['seekbackward', (d) => allerRelatif(-(d.seekOffset ?? 10))],
      ['seekforward', (d) => allerRelatif(d.seekOffset ?? 10)],
      ['seekto', (d) => { if (d.seekTime != null) aller(d.seekTime, false); }],
    ];
    for (const [nom, fn] of actions) { try { ms.setActionHandler(nom, fn); } catch { /* action absente */ } }
    return () => {
      for (const [nom] of actions) { try { ms.setActionHandler(nom, null); } catch { /* action absente */ } }
      ms.metadata = null;
    };
  });

  // « Suivant » et « Précédent » du système (touches multimédia, CCS, Jarvis). Pas sur iPhone ni iPad : iOS les
  // montrerait sur l'écran verrouillé à la place de ±10 s.
  const iOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
  $effect(() => {
    if (!video || iOS || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const poser = (nom: MediaSessionAction, cible: { action: () => void } | null | undefined): void => {
      try { ms.setActionHandler(nom, cible ? () => cible.action() : null); } catch { /* action absente */ }
    };
    poser('nexttrack', suivant);
    poser('previoustrack', precedent);
    return () => { poser('nexttrack', null); poser('previoustrack', null); };
  });

  const retirer = declarerLecteur(() => aLancer || (!!video && (!video.paused || video.ended)));

  onDestroy(() => {
    retirer();
    clearTimeout(minuteurActif);
    clearTimeout(minuteurRetour);
    clearTimeout(minuteurTap);
  });
</script>

{#snippet voile()}
  {#if couverture}
    <div class="couverture" aria-hidden="true"><img class="flou" src={couverture} alt="" /><img src={couverture} alt="" /></div>
  {/if}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="lecteur" class:pseudo={pleinEcran} data-theme="sombre" bind:this={racine} onkeydown={clavier} role="group" aria-label="Lecteur vidéo" tabindex="-1" data-test="lecteur">
  {#if erreur}
    <EtatVide titre="Ce film ne se lit pas" texte={erreur} icone="alerte" />
  {:else if !plan}
    <div class="scene prepare">{@render voile()}<div class="dessus"><Chargement texte="Préparation de la lecture…" /></div></div>
  {:else}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="scene" class:masque={!visibles} class:plein={pleinEcran} bind:this={scene} onpointerup={surScene} onpointermove={reveiller}>
      <!-- svelte-ignore a11y_media_has_caption -->
      <video
        bind:this={video} playsinline preload={aLaDemande && !demarre ? 'none' : 'metadata'} data-taille-st={tailleSt} aria-label={titre || 'Film'}
        onplay={() => { enLecture = true; reveiller(); surLecture?.(); }} onpause={() => { enLecture = false; sauverReprise(!video?.ended); }}
        onended={() => { enLecture = false; termine = true; retenirReprise(filmId, 0, 0); surProgres?.(filmId, video?.duration ?? duree, video?.duration ?? duree, true); surFin?.(); }}
        ontimeupdate={surTemps} onprogress={majTampon} ondurationchange={() => (duree = video?.duration ?? 0)}
        onloadedmetadata={() => (duree = video?.duration ?? 0)}
        onwaiting={() => (attente = true)} onplaying={() => { attente = false; demarre = true; aLancer = false; }} oncanplay={() => (attente = false)} onseeked={() => { attente = false; sauverReprise(); }}
      ></video>
      {#if !demarre}{@render voile()}{/if}

      {#if attente || (enLecture && !demarre)}<div class="attente" role="status" aria-label="Chargement"><LoaderCircle size={44} class="tourne" /></div>{/if}
      {#if retour}{#key retour.cle}<div class="retour" aria-live="polite" data-test="retour">{retour.texte}</div>{/key}{/if}
      {#if !enLecture && !attente && temps === 0 && (duree > 0 || aLaDemande)}
        <button type="button" class="grand-lecture" onclick={lireOuPause} aria-label="Lire le film" data-test="grand-lecture"><Play size={44} fill="currentColor" /></button>
        {#if aLaDemande && reprise > 0}<p class="reprendre" data-test="reprendre-a">Reprise à {formaterTemps(reprise)}</p>{/if}
      {/if}
      {#if repriseAuto > 0 && temps > 0 && temps - repriseAuto < 8 && temps >= repriseAuto - 1}
        <div class="reprise" role="status" data-test="reprise">
          Reprise à {formaterTemps(repriseAuto)}
          <button type="button" onclick={() => { aller(0, false); repriseAuto = 0; }}>Recommencer</button>
        </div>
      {/if}

      {#if passable && !proposerSuivant}
        <div class="suivant" role="status" data-test="passer">
          <button type="button" class="plein-bouton" onclick={() => passer(passable)} data-test="passer-bouton">{libellePasser(passable)}</button>
        </div>
      {/if}
      {#if proposerSuivant && suivant}
        <div class="suivant" role="status" data-test="suivant">
          <span class="suivant-texte"><small>{termine && autoSuivant && !decompteAnnule ? `Dans ${decompte} s` : 'À suivre'}</small>{suivant.libelle}</span>
          <button type="button" class="plein-bouton" onclick={() => suivant?.action()} data-test="suivant-lire"><SkipForward size={18} /> Épisode suivant</button>
          {#if termine && !decompteAnnule}<button type="button" onclick={() => { decompteAnnule = true; }} data-test="suivant-annuler">Annuler</button>{/if}
        </div>
      {/if}

      <div class="commandes" data-test="commandes">
        <BarreTemps {temps} {duree} {tampon} {filmId} surAller={(s) => aller(s, false)} />
        <div class="rangee">
          {#if precedent}<button type="button" class="rond" onclick={() => precedent?.action()} aria-label="Précédent : {precedent.libelle}" title="Précédent : {precedent.libelle}" data-test="precedent-lecteur"><SkipBack size={22} /></button>{/if}
          <button type="button" class="rond principal" onclick={lireOuPause} aria-label={enLecture ? 'Pause' : 'Lecture'} title={enLecture ? 'Pause (espace)' : 'Lecture (espace)'} data-test="lecture">
            {#if enLecture}<Pause size={24} />{:else}<Play size={24} fill="currentColor" />{/if}
          </button>
          {#if suivant}<button type="button" class="rond" onclick={() => suivant?.action()} aria-label="Suivant : {suivant.libelle}" title="Suivant : {suivant.libelle}" data-test="suivant-lecteur"><SkipForward size={22} /></button>{/if}
          <button type="button" class="rond" onclick={() => allerRelatif(-10)} aria-label="Reculer de 10 secondes" title="Reculer de 10 s (J)" data-test="reculer"><RotateCcw size={22} /></button>
          <button type="button" class="rond" onclick={() => allerRelatif(10)} aria-label="Avancer de 10 secondes" title="Avancer de 10 s (L)" data-test="avancer"><RotateCw size={22} /></button>
          <span class="volume">
            <button type="button" class="rond" onclick={basculerSon} aria-label={coupe ? 'Rétablir le son' : 'Couper le son'} title="Son (M)" data-test="son">
              {#if coupe || volume === 0}<VolumeX size={22} />{:else if volume < 0.5}<Volume1 size={22} />{:else}<Volume2 size={22} />{/if}
            </button>
            <input type="range" min="0" max="1" step="0.05" value={coupe ? 0 : volume} oninput={(e) => reglerVolume(Number(e.currentTarget.value))} aria-label="Volume" data-test="volume" />
          </span>
          <span class="duree" aria-hidden="true">{formaterTemps(temps)} / {formaterTemps(duree > 0 ? duree : dureePrevue)}</span>
          <span class="espace"></span>
          {#if file.length > 1}
            <button type="button" class="rond" class:actif={menu === 'file'} onclick={() => { menu = menu === 'file' ? null : 'file'; }} aria-label="Liste de lecture" aria-expanded={menu === 'file'} title="Liste de lecture" data-test="file-lecteur"><ListVideo size={22} /></button>
          {/if}
          {#if vitesse !== 1}<button type="button" class="texte" onclick={() => reglerVitesse(1)} title="Revenir à la vitesse normale" data-test="vitesse-active">{texteVitesse(vitesse)}</button>{/if}
          {#if plan.sousTitres.length > 0}
            <button type="button" class="rond" class:actif={!!sousTitresChoisis} onclick={suivantSousTitres} aria-label="Sous-titres" aria-pressed={!!sousTitresChoisis} title="Sous-titres (C)" data-test="sous-titres"><Captions size={22} /></button>
          {/if}
          <button type="button" class="rond" class:actif={menu === 'reglages'} onclick={basculerReglages} aria-label="Réglages" aria-expanded={menu === 'reglages'} title="Réglages" data-test="reglages"><Settings size={22} /></button>
          {#if peutImage}
            <button type="button" class="rond" class:actif={enImage} onclick={basculerImage} aria-label="Image dans l’image" title="Image dans l’image (P)" data-test="image-dans-image"><PictureInPicture2 size={22} /></button>
          {/if}
          <button type="button" class="rond" onclick={basculerPleinEcran} aria-label={pleinEcran ? 'Quitter le plein écran' : 'Plein écran'} title="Plein écran (F)" data-test="plein-ecran">
            {#if pleinEcran}<Minimize size={22} />{:else}<Maximize size={22} />{/if}
          </button>
        </div>
      </div>

      {#if menu === 'reglages'}
        <div class="panneau" role="dialog" aria-label="Réglages du lecteur" data-test="panneau-reglages">
          <div class="champ">
            <span>Vitesse</span>
            <div class="choix" role="group" aria-label="Vitesse de lecture">
              {#each VITESSES as v (v)}<button type="button" class:choisi={vitesse === v} onclick={() => reglerVitesse(v)} data-test="vitesse-{v}">{v === 1 ? '1×' : texteVitesse(v)}</button>{/each}
            </div>
          </div>
          {#if suivant}
            <div class="champ">
              <span>Lecture auto du suivant</span>
              <button type="button" role="switch" class="interrupteur" class:choisi={autoSuivant} aria-checked={autoSuivant} aria-label="Lecture automatique de l'épisode suivant" onclick={basculerAutoSuivant} data-test="autoplay">{autoSuivant ? 'Activée' : 'Désactivée'}</button>
            </div>
          {/if}
          {#if plan.pistesAudio.length > 1}
            <label class="champ"><span>Langue</span>
              <select value={audioChoisi >= 0 ? audioChoisi : audioCourant} onchange={(e) => changerAudio(Number(e.currentTarget.value))}>
                {#each plan.pistesAudio as p (p.index)}<option value={p.index}>{p.libelle}</option>{/each}
              </select>
            </label>
          {/if}
          {#if plan.originale}
            <div class="champ">
              <span>Qualité</span>
              <div class="choix" role="group" aria-label="Qualité de la vidéo">
                {#if versionsMenu.length > 0}
                  <button type="button" class:choisi={qualite === 'auto'} onclick={() => changerQualite('auto')} data-test="qualite-auto">Auto · {qualiteLue ?? 'originale'}</button>
                {/if}
                <button type="button" class:choisi={qualiteLue === null && (qualite !== 'auto' || versionsMenu.length === 0)} onclick={() => changerQualite('originale')} data-test="qualite-originale">Originale · {plan.originale.hauteur}p</button>
                {#each [...versionsMenu].reverse() as v (v.qualite)}
                  <button type="button" class:choisi={qualite !== 'auto' && qualiteLue === v.qualite} disabled={v.etat !== 'prete'} onclick={() => changerQualite(v.qualite)} data-test="qualite-{v.qualite}">{v.qualite}</button>
                {/each}
              </div>
              {#if aideQualite}<small class="doux" data-test="qualite-aide">{aideQualite}</small>{/if}
            </div>
          {/if}
          {#if plan.sousTitres.length > 0}
            <label class="champ"><span>Sous-titres</span>
              <select bind:value={sousTitresChoisis} onchange={retenirSousTitres}>
                <option value="">Aucun</option>
                {#each plan.sousTitres as s (s.cle)}<option value={s.cle}>{s.libelle}</option>{/each}
              </select>
            </label>
            <div class="champ">
              <span>Taille</span>
              <div class="choix" role="group" aria-label="Taille des sous-titres">
                {#each TAILLES_SOUS_TITRES as t (t.taille)}<button type="button" class:choisi={tailleSt === t.taille} onclick={() => changerTaille(t.taille)} data-test="taille-{t.taille}">{t.libelle}</button>{/each}
              </div>
            </div>
          {/if}
          {#if sousTitresChoisis}
            <div class="champ">
              <span>Décalage</span>
              <span class="decalage" role="group" aria-label="Décalage des sous-titres">
                <button type="button" onclick={() => decaler(-PAS_DECALAGE)} aria-label="Sous-titres 0,5 seconde plus tôt" data-test="st-plus-tot">Plus tôt</button>
                <output aria-live="polite" data-test="st-decalage">{texteDecalage(decalage)}</output>
                <button type="button" onclick={() => decaler(PAS_DECALAGE)} aria-label="Sous-titres 0,5 seconde plus tard" data-test="st-plus-tard">Plus tard</button>
                {#if decalage !== 0}<button type="button" onclick={() => decaler(null)} data-test="st-decalage-zero">Remettre à zéro</button>{/if}
              </span>
            </div>
          {/if}
          {#if plan.sousTitresImage?.length}
            <p class="doux">Certains sous-titres sont des images : ils ne peuvent pas s’afficher ici.</p>
          {/if}
          {#if serie}
            <button type="button" class="lien" onclick={marquerIntro} data-test="marquer-intro">{finIntro > 0 ? `Intro retenue jusqu'à ${formaterTemps(finIntro)} · la remplacer ici` : "Marquer la fin de l'intro ici (toute la série)"}</button>
          {/if}
          <button type="button" class="lien" onclick={() => { menu = 'aide'; racine?.focus(); }} data-test="aide"><Keyboard size={16} aria-hidden="true" /> Raccourcis clavier</button>
        </div>
      {:else if menu === 'file'}
        <div class="panneau file" role="dialog" aria-label="Liste de lecture" data-test="panneau-file">
          <h3>À suivre</h3>
          {#if modes}
            <div class="modes">
              <button type="button" class:actif={modes.aleatoire} aria-pressed={modes.aleatoire} onclick={modes.basculerAleatoire} data-test="mode-aleatoire"><Shuffle size={16} /> Aléatoire</button>
              <button type="button" class:actif={modes.boucle} aria-pressed={modes.boucle} onclick={modes.basculerBoucle} data-test="mode-boucle"><Repeat size={16} /> Boucle</button>
            </div>
          {/if}
          <ol>
            {#each file as e (e.id)}
              <li>
                <button type="button" class:courant={e.id === filmId} aria-current={e.id === filmId ? 'true' : undefined} onclick={() => { menu = null; if (e.id !== filmId) e.action(); }} data-test="file-lecteur-element">
                  <span class="nom">{e.libelle}</span>
                  <small>{e.id === filmId ? 'En cours' : e.vu ? 'Vu' : (e.detail ?? '')}</small>
                </button>
              </li>
            {/each}
          </ol>
        </div>
      {:else if menu === 'aide'}
        <div class="panneau aide" role="dialog" aria-label="Raccourcis clavier" data-test="panneau-aide">
          <dl>
            <dt>Espace · K</dt><dd>Lecture / pause</dd>
            <dt>← →</dt><dd>5 s en arrière / avant</dd>
            <dt>J · L</dt><dd>10 s en arrière / avant</dd>
            <dt>↑ ↓</dt><dd>Volume</dd>
            <dt>M</dt><dd>Couper le son</dd>
            <dt>0 – 9</dt><dd>Aller à 0 – 90 % du film</dd>
            <dt>&lt; &gt;</dt><dd>Vitesse plus lente / rapide</dd>
            <dt>C</dt><dd>Sous-titres suivants</dd>
            <dt>F</dt><dd>Plein écran</dd>
            <dt>P</dt><dd>Image dans l’image</dd>
            <dt>?</dt><dd>Cette aide</dd>
          </dl>
          <p class="doux">Sur téléphone : double-tap à gauche ou à droite pour 10 s, au centre pour le plein écran.</p>
        </div>
      {/if}
    </div>
    <p class="raison" aria-live="polite">{plan.raison}</p>
  {/if}
</div>

<style>
  .lecteur { display: grid; gap: var(--espace-2); padding: var(--e-3); border-radius: var(--r-l); background: var(--fond); outline: none; }
  .lecteur.pseudo { position: fixed; inset: 0; z-index: 2000; width: auto; height: auto; padding: 0; border-radius: 0; background: #000; align-content: center; }
  .scene { position: relative; overflow: hidden; border-radius: var(--rayon); background: #000; color: #fff; line-height: 0; }
  .scene.plein { border-radius: 0; height: 100vh; }
  /* Cadre 16:9 fixé d'avance : rien ne saute quand la vidéo se charge. La page peut fixer la hauteur maximale. */
  video { display: block; width: 100%; aspect-ratio: 16 / 9; max-height: var(--lecteur-hauteur-max, 80vh); background: #000; }
  .scene.prepare { display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; max-height: var(--lecteur-hauteur-max, 80vh); line-height: 1.4; }
  .dessus { position: relative; }
  /* Couverture : l'image entière au centre, sur un fond flou tiré d'elle-même (une affiche en hauteur reste lisible). */
  .couverture { position: absolute; inset: 0; overflow: hidden; pointer-events: none; background: #000; }
  .couverture img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  .couverture .flou { object-fit: cover; transform: scale(1.12); filter: blur(28px) brightness(0.45); }
  .reprendre { position: absolute; left: 50%; top: calc(50% + 56px); transform: translateX(-50%); margin: 0; padding: 4px 12px; border-radius: 999px; background: rgba(0, 0, 0, 0.62); font-size: 0.9rem; line-height: 1.3; white-space: nowrap; pointer-events: none; font-variant-numeric: tabular-nums; }
  .scene.plein video { height: 100%; max-height: none; }
  video[data-taille-st='petite']::cue { font-size: 75%; }
  video[data-taille-st='grande']::cue { font-size: 140%; }
  .scene.masque { cursor: none; }
  .scene.masque .commandes { opacity: 0; pointer-events: none; transform: translateY(8px); }

  .commandes { position: absolute; left: 0; right: 0; bottom: 0; padding: var(--espace-2) var(--espace-3) var(--espace-2); background: rgba(0, 0, 0, 0.62); line-height: 1.2; transition: opacity 160ms, transform 160ms; }
  .rangee { display: flex; align-items: center; gap: var(--espace-1); flex-wrap: wrap; }
  .espace { flex: 1; }
  .duree { font-variant-numeric: tabular-nums; font-size: 0.85rem; margin-left: var(--espace-2); white-space: nowrap; }
  .rond, .texte { display: inline-grid; place-items: center; min-width: 44px; height: 44px; padding: 0 var(--espace-2); border: 0; border-radius: var(--rayon-s); background: transparent; color: inherit; cursor: pointer; font: inherit; }
  .texte { font-size: 0.85rem; font-variant-numeric: tabular-nums; }
  .rond:hover, .texte:hover { background: rgba(255, 255, 255, 0.14); }
  .rond:focus-visible, .texte:focus-visible, .panneau button:focus-visible, .grand-lecture:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
  .rond.actif { background: rgba(255, 255, 255, 0.22); }
  .volume { display: inline-flex; align-items: center; }
  .volume input { width: 0; opacity: 0; transition: width 160ms, opacity 160ms; accent-color: #fff; }
  .volume:hover input, .volume:focus-within input { width: 90px; opacity: 1; margin-right: var(--espace-2); }
  @media (hover: none) { .volume input { display: none; } }

  .attente, .grand-lecture, .retour { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); }
  .attente { pointer-events: none; display: grid; place-items: center; width: 84px; height: 84px; border-radius: 50%; background: rgba(0, 0, 0, 0.5); }
  .attente :global(.tourne) { animation: tourne 0.9s linear infinite; }
  @keyframes tourne { to { rotate: 360deg; } }
  .grand-lecture { display: grid; place-items: center; width: 84px; height: 84px; border: 0; border-radius: 50%; background: rgba(0, 0, 0, 0.6); color: #fff; cursor: pointer; }
  .retour { padding: var(--espace-2) var(--espace-4); border-radius: var(--rayon); background: rgba(0, 0, 0, 0.7); font-size: 1.1rem; pointer-events: none; animation: s-efface 900ms forwards; }
  @keyframes s-efface { 0%, 70% { opacity: 1; } 100% { opacity: 0; } }
  .suivant { position: absolute; right: var(--espace-3); bottom: 120px; z-index: 2; display: flex; gap: var(--espace-2); align-items: center; flex-wrap: wrap; max-width: calc(100% - 2 * var(--espace-3)); padding: var(--espace-2) var(--espace-3); border-radius: var(--rayon); background: rgba(20, 20, 20, 0.92); border: 1px solid rgba(255, 255, 255, 0.18); font-size: 0.95rem; line-height: 1.3; }
  .suivant-texte { display: grid; margin-right: var(--espace-2); }
  .suivant-texte small { color: rgba(255, 255, 255, 0.65); }
  .suivant button { display: inline-flex; align-items: center; gap: var(--espace-2); min-height: 40px; border: 1px solid rgba(255, 255, 255, 0.5); border-radius: var(--rayon-s); background: transparent; color: inherit; padding: var(--espace-1) var(--espace-3); font: inherit; cursor: pointer; }
  .suivant .plein-bouton { background: #fff; color: #111; border-color: #fff; font-weight: 600; }
  .reprise { position: absolute; left: var(--espace-3); top: var(--espace-3); display: flex; gap: var(--espace-3); align-items: center; padding: var(--espace-2) var(--espace-3); border-radius: var(--rayon); background: rgba(0, 0, 0, 0.75); font-size: 0.9rem; }
  .reprise button { border: 1px solid rgba(255, 255, 255, 0.5); border-radius: var(--rayon-s); background: transparent; color: inherit; padding: var(--espace-1) var(--espace-2); font: inherit; cursor: pointer; }

  .panneau { position: absolute; right: var(--espace-3); bottom: 120px; width: min(360px, calc(100% - 2 * var(--espace-3))); max-height: calc(100% - 140px); overflow: auto; display: grid; gap: var(--espace-3); padding: var(--espace-3); border-radius: var(--rayon); background: rgba(20, 20, 20, 0.96); border: 1px solid rgba(255, 255, 255, 0.14); font-size: 0.9rem; line-height: 1.35; }
  .champ { display: grid; gap: var(--espace-1); }
  .champ > span:first-child { color: rgba(255, 255, 255, 0.65); font-size: 0.8rem; }
  .choix { display: flex; flex-wrap: wrap; gap: var(--espace-1); }
  .choix button, .decalage button { padding: var(--espace-1) var(--espace-2); min-height: 32px; border: 1px solid rgba(255, 255, 255, 0.25); border-radius: var(--rayon-s); background: transparent; color: inherit; font: inherit; cursor: pointer; }
  .choix button.choisi { background: #fff; color: #000; border-color: #fff; }
  .interrupteur { justify-self: start; padding: var(--espace-1) var(--espace-2); min-height: 32px; border: 1px solid rgba(255, 255, 255, 0.25); border-radius: var(--rayon-s); background: transparent; color: inherit; font: inherit; cursor: pointer; }
  .interrupteur.choisi { background: #fff; color: #000; border-color: #fff; }
  .choix button:disabled { opacity: 0.4; cursor: not-allowed; }
  .champ small { font-size: 0.78rem; line-height: 1.3; }
  .decalage { display: inline-flex; flex-wrap: wrap; gap: var(--espace-2); align-items: center; }
  .decalage output { min-width: 4.5em; text-align: center; font-variant-numeric: tabular-nums; }
  select { background: var(--fond-3); color: var(--creme); border: 1px solid var(--bordure); border-radius: var(--rayon-s); padding: var(--espace-1) var(--espace-2); min-height: 36px; }
  .lien { display: inline-flex; gap: var(--espace-2); align-items: center; justify-self: start; border: 0; background: transparent; color: rgba(255, 255, 255, 0.75); font: inherit; cursor: pointer; padding: var(--espace-1) 0; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: var(--espace-1) var(--espace-4); margin: 0; }
  dt { font-variant-numeric: tabular-nums; font-weight: 600; }
  dd { margin: 0; color: rgba(255, 255, 255, 0.8); }
  .panneau p { margin: 0; }
  .panneau.file { width: min(420px, calc(100% - 2 * var(--espace-3))); gap: var(--espace-2); }
  .modes { display: flex; gap: var(--espace-2); }
  .modes button { display: inline-flex; align-items: center; gap: var(--espace-1); min-height: 36px; padding: var(--espace-1) var(--espace-3); border: 1px solid rgba(255, 255, 255, 0.25); border-radius: var(--rayon-s); background: transparent; color: inherit; font: inherit; cursor: pointer; }
  .modes button.actif { background: #fff; color: #111; border-color: #fff; }
  .panneau.file h3 { margin: 0; font-size: 0.95rem; }
  .panneau.file ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .panneau.file li button { display: flex; justify-content: space-between; gap: var(--espace-3); align-items: center; width: 100%; min-height: 44px; padding: var(--espace-2) var(--espace-3); border: 0; border-radius: var(--rayon-s); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .panneau.file li button:hover { background: rgba(255, 255, 255, 0.1); }
  .panneau.file li button.courant { background: rgba(255, 255, 255, 0.16); font-weight: 600; }
  .panneau.file small { color: rgba(255, 255, 255, 0.65); white-space: nowrap; }

  .doux { color: rgba(255, 255, 255, 0.65); }
  .raison { margin: 0; color: var(--doux); font-size: 0.9rem; }
  .lecteur.pseudo .raison { display: none; }

  @media (max-width: 640px) {
    .commandes { padding: var(--espace-1) var(--espace-2); }
    .duree { display: none; }
    .rond, .texte { min-width: 40px; height: 40px; padding: 0 var(--espace-1); }
    .panneau { right: var(--espace-2); bottom: 110px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .commandes, .volume input { transition: none; }
    .retour { animation: none; }
    .attente :global(.tourne) { animation-duration: 3s; }
  }
</style>
