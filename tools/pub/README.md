# Vidéos de pub

Style proposé (à valider) : nuit violette, perso 3D et une ceinture de JJB lumineuse qui sert de fil rouge.

    node ecrans.js            # captures de l'appli (serveur local sur le port 8765) : e_*.png
    python barre.py           # ajoute la barre d'état iPhone : i_*.png
    ./rendu.sh 810 40         # 4 images Blender (il faut tools/blender/mascotte.blend) : l_*.png
    node textes.js            # textes et planche

`look.py` contient les briques : `rubis` (la ceinture), `tel` (l'iPhone), `perso`, `tatami`, `fond`.
