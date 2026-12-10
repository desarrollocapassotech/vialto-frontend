import { buscarCiudades } from './buscarCiudades';
import { inferirPaisDesdeUbicacion } from './paises';
import type { PaisCodigo } from './types';

export type ResultadoResolverCiudad =
  | { ok: true; canonica: string }
  | { ok: false; advertencia: string };

/** Comparación insensible a mayúsculas y tildes (misma ciudad con distinto formato). */
export function normalizarEtiquetaCiudad(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/**
 * Validaciones ya resueltas (país + etiqueta normalizada), para no volver a pegarle a
 * Georef/Nominatim en cada "Continuar" / "Crear". Nominatim va de a 1 pedido cada 1,1 s,
 * así que revalidar origen + destinos en serie demoraba varios segundos (reporte dic 2026).
 * Guarda la promesa: dos validaciones simultáneas de la misma ciudad comparten el pedido.
 */
const _validadas = new Map<string, Promise<ResultadoResolverCiudad | null>>();

function claveValidacion(pais: PaisCodigo, etiqueta: string): string {
  return `${pais}|${normalizarEtiquetaCiudad(etiqueta)}`;
}

/**
 * La etiqueta se eligió de la lista del buscador (`CiudadCombobox`): es del catálogo
 * por definición, no hace falta buscarla de nuevo al validar.
 */
export function registrarCiudadElegida(pais: PaisCodigo, etiqueta: string): void {
  const trimmed = etiqueta.trim();
  if (trimmed.length < 2) return;
  _validadas.set(claveValidacion(pais, trimmed), Promise.resolve({ ok: true, canonica: trimmed }));
}

function buscarCoincidenciaCatalogo(
  pais: PaisCodigo,
  trimmed: string,
  signal?: AbortSignal,
): Promise<ResultadoResolverCiudad | null> {
  if (signal) return buscarCoincidenciaCatalogoRed(pais, trimmed, signal);
  const clave = claveValidacion(pais, trimmed);
  const hit = _validadas.get(clave);
  if (hit) return hit;
  const p = buscarCoincidenciaCatalogoRed(pais, trimmed);
  _validadas.set(clave, p);
  // Solo quedan guardadas las coincidencias: un "no coincide" puede ser una caída de red
  // (los buscadores devuelven lista vacía si fallan) y tiene que poder reintentarse.
  p.then(
    (r) => {
      if (r?.ok !== true) _validadas.delete(clave);
    },
    () => _validadas.delete(clave),
  );
  return p;
}

/**
 * Comprueba que el texto coincida con alguna opción devuelta por el buscador del país
 * (misma etiqueta que al elegir de la lista).
 */
async function buscarCoincidenciaCatalogoRed(
  pais: PaisCodigo,
  trimmed: string,
  signal?: AbortSignal,
): Promise<ResultadoResolverCiudad | null> {
  if (trimmed.length < 2) return null;

  const nTarget = normalizarEtiquetaCiudad(trimmed);
  const primera = trimmed.split(',')[0]?.trim() ?? trimmed;
  const queries =
    primera.length >= 2 && primera !== trimmed ? [primera, trimmed] : [primera];

  for (const q of queries) {
    if (q.length < 2) continue;
    const rows = await buscarCiudades(pais, q, signal);
    const exact = rows.find((r) => normalizarEtiquetaCiudad(r.label) === nTarget);
    if (exact) return { ok: true, canonica: exact.label };
  }

  if (!trimmed.includes(',')) {
    for (const q of queries) {
      if (q.length < 2) continue;
      const rows = await buscarCiudades(pais, q, signal);
      const nCity = normalizarEtiquetaCiudad(primera);
      const byCity = rows.filter((r) => {
        const cityPart = r.label.split(',')[0]?.trim() ?? r.label;
        return normalizarEtiquetaCiudad(cityPart) === nCity;
      });
      if (byCity.length === 1) return { ok: true, canonica: byCity[0].label };
      if (byCity.length > 1) {
        return {
          ok: false,
          advertencia: `"${trimmed}" coincide con varias ciudades del catálogo.`,
        };
      }
    }
  }

  return {
    ok: false,
    advertencia: `"${trimmed}" no coincide con ninguna ciudad del catálogo.`,
  };
}

/**
 * Resuelve un texto de origen/destino contra el catálogo (misma lógica que CiudadCombobox).
 * Devuelve la etiqueta canónica si hay match; si no, advertencia sin bloquear.
 */
export async function resolverEtiquetaCiudadCatalogo(
  label: string | null | undefined,
  signal?: AbortSignal,
): Promise<{ original: string | null; canonica: string | null; advertencia: string | null }> {
  if (label == null || !label.trim()) {
    return { original: null, canonica: null, advertencia: null };
  }

  const trimmed = label.trim();
  const pais = inferirPaisDesdeUbicacion(trimmed);
  const result = await buscarCoincidenciaCatalogo(pais, trimmed, signal);

  if (!result) {
    return { original: trimmed, canonica: trimmed, advertencia: null };
  }
  if (result.ok) {
    return { original: trimmed, canonica: result.canonica, advertencia: null };
  }
  return { original: trimmed, canonica: trimmed, advertencia: result.advertencia };
}

export async function esEtiquetaCiudadValida(
  pais: PaisCodigo,
  label: string,
  signal?: AbortSignal,
): Promise<boolean> {
  const trimmed = label.trim();
  if (trimmed.length < 2) return false;

  const result = await buscarCoincidenciaCatalogo(pais, trimmed, signal);
  return result?.ok === true;
}
