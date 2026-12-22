# Personnage 3D des exercices

Création originale pour BJJ Prep : figurine en kimono bleu, ceinture blanche. Tout est généré par
script, sans fichier à télécharger. Ces outils ne sont pas embarqués dans l'appli.

    cd tools/blender
    uv venv -p 3.13 venv && uv pip install -p venv/bin/python bpy==5.3.1 scikit-image scipy pillow
    venv/bin/python squat.py 64 1 0                  # crée le perso, l'anime, écrit squat_pdc.blend
    venv/bin/python rendu.py 512 28 45 0,1,2,…,23    # images : taille, qualité, angle, numéros
    venv/bin/python monter.py                        # ombre + boucle squat_pdc.webp

Pour l'appli (couleurs du joueur) :

    venv/bin/python rendu.py 512 28 45 0,1,2,…,23 neutre
    venv/bin/python rendu.py 512 10 45 0,1,2,…,23 masque
    venv/bin/python planches.py squat_pdc            # écrit assets/perso3d, affiche la ligne à mettre dans perso3d.js

- `perso.py` : formes, matières (`CEINTURES` pour la couleur de ceinture), squelette, `poser()`.
- `squat.py` : la pose du squat selon l'avancement (0 debout, 1 en bas). À copier pour un autre exercice.
