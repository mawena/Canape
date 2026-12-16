CREATE TABLE preparations_qualites (                   -- versions allégées, tirées d'une préparation prête
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  piste_audio INTEGER NOT NULL,
  qualite TEXT NOT NULL CHECK (qualite IN ('480p','720p','1080p')),
  etat TEXT NOT NULL CHECK (etat IN ('attente','encours','prete','erreur')),
  progression REAL NOT NULL DEFAULT 0, fichier TEXT, taille INTEGER,
  cree_le TEXT NOT NULL, termine_le TEXT, erreur TEXT,
  PRIMARY KEY (film_id, piste_audio, qualite)
);
