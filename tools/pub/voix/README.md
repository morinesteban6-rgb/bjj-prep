# Voix off de synthèse

Modèle Supertonic 3 (code MIT, modèle sous licence OpenRAIL-M : usage commercial permis, mais il faut signaler la voix comme générée par IA), pris dans les paquets npm
`@3sln/donki-lle-voice-multi`, `-2` et `-3` (0.1.1), décompressés dans `dl/3sln-<nom>-0.1.1/`.

    uv venv env && uv pip install -p env/bin/python supertonic onnxruntime soundfile
    env/bin/python monter.py && env/bin/python dire.py 6 9 4 0

Voix proposées : 6 homme grave, 9 homme doux, 4 femme douce, 0 femme claire. « BJJ » s'écrit « Bé Ji Ji » pour être bien dit.
