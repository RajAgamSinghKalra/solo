# Android Setup Guide — Solo Console

## Prerequisites

- **Android Studio** (latest stable, e.g., Hedgehog or newer)
- **JDK 17+** (bundled with Android Studio)
- **Android SDK** (API 33+ recommended)
- **Firebase project** with Google Sign-In enabled

---

## 1. Firebase Console Setup

### 1.1 Enable Google Sign-In

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select your project (or create one)
3. **Authentication → Sign-in method → Google** → Enable
4. Note the **Web client ID** (NOT the Android client ID)

### 1.2 Add Android App to Firebase

1. **Project Settings → General → Add app → Android**
2. Package name: `com.soloconsole.app`
3. SHA-1 fingerprint (get it with the command below)
4. Download `google-services.json`
5. Place it in `apps/android/android/app/google-services.json`

### Get your SHA-1 fingerprint

```bash
# Debug key (for development/emulator)
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android

# On Windows
keytool -list -v -keystore "%USERPROFILE%\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android
```

---

## 2. Capacitor Setup

### 2.1 Install Dependencies

```bash
cd apps/android
pnpm install
```

### 2.2 Build Web Assets & Initialize Android

```bash
# Build the web app first
pnpm --filter @solo/web build

# Add the Android platform (creates apps/android/android/)
cd apps/android
npx cap add android

# Sync web assets to the native project
npx cap sync android
```

### 2.3 Configure Google Auth Plugin

Update `capacitor.config.ts`:

```typescript
GoogleAuth: {
  scopes: ['profile', 'email'],
  serverClientId: 'YOUR_ACTUAL_WEB_CLIENT_ID.apps.googleusercontent.com',
  forceCodeForRefreshToken: true,
},
```

### 2.4 Initialize Plugin in Native Code

Edit `apps/android/android/app/src/main/java/.../MainActivity.java`:

```java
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

## 3. Environment Variables

The same Firebase project is used for both web and Android. The web env vars in `.env.production` apply to the Capacitor build since it bundles the web app.

For emulator development, set the Vite dev server URL in `capacitor.config.ts`:

```typescript
server: {
  url: 'http://YOUR_LOCAL_IP:5173',
  cleartext: true,
},
```

---

## 4. Build & Run

```bash
# Development: open in Android Studio
npx cap open android

# Or run directly on connected device/emulator
npx cap run android

# Production build
pnpm --filter @solo/android build
```

---

## 5. How Auth Syncs Between Platforms

```
┌───────────────────────────────────────────┐
│           Firebase Auth Backend           │
│  (single project, shared user accounts)   │
├───────────────┬───────────────────────────┤
│   Web (PWA)   │     Android (Capacitor)   │
│               │                           │
│  signInWith   │  Capacitor GoogleAuth     │
│  Popup()      │  plugin → native dialog   │
│       ↓       │          ↓                │
│  Firebase     │  ID Token → Firebase      │
│  handles it   │  signInWithCredential()   │
│       ↓       │          ↓                │
│  Same UID     │  Same UID                 │
│  Same Firestore data across both          │
└───────────────┴───────────────────────────┘
```

Both platforms authenticate against the **same Firebase project**, so:

- A user signing in on web and Android gets the **same UID**
- Their Firestore data at `/users/{uid}/**` is **shared across platforms**
- Auth tokens are managed by Firebase SDK (auto-refresh, persistence)

---

## 6. Troubleshooting

| Issue                        | Fix                                                      |
| ---------------------------- | -------------------------------------------------------- |
| "DEVELOPER_ERROR" on sign-in | SHA-1 not registered in Firebase Console                 |
| "10:" error code             | Missing or wrong `serverClientId` in capacitor.config.ts |
| White screen on launch       | Build web assets first: `pnpm --filter @solo/web build`  |
| Auth not persisting          | Check `androidScheme: 'https'` in capacitor.config.ts    |
| Can't reach dev server       | Use your machine's LAN IP, not `localhost`               |
