-- Collection TMDB d'un film (« Saga Harry Potter ») : sert à regrouper les sagas dont les titres n'ont pas de base commune.
-- collection_nom vaut '' quand TMDB n'en connaît pas (déjà vérifié), NULL tant que ce n'est pas vérifié.
ALTER TABLE films ADD COLUMN collection_id INTEGER;
ALTER TABLE films ADD COLUMN collection_nom TEXT;
