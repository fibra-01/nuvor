/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** A preview build's own app id: `VITE_APP_ID=<previewAppId> npm run build`. */
  readonly VITE_APP_ID?: string
  /** Optional API origin/base URL; leave empty for same-origin `/api` requests. */
  readonly VITE_API_BASE_URL?: string
}
