-- Playlists : des listes de films personnelles et ordonnées (lecture enchaînée, programme d'une séance).
CREATE TABLE playlists (
  id TEXT PRIMARY KEY,
  proprietaire_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  nom TEXT NOT NULL,
  cree_le TEXT NOT NULL,
  maj_le TEXT NOT NULL
);
CREATE INDEX playlists_proprietaire ON playlists (proprietaire_id);
CREATE TABLE playlists_films (
  playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  rang INTEGER NOT NULL,
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  PRIMARY KEY (playlist_id, rang),
  UNIQUE (playlist_id, film_id)
);
CREATE INDEX playlists_films_film ON playlists_films (film_id);
