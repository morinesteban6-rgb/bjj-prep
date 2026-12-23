# Vidéos de pub

Style : nuit violette, perso 3D et une ceinture de JJB lumineuse qui sert de fil rouge.

    node ecrans.js            # captures de l'appli (serveur local sur le port 8765) : e_*.png
    python barre.py           # ajoute la barre d'état iPhone : i_*.png

Images de style :

    ./rendu.sh 810 40         # 4 images Blender (il faut tools/blender/mascotte.blend) : l_*.png
    node textes.js            # textes et planche

Vidéo stylée (16 s, 1080 x 1920, 24 images par seconde, coupes sur la musique) :

    LARG=810 ECH=9 python film.py im 0 384      # images 3D, reprend où ça s'est arrêté
    node titres.js tx                           # textes animés, fond transparent
    python son.py son.wav                       # musique et bruitages faits ici, sans droits
    python montage.py im tx son.wav pub.mp4     # éclat, transitions, textes, son

`briques.py` contient les briques : `rubis` (la ceinture), `tel` (l'iPhone), `perso`, `tatami`, `fond`.
La voix off est dans `voix/`.

## Pub « sport pro » (22 s, sans personnage, tatami et kimono)

1. `node prises.js <prises> chrono|seance|serie|compet|jjb|cartes|nutrition|ceinture|murs` : l'appli filmée en marche (serveur local sur 8765), puis `python barres.py <prises>` pour la barre d'état iPhone.
2. `PRISES=<prises> LARG=1080 DECOR=70 ECH=10 python pro.py <images> 0 528` : décor de salle et mouvements de caméra (Blender pour le décor ; les écrans sont projetés à part, sans débruitage, pour rester nets).
3. `node titres_pro.js <titres>`, `python son_pro.py son.wav`, puis `python montage_pro.py <images> <titres> son.wav pub.mp4`.

## Pub à voix off (anglais, 26 s)

`voix/dire_en.py 9` (voix) → `son_voix.py` (musique et calage) ; `prises_voix.js` puis `barres.py` (écrans), `decor_voix.py` (décor), `titres_voix.js` (sous-titres) → `montage_voix.py`.
La mention « AI-generated voice » du carton de fin est demandée par la licence de la voix : la garder.
