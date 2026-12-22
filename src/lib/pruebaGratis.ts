/**
 * Prueba gratis de Combustible (alta de autoservicio desde vialto.uno/combustible).
 *
 * - UTMs: llegan en la URL del CTA (`/#/prueba?utm_source=...`) y en la cookie
 *   `vialto_utm` que la landing deja en `.vialto.uno`. Se guardan en localStorage
 *   hasta que se crea la empresa (Google redirige y se pierde la query).
 * - Tracking (Meta Pixel, GA4, LinkedIn, PostHog): solo en las pantallas de la prueba, nunca en
 *   el resto del sistema. Sin las variables `VITE_*` no se carga nada.
 */

import { iniciarPosthog, medir } from "@/lib/posthog";

const CLAVES_UTM = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "gclid",
  "li_fat_id",
] as const;

export type OrigenUtm = Partial<Record<(typeof CLAVES_UTM)[number], string>>;

const LS_UTM = "vialto_prueba_utm";
const LS_FLAG = "vialto_prueba";

/** Precio que se muestra en la pantalla de suscripción (sin costo de implementación). */
export const PRECIO_COMBUSTIBLE = "$39.900";

function leerCookie(nombre: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${nombre}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function limpiar(raw: Record<string, unknown> | null | undefined): OrigenUtm {
  const out: OrigenUtm = {};
  if (!raw) return out;
  for (const k of CLAVES_UTM) {
    const v = raw[k];
    if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, 300);
  }
  return out;
}

function utmDeCookie(): OrigenUtm {
  const c = leerCookie("vialto_utm");
  if (!c) return {};
  try {
    return limpiar(JSON.parse(c) as Record<string, unknown>);
  } catch {
    return {};
  }
}

/** Guarda los UTMs del primer contacto (no pisa los que ya había con unos vacíos). */
export function capturarUtm(params: URLSearchParams): void {
  const deUrl = limpiar(Object.fromEntries(params.entries()));
  const previos = leerUtmGuardados();
  const merged = { ...utmDeCookie(), ...previos, ...deUrl };
  try {
    localStorage.setItem(LS_FLAG, "1");
    if (Object.keys(merged).length) localStorage.setItem(LS_UTM, JSON.stringify(merged));
  } catch {
    /* modo privado: seguimos sin UTMs */
  }
}

function leerUtmGuardados(): OrigenUtm {
  try {
    const raw = localStorage.getItem(LS_UTM);
    return raw ? limpiar(JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function utmParaAlta(): OrigenUtm {
  return { ...utmDeCookie(), ...leerUtmGuardados() };
}

/** true si el usuario llegó por la landing de la prueba (para ofrecerle el alta directo). */
export function vieneDePrueba(): boolean {
  try {
    return localStorage.getItem(LS_FLAG) === "1";
  } catch {
    return false;
  }
}

export function terminarFlujoPrueba(): void {
  try {
    localStorage.removeItem(LS_FLAG);
    localStorage.removeItem(LS_UTM);
  } catch {
    /* nada */
  }
}

/** Cookies de Meta para la Conversions API (deduplica con el pixel). */
export function cookiesMeta(): { fbp?: string; fbc?: string } {
  const fbp = leerCookie("_fbp") ?? undefined;
  let fbc = leerCookie("_fbc") ?? undefined;
  const fbclid = leerUtmGuardados().fbclid;
  if (!fbc && fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
  return { fbp, fbc };
}

export function nuevoEventId(prefijo: string): string {
  const r =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefijo}-${r}`;
}

// ── Tracking ────────────────────────────────────────────────────────────────

type Win = Window & {
  fbq?: (...args: unknown[]) => void;
  _fbq?: unknown;
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
  _linkedin_partner_id?: string;
  _linkedin_data_partner_ids?: string[];
  lintrk?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

const PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID as string | undefined;
const GA4_ID = import.meta.env.VITE_GA4_ID as string | undefined;
const LINKEDIN_PARTNER_ID = import.meta.env.VITE_LINKEDIN_PARTNER_ID as string | undefined;
const LINKEDIN_CONVERSION_ID = import.meta.env.VITE_LINKEDIN_CONVERSION_ID as string | undefined;

let cargado = false;

function script(src: string): void {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

/** Carga los scripts de medición (una vez) y registra la vista de página. */
export function cargarTracking(): void {
  if (cargado || typeof window === "undefined") return;
  cargado = true;
  void iniciarPosthog();
  const w = window as Win;

  if (PIXEL_ID) {
    if (!w.fbq) {
      const fbq = function (...args: unknown[]) {
        const f = fbq as unknown as { callMethod?: (...a: unknown[]) => void; queue: unknown[] };
        if (f.callMethod) f.callMethod(...args);
        else f.queue.push(args);
      } as unknown as { queue: unknown[]; loaded: boolean; version: string; push: unknown };
      fbq.queue = [];
      fbq.loaded = true;
      fbq.version = "2.0";
      fbq.push = fbq;
      w.fbq = fbq as unknown as Win["fbq"];
      w._fbq = fbq;
      script("https://connect.facebook.net/en_US/fbevents.js");
    }
    w.fbq?.("init", PIXEL_ID);
    w.fbq?.("track", "PageView");
  }

  if (GA4_ID) {
    w.dataLayer = w.dataLayer || [];
    w.gtag = function (...args: unknown[]) {
      // gtag necesita el objeto `arguments`, no un array.
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
      void args;
    };
    w.gtag("js", new Date());
    w.gtag("config", GA4_ID);
    script(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_ID)}`);
  }

  if (LINKEDIN_PARTNER_ID) {
    w._linkedin_partner_id = LINKEDIN_PARTNER_ID;
    w._linkedin_data_partner_ids = [...(w._linkedin_data_partner_ids ?? []), LINKEDIN_PARTNER_ID];
    if (!w.lintrk) {
      const l = ((...args: unknown[]) => {
        l.q!.push(args);
      }) as NonNullable<Win["lintrk"]>;
      l.q = [];
      w.lintrk = l;
    }
    script("https://snap.licdn.com/li.lms-analytics/insight.min.js");
  }
}

/** Alta de la prueba: mismo eventId que manda el backend por Conversions API. */
export function trackStartTrial(eventId: string): void {
  const w = window as Win;
  if (PIXEL_ID) {
    w.fbq?.("track", "StartTrial", { currency: "ARS", value: 0, predicted_ltv: 0 }, { eventID: eventId });
  }
  if (GA4_ID) w.gtag?.("event", "sign_up", { method: "prueba_combustible" });
  if (LINKEDIN_PARTNER_ID && LINKEDIN_CONVERSION_ID) {
    w.lintrk?.("track", { conversion_id: Number(LINKEDIN_CONVERSION_ID) });
  }
}

/** Empezó el registro (tocó Google o el formulario). */
export function trackLead(): void {
  const w = window as Win;
  if (PIXEL_ID) w.fbq?.("track", "Lead");
  if (GA4_ID) w.gtag?.("event", "generate_lead", { method: "prueba_combustible" });
  medir("registro_iniciado", { linea: "combustible", navegador_de_app: esNavegadorDeApp() });
}

/**
 * true dentro del navegador de Instagram, Facebook, LinkedIn, TikTok o un webview de Android.
 * Google bloquea su inicio de sesión ahí (error "disallowed_useragent"), así que se oculta el botón.
 */
export function esNavegadorDeApp(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|BytedanceWebview|musical_ly|Line\/|; wv\)/i.test(ua);
}
