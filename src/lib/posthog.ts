import type { PostHog } from "posthog-js";

/**
 * Medición del embudo con PostHog (dic 2026), espejo de `vialto-logistica-webpage/src/lib/posthog.ts`.
 * Misma persona de punta a punta: la cookie de PostHog vive en `.vialto.uno` y la web y la app
 * usan el mismo proyecto, así que la visita a vialto.uno/combustible se une con el registro acá.
 *
 * Mismo criterio que el resto de la medición (`pruebaGratis.ts`): SOLO en las pantallas de la
 * prueba (/prueba) y para empresas dadas de alta solas (`origenAlta = 'autoservicio'`). Nunca
 * para los clientes implementados (`MedicionPrueba` en AppShell decide eso).
 *
 * - Sin VITE_POSTHOG_KEY no se carga nada.
 * - Grabaciones de sesión con todo lo que se escribe oculto (mails, contraseñas, celulares, datos).
 * - Los eventos que importan (prueba creada, activada, extendida, quiere suscribirse) los manda el
 *   backend (`core/autoservicio/posthog.service.ts`): no dependen de bloqueadores ni de que la
 *   pestaña siga abierta. Acá solo van la navegación y los pasos del registro.
 */
const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || "https://us.i.posthog.com";

let cliente: PostHog | null = null;
let cargando: Promise<PostHog | null> | null = null;
const pendientes: ((ph: PostHog) => void)[] = [];

export function iniciarPosthog(): Promise<PostHog | null> {
  if (!KEY || typeof window === "undefined") return Promise.resolve(null);
  if (cargando) return cargando;
  cargando = import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(KEY, {
        api_host: HOST,
        defaults: "2026-08-30",
        person_profiles: "identified_only",
        cross_subdomain_cookie: true,
        capture_pageview: "history_change",
        session_recording: { maskAllInputs: true },
      });
      posthog.register({ producto: "vialto", sitio: "app" });
      cliente = posthog;
      for (const fn of pendientes.splice(0)) fn(posthog);
      return posthog;
    })
    .catch(() => null);
  return cargando;
}

function conPosthog(fn: (ph: PostHog) => void): void {
  if (!KEY || typeof window === "undefined") return;
  if (cliente) fn(cliente);
  else pendientes.push(fn);
}

export function medir(evento: string, props?: Record<string, unknown>): void {
  conPosthog((ph) => ph.capture(evento, props));
}

/**
 * Une la visita anónima (landing, registro) con el usuario de Clerk. El backend manda sus
 * eventos con el mismo id (`userId` de Clerk), así todo queda en la misma persona.
 */
export function identificarUsuario(userId: string, datos: { email?: string | null; nombre?: string | null }): void {
  conPosthog((ph) => {
    if (ph.get_distinct_id() === userId) return;
    ph.identify(userId, {
      ...(datos.email ? { email: datos.email } : {}),
      ...(datos.nombre ? { name: datos.nombre } : {}),
    });
  });
}

/** Agrupa los eventos por empresa (tipo de grupo `empresa` = organización de Clerk). */
export function asociarEmpresa(orgId: string, nombre?: string | null): void {
  conPosthog((ph) => ph.group("empresa", orgId, nombre ? { name: nombre } : undefined));
}
