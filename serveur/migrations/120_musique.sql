-- Musique : un titre (audio) ou un clip (vidéo) est une ligne de `films` de catégorie « musique ».
ALTER TABLE films ADD COLUMN categorie TEXT NOT NULL DEFAULT 'film';
ALTER TABLE films ADD COLUMN artiste TEXT;
ALTER TABLE films ADD COLUMN album TEXT;
ALTER TABLE films ADD COLUMN piste INTEGER;
