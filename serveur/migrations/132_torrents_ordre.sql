-- Ordre de la file d'attente des téléchargements : le plus petit passe en premier, chacun peut être déplacé.
ALTER TABLE telechargements ADD COLUMN ordre INTEGER NOT NULL DEFAULT 0;
UPDATE telechargements SET ordre = rowid;
