import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.soloconsole.app',
  appName: 'Solo Console',
  // Capacitor will serve files from the web app's build output
  webDir: '../web/dist',
  server: {
    // In development, load from the Vite dev server instead of the built files
    // Comment this out for production builds
    // url: 'http://192.168.1.2:5173',
    // cleartext: true,
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 1500,
      backgroundColor: '#0A0A1A',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0A0A1A',
    },
    GoogleAuth: {
      scopes: ['profile', 'email'],
      // IMPORTANT: Replace with your actual Web Client ID from Firebase Console
      // Go to: Firebase Console → Authentication → Sign-in method → Google
      // Copy the "Web client ID" (not the Android client ID)
      serverClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com',
      forceCodeForRefreshToken: true,
    },
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0A0A1A',
  },
};

export default config;
