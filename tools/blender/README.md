# Personnage 3D des exercices

Création originale pour BJJ Prep : un combattant en kimono qui montre les 125 exercices. Tout est généré
par script, sans modèle à télécharger. Ces outils ne sont pas embarqués dans l'appli.

    cd tools/blender
    uv venv -p 3.13 venv && uv pip install -p venv/bin/python bpy==5.3.1 scikit-image scipy pillow
    venv/bin/python debout.py 512                    # construit le perso (perso.blend)
    ./voir.sh sq/essai.png squat_pdc,pompes          # aperçu rapide de quelques exercices
    ./tout.sh 4                                      # rendu final de tout ce qui manque (environ 1 h)
    venv/bin/python donnees.py                       # écrit perso3d-data.js

- `perso.py` : formes, matières et squelette. Le relancer par `debout.py` après chaque changement.
- `moteur.py` : place le corps dans une pose, dessine le matériel, cadre la caméra et ajoute l'ombre.
- `exos.py` : les poses clés de chaque exercice, son matériel et l'angle de vue.
- `lot.py` : rendu en lot. Chaque exercice donne `assets/perso3d/<id>-couleur.webp` (tenue neutre) et
  `<id>-masque.webp` (veste, pantalon, ceinture empilés), teintés dans l'appli par `perso3d.js`.

Pour refaire un exercice : effacer `sq/<id>.json`, puis `./tout.sh`. Si des images déjà publiées changent,
changer aussi `CACHE_3D` dans `sw.js`, sinon les téléphones gardent les anciennes.
