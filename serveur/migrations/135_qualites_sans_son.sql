-- Les versions 480p/720p préparées avant la 1.58.4 n'avaient aucune piste audio (mauvais -map) : on les refait.
UPDATE preparations_qualites SET etat = 'attente', progression = 0, erreur = NULL, cree_le = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE etat = 'prete';
