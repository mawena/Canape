// File de lecture de la musique (partagée par la page Musique et la barre de lecture du layout).
import type { Film } from '@canape/partage';

class LecteurMusique {
  file = $state<Film[]>([]);
  index = $state(-1);
  enLecture = $state(false);
  temps = $state(0);
  duree = $state(0);
  aleatoire = $state(false);
  /** Posé par la barre de lecture : l'élément <audio> unique de l'application. */
  audio: HTMLAudioElement | null = null;

  get courant(): Film | null { return this.file[this.index] ?? null; }

  jouer(file: Film[], index: number): void {
    this.file = file; this.index = index; this.temps = 0; this.duree = file[index]?.duree ?? 0;
    queueMicrotask(() => void this.audio?.play().catch(() => { this.enLecture = false; }));
  }
  basculer(): void {
    if (!this.audio || !this.courant) return;
    if (this.audio.paused) void this.audio.play().catch(() => undefined); else this.audio.pause();
  }
  suivant(auto = false): void {
    if (!this.file.length) return;
    let n = this.aleatoire ? Math.floor(Math.random() * this.file.length) : this.index + 1;
    if (n >= this.file.length) { if (auto) { this.enLecture = false; return; } n = 0; }
    this.jouer(this.file, n);
  }
  precedent(): void {
    if (this.audio && this.audio.currentTime > 3) { this.audio.currentTime = 0; return; }
    if (this.index > 0) this.jouer(this.file, this.index - 1);
  }
  chercher(s: number): void { if (this.audio) this.audio.currentTime = s; }
  arreter(): void { this.audio?.pause(); this.file = []; this.index = -1; this.enLecture = false; }
}
export const lecteurMusique = new LecteurMusique();
