/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ADSENSE_CLIENT_ID?: string;
  readonly VITE_ADSENSE_SLOT_HUB?: string;
  readonly VITE_ADSENSE_SLOT_ARTICLE?: string;
  readonly VITE_ADSENSE_SLOT_RESULTS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
