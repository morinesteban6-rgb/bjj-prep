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
