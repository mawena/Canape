-- Séries : un épisode est un film dont le titre est celui de la série, avec sa saison et son numéro.
ALTER TABLE films ADD COLUMN saison INTEGER;
ALTER TABLE films ADD COLUMN episode INTEGER;
