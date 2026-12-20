# Étape 121 : finitions natives

## Bouton retour Android (`native.js`)
`backPlan(isShown, view)` décide, dans l'ordre :
1. coffre en train de s'ouvrir (`#loot`) : rien ;
2. création de post (`#composerBack`, puis `#composerClose`), `dialog[open]`, fête (`#celebrate` → Continuer), Premium (`closePaywall`), fiche aliment (`closeFoodSheet`) ;
3. écran secondaire : `#socialBack`, puis `#backBtn` ;
4. séance en cours (`workout`) : rien, pour ne pas la quitter par erreur ;
5. autre onglet : retour à l'accueil ; accueil : appli mise en arrière-plan (`App.minimizeApp`).
Écoute via `@capacitor/app` (`backButton`), seulement si `isNativeApp()`.

## Barres système
`SystemBars` : style `DARK` (contenu clair sur fond sombre), insets natifs ; le CSS utilise déjà `env(safe-area-inset-*)`.

## Tests
- `tests/native.test.js` : ordre du bouton retour.
- t_native (navigateur avec un faux Capacitor) : pas de service worker, Nutrition → accueil, Bibliothèque → parent, fête fermée, accueil → arrière-plan.
