'use strict';
// Charge des scripts classiques de l'appli (variables globales) dans un bac à sable
// et renvoie les globales demandées, y compris celles déclarées avec const/let.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
    clear: () => data.clear(),
  };
}

function loadScripts(files, names, extra = {}) {
  const context = vm.createContext({
    console,
    structuredClone,
    localStorage: fakeStorage(),
    ...extra,
  });
  const source = files.map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
  vm.runInContext(`${source}\n;globalThis.__exports = { ${names.join(', ')} };`, context, { filename: files.join('+') });
  return { ...context.__exports, __context: context };
}

module.exports = { loadScripts, fakeStorage };
