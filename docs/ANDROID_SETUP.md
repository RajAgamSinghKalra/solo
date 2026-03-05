# Android Setup Guide - Solo Console

## Goal

Enable Google Sign-In on Android (Capacitor) using the same Firebase project as web, with shared auth identity and Firestore data.

---

## 1. Firebase + Google OAuth Setup

### 1.1 Enable Google Sign-In in Firebase

1. Open Firebase Console.
2. Select your project.
3. Go to `Authentication -> Sign-in method -> Google`.
4. Enable Google provider.
5. Copy the **Web client ID**.

### 1.2 Add Android app in Firebase

1. Go to `Project settings -> General -> Add app -> Android`.
2. Package name: `com.soloconsole.app`.
3. Add SHA-1 (debug and release).
4. Download `google-services.json`.
5. Place it at `apps/android/android/app/google-services.json`.

Get debug SHA-1 on Windows:

```powershell
keytool -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android
```

### 1.3 OAuth redirect configuration

Web auth uses Firebase OAuth handler, so the web client must allow:

- Authorized redirect URI: `https://<your-auth-domain>/__/auth/handler`
- Authorized JavaScript origin: `https://<your-auth-domain>`

For Android native Google Sign-In (Capacitor plugin), redirect is handled by native Google SDK using package name + SHA-1, not popup redirect URIs.

---

## 2. Environment Wiring (same project as web)

Set this in `apps/web/.env.production`:

```dotenv
VITE_GOOGLE_WEB_CLIENT_ID=YOUR_WEB_CLIENT_ID.apps.googleusercontent.com
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Notes:

- Android reads `VITE_GOOGLE_WEB_CLIENT_ID` from web env files via `apps/android/capacitor.config.ts`.
- You can override with shell env var `GOOGLE_WEB_CLIENT_ID`.
- Optional dev-server bridge for live reload: set `CAP_DEV_SERVER_URL=http://<LAN-IP>:5173`.
- Reference overrides template: `apps/android/.env.example`.

---

## 3. Capacitor + Native Plugin Setup

### 3.1 Install and build

```powershell
pnpm install
pnpm --filter @solo/web build
cd apps/android
npx cap add android
npx cap sync android
```

### 3.2 Register GoogleAuth plugin in MainActivity

Edit `apps/android/android/app/src/main/java/.../MainActivity.java`:

```java
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.codetrixstudio.capacitor.GoogleAuth.GoogleAuth;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(GoogleAuth.class);
    super.onCreate(savedInstanceState);
  }
}
```

---

## 4. Web-to-Native Auth Bridge (implemented)

Bridge behavior is in:

- `apps/web/src/lib/auth.ts`
- `apps/web/src/components/AuthProvider.tsx`

Flow:

1. On native platform, app initializes Capacitor GoogleAuth bridge at boot.
2. Sign-in opens native Google dialog.
3. Returned Google tokens are converted into Firebase credential.
4. Firebase `onAuthStateChanged` updates Zustand auth store.
5. User profile is created/updated in Firestore under `/users/{uid}`.

On web, the same API uses `signInWithPopup`.

---

## 5. Test on Android Emulator

1. Confirm `VITE_USE_EMULATORS=false` in production env (for Google Sign-In tests).
2. Build and sync:

```powershell
pnpm --filter @solo/web build
pnpm --filter @solo/android cap:sync
pnpm --filter @solo/android cap:open
```

3. Run app in Android Studio emulator.
4. Tap `Sign in with Google`.
5. Expected:
   - Native account chooser appears.
   - Login succeeds and app routes to `/app`.
   - Firestore document exists at `/users/{uid}`.

---

## 6. Test on Physical Device

1. Ensure release SHA-1 is added to Firebase if testing release variant.
2. Connect device and run:

```powershell
pnpm --filter @solo/android cap:run
```

3. Sign in with the same Google account used on web.
4. Validate cross-platform sync:
   - Create a task on web.
   - Open Android app with same account.
   - Task appears via Firestore real-time sync (same UID, same project).

---

## 7. Troubleshooting

| Symptom                                  | Likely cause                            | Fix                                                                      |
| ---------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------ |
| `DEVELOPER_ERROR` on Android sign-in     | Missing/incorrect SHA-1                 | Add SHA-1 to Firebase Android app and re-download `google-services.json` |
| Error code `10` from Google Sign-In      | Wrong web client ID in Capacitor config | Set correct `VITE_GOOGLE_WEB_CLIENT_ID` or `GOOGLE_WEB_CLIENT_ID`        |
| Sign-in returns to login screen          | Firebase credential exchange failed     | Verify Firebase project env vars and Google provider enabled             |
| Android app does not open native chooser | Plugin not registered                   | Register `GoogleAuth` in `MainActivity.java` and re-sync                 |
| Data differs between web and Android     | Different Firebase projects/env         | Ensure both use same `VITE_FIREBASE_PROJECT_ID`                          |
