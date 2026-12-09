import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ProductoSearchableSelect } from '@/components/viajes/ProductoSearchableSelect';
import { ProductoModal } from '@/components/stock/ProductoModal';
import { PresentacionSearchableSelect } from '@/components/viajes/PresentacionSearchableSelect';
import { PresentacionFormModal } from '@/components/stock/PresentacionFormModal';
import { usePresentaciones } from '@/hooks/usePresentaciones';
import {
  esCargaItemValida,
  formatPesoTnInput,
  indicesCargaDuplicada,
  opcionDesdeProducto,
  parseDecimalViaje,
  type OpcionProducto,
  type ViajeProductoItem,
} from '@/lib/productosViaje';
import type { Producto } from '@/types/api';
import { labelEnFrase } from '@/lib/productoLabel';
import { useProductoLabels } from '@/hooks/useProductoLabels';
import { conBordeError } from '@/lib/bordeError';
import { FaltaCampo } from '@/components/shared/FaltaCampo';

export type ViajeProductosListaProps = {
  groupId: string;
  value: ViajeProductoItem[];
  onChange: (items: ViajeProductoItem[]) => void;
  opciones: OpcionProducto[];
  triggerClassName: string;
  inputClassName?: string;
  disabled?: boolean;
  getToken?: () => Promise<string | null>;
  onProductoCreado?: (p: Producto) => void;
  /** Falta la carga: borde rojo en las filas sin elegir o, si no hay ninguna, en "+ Agregar". */
  error?: boolean;
  mostrarUnidad?: boolean;
  mostrarPeso?: boolean;
  tenantId?: string;
  labelCarga?: string;
  labelClassName?: string;
};

const FILA_GRID = 'grid grid-cols-[minmax(0,1fr)_5rem_2.25rem] items-center gap-2';

