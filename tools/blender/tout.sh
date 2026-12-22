#!/bin/bash
# rendu final de tous les exercices, en parallèle (reprend où il s'était arrêté) : tout.sh [nombre de processus]
cd "$(dirname "$0")"; PY=${PY:-venv/bin/python}; n=${1:-4}
for ((i=0;i<n;i++)); do FILS=1 $PY lot.py final $i/$n 2>&1 | grep -E --line-buffered "OK|RATE" & done; wait
