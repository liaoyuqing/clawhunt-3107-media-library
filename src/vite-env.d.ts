/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_TOKEN?: string;
  readonly VITE_MAX_UPLOAD_MB?: string;
  readonly VITE_UPLOAD_STEP_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
