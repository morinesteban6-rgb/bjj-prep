# Étape 120 : emballage Android et iOS (Capacitor)

## But
Pouvoir publier BJJ Prep sur Google Play et l'App Store avec le même code web.

## Choix
- Capacitor 9 (CLI : Node 24). Identifiant `com.bjjprep.app`, nom « BJJ Prep », fond `#0f1022`.
- `www/` est généré (ignoré par git) par `tools/build-www.js` : la liste FILES de `sw.js` + `sw.js` + `vendor/`. Une seule liste à tenir à jour.
- iOS avec Swift Package Manager (pas de CocoaPods).
- Icônes et écran de démarrage générés depuis `icons/icon.svg` vers `assets/`, puis `@capacitor/assets`.
- Caméra : permission CAMERA (Android) ; NSCameraUsageDescription et NSPhotoLibraryUsageDescription (iOS), sinon l'appli plante au scan et Apple la refuse. ITSAppUsesNonExemptEncryption = false (HTTPS seulement).

## Changements dans l'appli
- `isNativeApp()` (account.js) : vrai dans le conteneur Capacitor.
- Pas de service worker en natif (les fichiers sont déjà dans l'appli ; évite un cache périmé après une mise à jour du store).
- `authRedirect()` : les e-mails (confirmation, mot de passe) ne pointent jamais vers `https://localhost` / `capacitor://localhost`. En natif, Supabase utilise son « Site URL ».

## Reste à faire
- Compiler l'APK/AAB (SDK Android) et l'IPA (Mac + Xcode), signer, tester sur un vrai téléphone.
- Achats intégrés (RevenueCat / StoreKit / Play Billing), puis STORE_BILLING = true et PREMIUM_TEST_SWITCH = false.

## Tests
- `tests/native.test.js` : liste www complète, copie exacte, détection native, lien e-mail, cohérence des projets natifs.
