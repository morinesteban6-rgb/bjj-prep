# Étape 80 : demandes d'amis

## Problème
Avant, entrer le code d'un ami (ou ouvrir son lien) faisait de vous des amis tout de suite : l'autre n'avait rien à accepter.

## Règles
- Entrer le code de quelqu'un, ou ouvrir son lien, **envoie une demande**.
- L'autre la voit en haut de l'onglet Amis (carte dorée, point sur l'onglet) et l'accepte ou la refuse.
- Si les deux se sont envoyé une demande, la seconde fait d'eux des amis tout de suite (pas besoin d'accepter deux fois).
- Demandes envoyées : listées sous « Ajouter un ami », avec « Annuler ».
- 50 demandes en attente au plus, 200 amis au plus.

## Serveur (supabase/social.sql, à relancer en entier)
- Table `friend_requests (from_user, to_user)` : lecture et suppression par les deux personnes concernées, aucune création directe (seulement par la fonction).
- `add_friend(code)` renvoie `{status: sent | friends | already, user_id, pseudo}` ou `{error}`.
- `list_friend_requests()` : demandes reçues (`incoming: true`) et envoyées avec le pseudo de l'autre (les profils ne sont visibles qu'entre amis, d'où la fonction).
- `answer_friend_request(other, accept)`.
- Annuler : `DELETE /rest/v1/friend_requests?from_user=eq.moi&to_user=eq.X`.
- Ancien script sans demandes : `add_friend` renvoyait seulement `{user_id, pseudo}` ; l'app l'affiche alors comme un ajout direct (« Tu es maintenant ami avec… »), ce qui était le cas.

## Tests
- `supabase/test/run.sh` : schema.sql et social.sql sur un vrai Postgres avec un faux `auth.uid()`. Le script est lancé deux fois (on peut le relancer sans risque). Scénarios : demandes, acceptation, refus, demandes croisées, annulation, erreurs ; fil, Oss, défis (une seule victoire), un inconnu ne voit rien et ne peut ni défier ni insérer de demande directement.
- tests/social.test.js : `friendAddMessage`.
- Navigateur (deux téléphones) : demande par lien, carte de Léa, acceptation, annulation, refus.
