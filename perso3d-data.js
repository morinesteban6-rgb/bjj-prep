/* Mesures des planches du perso 3D (écrit par tools/blender/donnees.py, ne pas modifier à la main).
   mode : façon de jouer le mouvement ; n : nombre d'images ; w × h : taille d'une image ; pas : ms par image. */
const PERSO3D = {
  cossack: { mode: 'va', n: 16, w: 268, h: 352, pas: 70 },
  fentes_arriere: { mode: 'va', n: 16, w: 195, h: 360, pas: 70 },
  fentes_avant: { mode: 'va', n: 16, w: 215, h: 360, pas: 70 },
  fentes_halteres: { mode: 'boucle', n: 20, w: 204, h: 360, pas: 95 },
  sdt_roumain: { mode: 'va', n: 16, w: 176, h: 360, pas: 70 },
  smith_squat: { mode: 'va', n: 16, w: 287, h: 360, pas: 70 },
  souleve_terre: { mode: 'va', n: 16, w: 255, h: 360, pas: 70 },
  squat_barre: { mode: 'va', n: 16, w: 295, h: 360, pas: 70 },
  squat_bulgare: { mode: 'va', n: 16, w: 234, h: 360, pas: 70 },
  squat_goblet: { mode: 'va', n: 16, w: 152, h: 360, pas: 70 },
  squat_pdc: { mode: 'va', n: 16, w: 202, h: 360, pas: 70 },
  squat_sumo: { mode: 'va', n: 16, w: 209, h: 360, pas: 70 },
};
