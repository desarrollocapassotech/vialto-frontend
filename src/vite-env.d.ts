/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CLERK_PUBLISHABLE_KEY: string;
  /** Origen del backend sin barra final (ej. https://api.midominio.com). En dev, si no está, se usa localhost:8080. */
  readonly VITE_API_URL?: string;
  readonly VITE_SENTRY_DSN?: string;
  /** Medición de la prueba gratis (solo en /prueba). Sin valor no se carga nada. */
  readonly VITE_META_PIXEL_ID?: string;
  readonly VITE_GA4_ID?: string;
  readonly VITE_LINKEDIN_PARTNER_ID?: string;
  readonly VITE_LINKEDIN_CONVERSION_ID?: string;
  /** PostHog (embudo de la prueba). Mismo proyecto que vialto.uno. Sin valor no se carga. */
  readonly VITE_POSTHOG_KEY?: string;
  /** Por defecto https://us.i.posthog.com (https://eu.i.posthog.com si el proyecto es de la UE). */
  readonly VITE_POSTHOG_HOST?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
