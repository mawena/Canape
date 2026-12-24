-- Évite de lire la Storage Box à chaque liste de films :
--  - images_version : date (en secondes) de la dernière écriture de l'affiche / du fond, sert de ?v= ; remplie à l'écriture des images ;
--  - segments : chapitres du fichier (JSON), lus une seule fois par ffprobe ; NULL tant qu'ils ne sont pas lus.
ALTER TABLE films ADD COLUMN images_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE films ADD COLUMN segments TEXT;
UPDATE films SET images_version = CAST(strftime('%s', ajoute_le) AS INTEGER) WHERE affiche IS NOT NULL OR fond IS NOT NULL;
