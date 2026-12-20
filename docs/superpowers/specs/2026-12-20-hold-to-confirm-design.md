# Étape 105 : maintenir pour confirmer

## Origine
Vidéo partagée par l'utilisateur (« 10 transitions… »). Gardé pour l'appli au doigt : maintenir pour confirmer (cette étape), l'onglet qui s'étire, l'interrupteur écrasé, le menu qui sort du bouton, le bouton qui devient une barre, le cœur liquide. Écarté : bouton magnétique et inclinaison selon la vitesse (souris), recherche qui se déroule, chargement à relais.

## Comportement
- `hold.js` : les boutons `.hold` se remplissent (fond rouge translucide, de gauche à droite, 900 ms) tant que le doigt reste appuyé. Lâcher, glisser ou défiler avant la fin : le remplissage se vide, rien ne se passe.
- Au bout : petite vibration, petit rebond, puis l'action. Le clic natif qui suit le lâcher est avalé.
- Simple tap : le bouton tremble et un toast dit « Garde le doigt appuyé pour confirmer ».
- Clavier / lecteur d'écran (clic sans pointeur, `detail === 0`) : la boîte de confirmation classique.
- `holdDecision({held, detail})` → 'go' | 'ask' | 'hint' ; `holdOk(btn, question)` remplace `confirm(question)`.

## Boutons concernés
Supprimer une séance ou un entraînement de JJB (Historique), supprimer une séance perso, « Supprimer sans enregistrer », retirer un ami, arrêter le chrono de rounds. Déconnexion et « tout effacer » gardent leur boîte de dialogue (texte explicatif).

## Tests
`tests/hold.test.js`, e2e étape 105, test navigateur t_hold (tap, lâché trop tôt, tenu, clavier) ; tests navigateur existants mis à jour (appui tenu au lieu d'accepter une boîte de dialogue).
