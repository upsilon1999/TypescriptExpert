/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE?: string;
  readonly VITE_DEFAULT_DELAY_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
