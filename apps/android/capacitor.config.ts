import type { CapacitorConfig } from '@capacitor/cli';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function parseEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};

  const env: Record<string, string> = {};
  const content = readFileSync(path, 'utf8');

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;

    const key = trimmed.slice(0, idx).trim();
    const rawValue = trimmed.slice(idx + 1).trim();
    const value = rawValue.replace(/^['"]|['"]$/g, '');
    env[key] = value;
  }

  return env;
}

const webEnv = {
  ...parseEnvFile(resolve(process.cwd(), '../web/.env.production')),
  ...parseEnvFile(resolve(process.cwd(), '../web/.env.local')),
};

function resolveEnv(key: string, fallback = ''): string {
  if (process.env[key]) return process.env[key] as string;
  return webEnv[key] ?? fallback;
}

const googleWebClientId = resolveEnv(
  'GOOGLE_WEB_CLIENT_ID',
  resolveEnv('VITE_GOOGLE_WEB_CLIENT_ID', 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com')
);

const devServerUrl = resolveEnv('CAP_DEV_SERVER_URL');

const serverConfig: CapacitorConfig['server'] = {
  androidScheme: 'https',
};

if (devServerUrl) {
  serverConfig.url = devServerUrl;
  serverConfig.cleartext = true;
}

const config: CapacitorConfig = {
  appId: 'com.soloconsole.app',
  appName: 'Solo Console',
  webDir: '../web/dist',
  server: serverConfig,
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
      // Uses GOOGLE_WEB_CLIENT_ID first, then web env file VITE_GOOGLE_WEB_CLIENT_ID.
      serverClientId: googleWebClientId,
      forceCodeForRefreshToken: true,
    },
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0A0A1A',
  },
};

export default config;
