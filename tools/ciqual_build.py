#!/usr/bin/env python3
"""
Convertit la table Ciqual (Anses) au format XML en data/ciqual.json pour l'appli.

Source : https://ciqual.anses.fr/ (Téléchargement, format XML .7z), Licence Ouverte (Etalab).
Mention obligatoire : « Anses. 2025. Table de composition nutritionnelle des aliments Ciqual ».

Usage : python3 tools/ciqual_build.py <dossier des XML extraits> data/ciqual.json
Chaque aliment : [code, nom, kcal, protéines, glucides, lipides, sucres, AG saturés, fibres, sel] pour 100 g
(null quand la valeur manque). Gardé si kcal + au moins 2 des 3 macros ; « traces » et « < x » comptent 0.
"""
import glob
import json
import os
import sys
import xml.etree.ElementTree as ET

CONST = {'kcal': ('328', '333'), 'p': ('25000', '25003'), 'c': ('31000',), 'f': ('40000',),
         'sugars': ('32000',), 'sat': ('40302',), 'fiber': ('34100',), 'salt': ('10004',)}
ORDER = ['kcal', 'p', 'c', 'f', 'sugars', 'sat', 'fiber', 'salt']
SKIP_GROUPS = {'11'}  # aliments infantiles


def text(e, tag):
    v = e.findtext(tag)
    return v.strip() if v is not None else ''


def value(raw):
    raw = raw.strip().replace(',', '.')
    if not raw or raw == '-':
        return None
    if raw.lower() == 'traces' or raw.startswith('<'):
        return 0.0
    try:
        v = float(raw)
    except ValueError:
        return None
    return v if v >= 0 else None


def main(src, out):
    one = lambda pat: glob.glob(os.path.join(src, pat))[0]
    foods = {}
    for e in ET.parse(one('alim_[0-9]*.xml')).getroot():
        if text(e, 'alim_grp_code') in SKIP_GROUPS:
            continue
        foods[text(e, 'alim_code')] = {'name': ' '.join(text(e, 'alim_nom_fr').split())}
    wanted = {c: k for k, codes in CONST.items() for c in codes}
    for _, e in ET.iterparse(one('compo_[0-9]*.xml')):
        if e.tag != 'COMPO':
            continue
        food = foods.get(text(e, 'alim_code'))
        key = wanted.get(text(e, 'const_code'))
        if food is not None and key:
            v = value(text(e, 'teneur'))
            # premier code de la liste prioritaire (kcal UE avant Jones, protéines Jones avant 6,25)
            rank = CONST[key].index(text(e, 'const_code'))
            if v is not None and (key not in food or rank < food[key][1]):
                food[key] = (v, rank)
        e.clear()
    rows = []
    for code, f in foods.items():
        vals = {k: (f[k][0] if k in f else None) for k in ORDER}
        macros = [vals['p'], vals['c'], vals['f']]
        if not f['name'] or vals['kcal'] is None or vals['kcal'] > 950 or sum(m is not None for m in macros) < 2:
            continue
        r = lambda v, k: None if v is None else (round(v) if k == 'kcal' else round(v, 2) if v < 1 else round(v, 1))
        rows.append([int(code), f['name']] + [r(vals[k], k) for k in ORDER])
    rows.sort(key=lambda x: x[0])
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump({'source': 'Anses. 2025. Table de composition nutritionnelle des aliments Ciqual', 'fields': ['code', 'nom'] + ORDER, 'foods': rows},
                  fh, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(rows)} aliments sur {len(foods)} -> {out}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
