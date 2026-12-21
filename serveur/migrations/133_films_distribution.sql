-- Distribution d'un film : réalisateurs, acteurs, pays (listes JSON de noms, remplies par TMDB ou à la main).
ALTER TABLE films ADD COLUMN realisateurs TEXT;
ALTER TABLE films ADD COLUMN acteurs TEXT;
ALTER TABLE films ADD COLUMN pays TEXT;
