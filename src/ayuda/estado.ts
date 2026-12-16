import { useSyncExternalStore } from 'react';
import type { Ayuda } from './tipos';

// Qué ayuda está abierta. Almacén global: la abre el "?" (AyudaTarjeta) y la dibuja
// <RecorridoAyuda /> (montado una vez en AppShell).

export interface AyudaAbierta {
  ayuda: Ayuda;
  /** Dónde se buscan las partes a marcar: la pantalla, el bloque o el modal. */
  raiz: HTMLElement;
  /** Cambia en cada apertura, para empezar de cero aunque sea la misma ayuda. */
  vez: number;
}

let actual: AyudaAbierta | null = null;
let veces = 0;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

export function abrirAyuda(ayuda: Ayuda, raiz: HTMLElement) {
  actual = { ayuda, raiz, vez: ++veces };
  avisar();
}

export function cerrarAyuda() {
  if (!actual) return;
  actual = null;
  avisar();
}

function suscribir(f: () => void) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

export function useAyudaAbierta(): AyudaAbierta | null {
  return useSyncExternalStore(suscribir, () => actual);
}
