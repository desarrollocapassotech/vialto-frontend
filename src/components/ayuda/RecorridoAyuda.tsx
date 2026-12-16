import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { cerrarAyuda, useAyudaAbierta, type AyudaAbierta } from '@/ayuda/estado';
import { seVe } from '@/ayuda/localizar';
import type { PasoAyuda } from '@/ayuda/tipos';
import { useCurrentTenant } from '@/hooks/useCurrentTenant';
import { labelEnFrase } from '@/lib/productoLabel';
import { transportistaLabels } from '@/lib/transportistaLabel';

/** "transportista(s)" en los textos de ayuda → el nombre que le da la empresa, con la misma mayúscula inicial. */
function conNombreTransportista(texto: string, singular: string, plural: string): string {
  return texto.replace(/\b(t|T)ransportista(s?)\b/g, (_, t: string, s: string) => {
    const nombre = s ? plural : singular;
    return t === 'T' ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : labelEnFrase(nombre);
  });
}

/**
 * Dibuja la ayuda que abrió un "?" (AyudaTarjeta): marca cada parte y la explica, paso por paso.
 * Va montado una vez, en AppShell. No hay recorrido que se abra solo: solo responde al "?".
 */
export function RecorridoAyuda() {
  const { pathname, search } = useLocation();
  const abierta = useAyudaAbierta();
  // Al cambiar de pantalla, la ayuda de la anterior no tiene nada que marcar.
  useEffect(() => cerrarAyuda, [pathname, search]);
  if (!abierta) return null;
  return createPortal(<Recorrido key={abierta.vez} abierta={abierta} />, document.body);
}

interface Caja {
  top: number;
  left: number;
  width: number;
  height: number;
}

const AIRE = 6; // entre lo marcado y el borde del recuadro
const SEPARACION = 12; // entre el recuadro y la tarjeta
const MARGEN = 12; // de la tarjeta al borde de la ventana
const esCelular = () => !window.matchMedia('(min-width: 640px)').matches;
const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

/** Dónde va la tarjeta para no tapar lo marcado: abajo, arriba, a un costado o, si no entra, en la esquina. */
function ubicar(caja: Caja | null, ancho: number, alto: number): { top: number; left: number } {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const centrado = (vw - ancho) / 2;
  if (!caja) return { top: Math.max(MARGEN, (vh - alto) / 2), left: centrado };
  const abajo = caja.top + caja.height + SEPARACION;
  const arriba = caja.top - SEPARACION - alto;
  if (esCelular()) {
    const enElPie = vh - alto - MARGEN;
    // Al pie, salvo que tape lo marcado y arriba haya lugar.
    return { top: caja.top + caja.height > enElPie && arriba >= MARGEN ? MARGEN : enElPie, left: centrado };
  }
  const left = limitar(caja.left, MARGEN, vw - ancho - MARGEN);
  if (abajo + alto <= vh - MARGEN) return { top: abajo, left };
  if (arriba >= MARGEN) return { top: arriba, left };
  const top = limitar(caja.top, MARGEN, vh - alto - MARGEN);
  const derecha = caja.left + caja.width + SEPARACION;
  if (derecha + ancho <= vw - MARGEN) return { top, left: derecha };
  const izquierda = caja.left - SEPARACION - ancho;
  if (izquierda >= MARGEN) return { top, left: izquierda };
  return { top: vh - alto - MARGEN, left: vw - ancho - MARGEN };
}

/** Deja lo marcado a la vista; si es alto (o en celular, donde la tarjeta va al pie), desde arriba. */
function traerALaVista(el: HTMLElement) {
  const alto = el.getBoundingClientRect().height;
  const desdeArriba = esCelular() || alto > window.innerHeight * 0.45;
  const previo = el.style.scrollMarginTop;
  el.style.scrollMarginTop = '80px'; // deja libre la barra fija de arriba
  el.scrollIntoView({ block: desdeArriba ? 'start' : 'center', inline: 'nearest' });
  el.style.scrollMarginTop = previo;
}

