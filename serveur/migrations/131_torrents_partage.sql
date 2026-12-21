-- Partage prévu des films d'un téléchargement (appliqué à l'import, ou tout de suite s'il est fini).
ALTER TABLE telechargements ADD COLUMN visibilite TEXT NOT NULL DEFAULT 'prive';
ALTER TABLE telechargements ADD COLUMN partages TEXT NOT NULL DEFAULT '[]';
