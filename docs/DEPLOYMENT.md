# Deployment Guide (Prompt 12.3)

## Scope

This deployment setup covers:

1. Automatic web deployment to Firebase Hosting
2. Firestore rules + index deployment
3. Android CI build
4. Required secrets and release checklist

## Implemented Workflows

- Firebase deploy workflow:
  - `.github/workflows/deploy-firebase.yml`
  - Trigger: push to `main` (and manual dispatch)
  - Deploys: `hosting`, `firestore:rules`, `firestore:indexes`
- Android build workflow:
  - `.github/workflows/android-build.yml`
  - Trigger: push/PR on Android/Web/package changes (and manual dispatch)
  - Produces artifact: `solo-android-debug-apk`

## Required GitHub Secrets

Set these in `Settings -> Secrets and variables -> Actions`:

- `FIREBASE_SERVICE_ACCOUNT`:
  - JSON for a Google service account with Firebase deploy permissions
- `FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_GOOGLE_WEB_CLIENT_ID`

Optional:

- `VITE_FIREBASE_MEASUREMENT_ID`
- `VITE_SENTRY_DSN`
- `VITE_SENTRY_TRACES_SAMPLE_RATE`

Suggested IAM roles for the service account:

- `Firebase Admin`
- `Cloud Datastore Index Admin`
- `Cloud Datastore Owner` (or equivalent Firestore admin role in your org policy)
- `Service Account User` (if your org requires explicit impersonation role grants)

## Firebase Deploy Behavior

The workflow builds the web app with production env vars, then runs:

```bash
firebase deploy \
  --config firebase/firebase.json \
  --only hosting,firestore:rules,firestore:indexes
```

This guarantees Hosting + Firestore configuration stay in sync with `main`.

## Android Build Behavior

The workflow:

1. Sets up Node + pnpm + JDK 17 + Android SDK
2. Builds web assets (`vite build`)
3. Runs `npx cap sync android`
4. Runs `./gradlew assembleDebug`
5. Uploads APK artifact

## Local Deployment Commands

From repo root:

```bash
pnpm build:web:prod
pnpm deploy:firebase -- --project <your-firebase-project-id>
pnpm android:sync
```

To build Android locally:

```bash
cd apps/android/android
./gradlew assembleDebug
```

If local Android build fails with SDK errors, define `ANDROID_HOME` / `ANDROID_SDK_ROOT` or configure `local.properties` with `sdk.dir`.
