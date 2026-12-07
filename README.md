# bumb — Savoir si c'est bon pour vous et bébé

Application PWA (Progressive Web App) inspirée de Yuka, pensée pour les femmes enceintes : scannez un produit alimentaire pour savoir instantanément s'il est **Autorisé**, **Avec précaution**, **Déconseillé** ou **Interdit**.

L'architecture est prête pour une évolution directe vers **Google Play Store** et **Apple App Store** grâce à **Capacitor** (configuration déjà présente dans `capacitor.config.json`).

## Fonctionnalités incluses (v1)

- **Scanner code-barres caméra réel** (`html5-qrcode`) + saisie manuelle EAN-13 + recherche par nom.
- **Connecté à Open Food Facts** (base alimentaire française en temps réel) + **16 produits français intégrés** pour tester immédiatement même hors-ligne.
- **Moteur d'analyse grossesse** basé sur les recommandations ANSES / Santé Publique France :
  - Listériose (lait cru, pâtes molles, poissons fumés/crus, rillettes, charcuterie)
  - Toxoplasmose (adapté dynamiquement selon votre immunité)
  - Zéro alcool, œufs crus, poissons prédateurs (mercure), caféine, réglisse, soja, nitrites
  - Diabète gestationnel & allergies personnelles
- **Alternatives sûres** proposées automatiquement pour chaque produit interdit ou déconseillé.
- **Historique & Favoris** recalculés en temps réel dès que vous modifiez votre profil.
- **PWA installable** (`manifest.webmanifest` + Service Worker `sw.js`).

## Lancer en local

```bash
npm install
npm run dev
```

## Construire la version production (PWA)

```bash
npm run build
```
Déployez simplement le dossier `dist/` sur Vercel, Netlify ou Cloudflare Pages (HTTPS obligatoire pour activer la caméra et l'installation PWA sur iOS & Android).

## Passer sur Google Play Store & Apple App Store (Capacitor)

Le fichier `capacitor.config.json` est déjà configuré (`appId: "app.bumb.grossesse"`, `webDir: "dist"`). Quand vous voudrez publier sur les stores :

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npm run build
npx cap add android
npx cap add ios
npx cap sync
npx cap open android   # Android Studio -> Play Store (.aab)
npx cap open ios       # Xcode (macOS) -> App Store
```

> **Note importante pour les stores :** ajoutez la permission caméra (`NSCameraUsageDescription` sur iOS et `android.permission.CAMERA` sur Android) ainsi qu'une mention médicale claire dans la fiche store (application d'information bien-être/alimentation, non dispositif médical).
