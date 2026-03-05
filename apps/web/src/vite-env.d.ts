/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_EMULATORS: string;
  readonly VITE_GOOGLE_WEB_CLIENT_ID: string;
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  readonly VITE_FIREBASE_MEASUREMENT_ID?: string;
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_SENTRY_ENVIRONMENT?: string;
  readonly VITE_SENTRY_TRACES_SAMPLE_RATE?: string;
  readonly VITE_AI_MODEL_URL?: string;
  readonly VITE_AI_MODEL_ID?: string;
  readonly VITE_WEBLLM_MODEL_ID?: string;
  readonly VITE_WEBLLM_MODEL_CANDIDATES?: string;
  readonly VITE_WINDOWS_AI_BASE_URL?: string;
  readonly VITE_WINDOWS_AI_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