export function ViajeProductosLista({
  groupId,
  value,
  onChange,
  opciones,
  triggerClassName,
  disabled,
  getToken,
  onProductoCreado,
  error = false,
  mostrarUnidad = false,
  mostrarPeso = false,
  tenantId,
  labelCarga,
  labelClassName = 'text-xs font-medium uppercase tracking-[0.08em] text-vialto-steel',
}: ViajeProductosListaProps) {
  const labels = useProductoLabels();
  const [showNuevo, setShowNuevo] = useState(false);
  const [nuevoParaIndex, setNuevoParaIndex] = useState<number | null>(null);
  const [showNuevaPres, setShowNuevaPres] = useState(false);
  const [nuevaPresParaIndex, setNuevaPresParaIndex] = useState<number | null>(null);
  const { presentaciones, agregarPresentacion } = usePresentaciones(tenantId, Boolean(mostrarUnidad));

  const [localOpciones, setLocalOpciones] = useState<OpcionProducto[]>([]);
  const todasLasOpciones = useMemo(() => {
    const ids = new Set(opciones.map((o) => o.id));
    return [...opciones, ...localOpciones.filter((o) => !ids.has(o.id))];
  }, [opciones, localOpciones]);

  const todasLasPresentaciones = useMemo(() => {
    const map = new Map<string, { id: string; nombre: string; activo?: boolean }>();
    for (const p of presentaciones) {
      map.set(p.id, p);
    }
    for (const item of value) {
      if (item.presentacionId && item.presentacion && !map.has(item.presentacionId)) {
        map.set(item.presentacionId, item.presentacion);
      }
    }
    return [...map.values()];
  }, [presentaciones, value]);

  const duplicados = useMemo(
    () => indicesCargaDuplicada(value, mostrarUnidad),
    [value, mostrarUnidad],
  );

  function patchRow(i: number, patch: Partial<ViajeProductoItem>) {
    const next = [...value];
    next[i] = { ...next[i], ...patch };
    onChange(next);
  }

  function removeRow(i: number) {
    onChange(value.filter((_, j) => j !== i));
  }

  function addRow() {
    onChange([...value, { productoId: '', cantidad: 1 }]);
  }

  return (
    <div className="flex flex-col gap-1.5">
      {labelCarga &&
        (value.length > 0 ? (
          <div className={FILA_GRID}>
            <span className={labelClassName}>{labelCarga}</span>
            <span className={labelClassName}>Cantidad</span>
            <span aria-hidden />
          </div>
        ) : (
          <span className={labelClassName}>{labelCarga}</span>
        ))}
      {value.map((item, i) => {
        const incompleta = error && !esCargaItemValida(item, mostrarUnidad);
        const duplicada = duplicados.has(i);
        const marcarFila = incompleta || duplicada;
        return (
          <div key={`${groupId}-prod-${i}`} className="flex flex-col gap-1">
            <div className={FILA_GRID}>
              <div className="min-w-0">
                <ProductoSearchableSelect
                  id={`${groupId}-prod-${i}`}
                  value={item.productoId}
                  onChange={(id) => patchRow(i, { productoId: id })}
                  opciones={todasLasOpciones}
                  triggerClassName={conBordeError(triggerClassName, marcarFila)}
                  disabled={disabled}
                  onNuevoProducto={getToken ? () => { setNuevoParaIndex(i); setShowNuevo(true); } : undefined}
                />
              </div>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                disabled={disabled}
                placeholder="0"
                value={
                  item.cantidadStr !== undefined
                    ? item.cantidadStr
                    : item.cantidad != null
                      ? String(item.cantidad).replace('.', ',')
                      : ''
                }
                onChange={(e) => {
                  const raw = e.target.value;
                  const trimmed = raw.trim();
                  if (!trimmed) {
                    patchRow(i, { cantidadStr: '', cantidad: null });
                    return;
                  }
                  if (!/^\d*([.,]\d*)?$/.test(trimmed)) return;
                  // Se guarda el texto tal cual para poder escribir "1," antes del decimal.
                  patchRow(i, {
                    cantidadStr: raw.replace('.', ','),
                    cantidad: parseDecimalViaje(trimmed),
                  });
                }}
                className={`${triggerClassName} w-full text-right tabular-nums`}
                aria-label={`Cantidad de ${labelEnFrase(labels.singular)} ${i + 1}`}
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => removeRow(i)}
                title={`Quitar ${labelEnFrase(labels.singular)}`}
                aria-label={`Quitar ${labelEnFrase(labels.singular)} ${i + 1}`}
                className="inline-flex h-9 w-9 items-center justify-center border border-black/15 bg-white text-vialto-steel hover:bg-vialto-mist hover:text-vialto-charcoal disabled:opacity-50"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              </button>
            </div>
            {(mostrarUnidad || mostrarPeso) && (
              <div className="flex flex-wrap items-center gap-2">
                {mostrarUnidad && (
                  <div className="min-w-0 flex-1 basis-[10rem]">
                    <PresentacionSearchableSelect
                      id={`${groupId}-pres-${i}`}
                      value={item.presentacionId ?? ''}
                      onChange={(presId) => {
                        const pres = todasLasPresentaciones.find((p) => p.id === presId);
                        patchRow(i, {
                          presentacionId: presId || null,
                          presentacion: pres ? { id: pres.id, nombre: pres.nombre } : null,
                        });
                      }}
                      opciones={todasLasPresentaciones}
                      triggerClassName={conBordeError(triggerClassName, marcarFila)}
                      disabled={disabled}
                      onNuevaPresentacion={
                        getToken
                          ? () => {
                            setNuevaPresParaIndex(i);
                            setShowNuevaPres(true);
                          }
                          : undefined
                      }
                    />
                  </div>
                )}
                {mostrarPeso && (
                  <label
                    className="flex shrink-0 items-center gap-1.5"
                    title="Peso total de esta carga, no por unidad. Ej.: 4 bolsas que pesan 0,5 tn entre todas → 0,5."
                  >
                    <span className="whitespace-nowrap text-xs uppercase tracking-[0.08em] text-vialto-steel">
                      Peso total (tn)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      disabled={disabled}
                      placeholder="0"
                      value={
                        item.pesoTnStr !== undefined
                          ? item.pesoTnStr
                          : item.pesoTn != null
                            ? formatPesoTnInput(item.pesoTn)
                            : ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        const trimmed = raw.trim();
                        if (!trimmed) {
                          patchRow(i, { pesoTnStr: '', pesoTn: null });
                          return;
                        }
                        if (!/^\d*([.,]\d*)?$/.test(trimmed)) return;
                        patchRow(i, {
                          // Coma decimal siempre, igual que "Toneladas" ("0.5" se ve "0,5").
                          pesoTnStr: raw.replace('.', ','),
                          pesoTn: parseDecimalViaje(trimmed),
                        });
                      }}
                      className={`${triggerClassName} w-24 text-right tabular-nums`}
                      aria-label={`Peso en toneladas de ${labelEnFrase(labels.singular)} ${i + 1}`}
                    />
                  </label>
                )}
              </div>
            )}
            <FaltaCampo show={incompleta} />
            <FaltaCampo
              show={!incompleta && duplicada}
              texto={
                item.productoId.trim()
                  ? mostrarUnidad
                    ? `Ya cargaste este ${labelEnFrase(labels.singular)} con la misma unidad.`
                    : `Este ${labelEnFrase(labels.singular)} ya está cargado.`
                  : 'Ya cargaste esta unidad.'
              }
            />
          </div>
        );
      })}
      <button
        type="button"
        disabled={
          disabled ||
          value.some((item) => !esCargaItemValida(item, mostrarUnidad))
        }
        onClick={addRow}
        className="h-9 w-fit px-3 text-xs uppercase tracking-wider border border-black/20 bg-white hover:bg-vialto-mist disabled:opacity-50"
      >
        + Agregar {labelEnFrase(labels.singular)}
      </button>
      {showNuevo && getToken && (
        <ProductoModal
          labels={labels}
          modo="create"
          getToken={getToken}
          onClose={() => { setShowNuevo(false); setNuevoParaIndex(null); }}
          onSaved={(p) => {
            setLocalOpciones((prev) => [
              ...prev,
              opcionDesdeProducto(p),
            ]);
            onProductoCreado?.(p);
            if (nuevoParaIndex !== null) {
              patchRow(nuevoParaIndex, { productoId: p.id });
            } else {
              onChange([...value, { productoId: p.id, cantidad: 1 }]);
            }
            setShowNuevo(false);
            setNuevoParaIndex(null);
          }}
        />
      )}
      {showNuevaPres && getToken && (
        <PresentacionFormModal
          modo="create"
          titulo="Nueva unidad"
          getToken={getToken}
          tenantId={tenantId}
          onClose={() => {
            setShowNuevaPres(false);
            setNuevaPresParaIndex(null);
          }}
          onSaved={(pres) => {
            agregarPresentacion(pres);
            if (nuevaPresParaIndex !== null) {
              patchRow(nuevaPresParaIndex, {
                presentacionId: pres.id,
                presentacion: { id: pres.id, nombre: pres.nombre },
              });
            }
            setShowNuevaPres(false);
            setNuevaPresParaIndex(null);
          }}
        />
      )}
    </div>
  );
}
