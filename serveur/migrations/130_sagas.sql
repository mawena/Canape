-- Sagas manuelles : regroupements choisis à la main, imbriquables (sous-sagas). Un film appartient à une seule saga.
CREATE TABLE sagas (
  id TEXT PRIMARY KEY,
  proprietaire_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES sagas(id) ON DELETE CASCADE,
  nom TEXT NOT NULL,
  cree_le TEXT NOT NULL,
  maj_le TEXT NOT NULL
);
CREATE INDEX sagas_proprietaire ON sagas (proprietaire_id);
CREATE INDEX sagas_parent ON sagas (parent_id);
CREATE TABLE sagas_films (
  saga_id TEXT NOT NULL REFERENCES sagas(id) ON DELETE CASCADE,
  rang INTEGER NOT NULL,
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  PRIMARY KEY (saga_id, rang),
  UNIQUE (film_id, saga_id)
);
CREATE INDEX sagas_films_film ON sagas_films (film_id);