function Recorrido({ abierta }: { abierta: AyudaAbierta }) {
  const { ayuda, raiz } = abierta;
  const { tenant } = useCurrentTenant();
  const id = useId();
  // Los pasos se resuelven al abrir: lo que no está en la pantalla (por módulos, permisos o falta de datos) no se explica.
  const [pasos] = useState<PasoAyuda[]>(() => {
    const modulos = (tenant?.modules ?? []).map((m) => m.toLowerCase());
    const labels = transportistaLabels(tenant);
    const todos = typeof ayuda.pasos === 'function' ? ayuda.pasos({ modulos, transportista: labels }) : ayuda.pasos;
    const visibles = todos.filter((p) => !p.en || p.en(raiz));
    const elegidos = visibles.length > 0 ? visibles : todos.filter((p) => !p.en).slice(0, 1);
    if (!labels.propio) return elegidos;
    return elegidos.map((p) => ({
      ...p,
      titulo: conNombreTransportista(p.titulo, labels.singular, labels.plural),
      texto: conNombreTransportista(p.texto, labels.singular, labels.plural),
    }));
  });
  const [indice, setIndice] = useState(0);
  const [caja, setCaja] = useState<Caja | null>(null);
  const [lugar, setLugar] = useState<{ top: number; left: number } | null>(null);
  const tarjetaRef = useRef<HTMLDivElement>(null);
  const siguienteRef = useRef<HTMLButtonElement>(null);
  const paso = pasos[indice];
  const ultimo = indice >= pasos.length - 1;

  const avanzar = useCallback(() => (ultimo ? cerrarAyuda() : setIndice((i) => i + 1)), [ultimo]);
  const volver = useCallback(() => setIndice((i) => Math.max(0, i - 1)), []);

  // Al cerrar, el foco vuelve a donde estaba.
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    return () => previo?.focus?.({ preventScroll: true });
  }, []);

  // Recién con la tarjeta ubicada: mientras está oculta no puede tomar el foco.
  const ubicada = lugar !== null;
  useEffect(() => {
    if (ubicada) siguienteRef.current?.focus({ preventScroll: true });
  }, [indice, ubicada]);

  // Sigue a lo marcado mientras dura el paso: la página puede moverse o terminar de acomodarse.
  useLayoutEffect(() => {
    if (!paso) return;
    let el = paso.en?.(raiz) ?? null;
    if (el) traerALaVista(el);
    let cuadro = 0;
    function medir() {
      if (paso.en && (!el?.isConnected || !seVe(el))) el = paso.en(raiz);
      const r = el?.getBoundingClientRect();
      const nueva = r ? { top: r.top - AIRE, left: r.left - AIRE, width: r.width + AIRE * 2, height: r.height + AIRE * 2 } : null;
      setCaja((c) => (c && nueva && c.top === nueva.top && c.left === nueva.left && c.width === nueva.width && c.height === nueva.height ? c : nueva));
      const t = tarjetaRef.current;
      if (t) {
        const l = ubicar(nueva, t.offsetWidth, t.offsetHeight);
        setLugar((v) => (v && v.top === l.top && v.left === l.left ? v : l));
      }
      cuadro = requestAnimationFrame(medir);
    }
    medir();
    return () => cancelAnimationFrame(cuadro);
  }, [paso, raiz]);

  // En captura y sin dejarlo pasar: con la ayuda abierta, Escape no cierra el modal de abajo.
  useEffect(() => {
    function alTeclear(e: KeyboardEvent) {
      if (e.key === 'Escape') cerrarAyuda();
      else if (e.key === 'ArrowRight') avanzar();
      else if (e.key === 'ArrowLeft') volver();
      else if (e.key === 'Tab') {
        const botones = Array.from(tarjetaRef.current?.querySelectorAll<HTMLElement>('button') ?? []);
        const i = botones.indexOf(document.activeElement as HTMLElement);
        botones[(i + (e.shiftKey ? -1 : 1) + botones.length) % botones.length]?.focus();
      } else return;
      e.preventDefault();
      e.stopPropagation();
    }
    window.addEventListener('keydown', alTeclear, true);
    return () => window.removeEventListener('keydown', alTeclear, true);
  }, [avanzar, volver]);

  if (!paso) return null;
  return (
    // Por encima de los modales (hasta z-120), por debajo de los tooltips (z-200). Tapa la pantalla:
    // durante la ayuda no se toca nada sin querer.
    <div className="fixed inset-0 z-[150]" onMouseDown={(e) => e.stopPropagation()}>
      {caja ? (
        <div className="vialto-ayuda-foco absolute rounded" style={caja} aria-hidden />
      ) : (
        <div className="absolute inset-0 bg-vialto-charcoal/55" aria-hidden />
      )}
      <div
        ref={tarjetaRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        aria-describedby={`${id}-texto`}
        className="absolute w-[22.5rem] max-w-[calc(100vw-1.5rem)] rounded-lg border border-black/10 bg-white shadow-2xl"
        style={lugar ?? { top: 0, left: 0, visibility: 'hidden' }}
      >
        <div key={indice} className="vialto-ayuda-paso px-5 pt-3 pb-5" aria-live="polite">
          <div className="-mr-3 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-vialto-steel tabular-nums">
              {pasos.length > 1 && `Paso ${indice + 1} de ${pasos.length}`}
            </span>
            <button
              type="button"
              onClick={cerrarAyuda}
              aria-label="Cerrar la ayuda"
              className="inline-flex h-10 w-10 items-center justify-center rounded text-vialto-steel hover:bg-vialto-mist hover:text-vialto-charcoal"
            >
              <X className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          <h2 id={`${id}-titulo`} className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-vialto-charcoal">
            {paso.titulo}
          </h2>
          <p id={`${id}-texto`} className="mt-1.5 text-[15px] leading-relaxed text-vialto-graphite">
            {paso.texto}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            {indice > 0 && (
              <button
                type="button"
                onClick={volver}
                className="inline-flex h-10 items-center rounded-sm px-4 font-[family-name:var(--font-ui)] text-sm font-semibold uppercase tracking-[0.12em] text-vialto-steel hover:bg-vialto-mist hover:text-vialto-charcoal"
              >
                Anterior
              </button>
            )}
            <button
              ref={siguienteRef}
              type="button"
              onClick={avanzar}
              className="inline-flex h-10 items-center rounded-sm border border-vialto-steel/40 px-5 font-[family-name:var(--font-ui)] text-sm font-semibold uppercase tracking-[0.12em] text-vialto-charcoal hover:border-vialto-steel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vialto-fire/40"
            >
              {ultimo ? 'Listo' : 'Siguiente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
