import { useState } from 'react';
import { conBordeError } from '@/lib/bordeError';
import { FaltaCampo } from '@/components/shared/FaltaCampo';
import {
  formatNumberForMoneda,
  parseCurrencyForMoneda,
  preserveAmountOnMonedaChange,
  maskCurrencyForMoneda,
  type ViajeMonedaCodigo,
} from '@/lib/currencyMask';
import { resolveClerkUserLabel } from '@/lib/clerkUserLabels';
import { useOrgUserLabels } from '@/hooks/useOrgUserLabels';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ClienteCard } from '@/components/viajes/ViajeClientesFieldset';
import { fechaDiaYmd } from '@/lib/fmtDateUtc';
import type { OtroGasto } from '@/types/api';

export type OtroGastoAutor = { id: string; label: string };

export interface OtroGastoDraft {
  descripcion: string;
  montoStr: string;
  moneda: ViajeMonedaCodigo;
  fecha: string;
  createdBy?: string;
  createdByLabel?: string | null;
  /** Viene de una compra de Cuenta corriente: se muestra de solo lectura y no se manda al guardar. */
  ccCompraId?: string;
}

export function otroGastoAutorFromClerk(
  user: {
    id: string;
    fullName?: string | null;
    primaryEmailAddress?: { emailAddress?: string } | null;
  } | null | undefined,
): OtroGastoAutor | undefined {
  if (!user?.id) return undefined;
  const label =
    user.fullName?.trim() ||
    user.primaryEmailAddress?.emailAddress ||
    user.id;
  return { id: user.id, label };
}

export function formatOtroGastoAutor(
  row: Pick<OtroGastoDraft, 'createdBy' | 'createdByLabel'>,
  labelMap?: ReadonlyMap<string, string>,
): string {
  return resolveClerkUserLabel(row.createdBy, labelMap, row.createdByLabel);
}

type OtroGastoAutorRow = Pick<OtroGastoDraft, 'createdBy' | 'createdByLabel'>;

/** Muestra el autor con truncado y tooltip al hover/focus para nombres largos. */
export function OtroGastoAutorDisplay({
  row,
  labelMap,
  className = '',
  variant = 'inline',
  'aria-label': ariaLabel,
}: {
  row: OtroGastoAutorRow;
  labelMap?: ReadonlyMap<string, string>;
  className?: string;
  /** `field` = celda read-only del formulario; `inline` = tablas y modal historial */
  variant?: 'field' | 'inline';
  'aria-label'?: string;
}) {
  const label = formatOtroGastoAutor(row, labelMap);
  const showTip = label !== '—';

  const shellClass =
    variant === 'field'
      ? 'h-9 flex min-w-0 items-center border border-black/10 bg-vialto-mist/50 px-2 text-sm text-vialto-charcoal'
      : 'min-w-0 text-inherit';

  return (
    <div
      className={`group relative min-w-0 outline-none ${shellClass} ${className}`}
      title={showTip ? label : undefined}
      tabIndex={showTip ? 0 : undefined}
      aria-label={ariaLabel}
    >
      <span className="block min-w-0 truncate cursor-default">{label}</span>
      {showTip && (
        <div
          role="tooltip"
          className="pointer-events-none invisible absolute bottom-full left-0 z-30 mb-1 max-w-[min(16rem,calc(100vw-2rem))] rounded border border-black/10 bg-vialto-charcoal px-2 py-1.5 text-xs font-normal leading-snug text-white shadow-md whitespace-normal break-words opacity-0 transition-[opacity,visibility] group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
        >
          {label}
        </div>
      )}
    </div>
  );
}

export function otroGastoDraftFromApi(g: OtroGasto): OtroGastoDraft {
  const moneda: ViajeMonedaCodigo = g.moneda === 'USD' ? 'USD' : 'ARS';
  return {
    descripcion: g.descripcion,
    montoStr: formatNumberForMoneda(g.monto, moneda),
    moneda,
    fecha: g.fecha ? (fechaDiaYmd(g.fecha) ?? '') : '',
    createdBy: g.createdBy,
    createdByLabel: g.createdByLabel,
    ...(g.ccCompraId ? { ccCompraId: g.ccCompraId } : {}),
  };
}

/**
 * Gasto para mandar al guardar el viaje. Los que vienen de compras de Cuenta corriente
 * no se mandan: el backend conserva los que ya tiene (`mergeGastosConCompras`).
 */
export function otroGastoDraftToApi(
  d: OtroGastoDraft,
): OtroGasto | null {
  if (d.ccCompraId) return null;
  const monto = parseCurrencyForMoneda(d.montoStr, d.moneda);
  if (!d.descripcion.trim() || monto == null || monto < 0) return null;
  const out: OtroGasto = {
    descripcion: d.descripcion.trim(),
    monto,
    moneda: d.moneda,
  };
  if (d.fecha.trim()) out.fecha = fechaDiaYmd(d.fecha.trim()) ?? d.fecha.trim();
  if (d.createdBy?.trim()) out.createdBy = d.createdBy.trim();
  return out;
}

/**
 * Obligatorios de un gasto (mismo criterio que el backend, `OtroGastoDto`):
 * descripción y monto >= 0. La fecha es opcional.
 */
export function faltantesOtroGasto(d: OtroGastoDraft): { descripcion: boolean; monto: boolean } {
  const monto = parseCurrencyForMoneda(d.montoStr, d.moneda);
  return { descripcion: !d.descripcion.trim(), monto: monto == null || monto < 0 };
}

/** true = algún gasto tiene obligatorios vacíos (no se agrega otro ni se crea el viaje). */
export function otrosGastosIncompletos(rows: OtroGastoDraft[]): boolean {
  return rows.some((r) => {
    if (r.ccCompraId) return false;
    const f = faltantesOtroGasto(r);
    return f.descripcion || f.monto;
  });
}

export function emptyOtroGasto(autor?: OtroGastoAutor): OtroGastoDraft {
  return {
    descripcion: '',
    montoStr: '',
    moneda: 'ARS',
    fecha: '',
    ...(autor
      ? { createdBy: autor.id, createdByLabel: autor.label }
      : {}),
  };
}

const fieldLabelClass =
  'text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel';
const disabledClass =
  'disabled:cursor-not-allowed disabled:bg-vialto-mist/40 disabled:text-vialto-steel/80';
const inputClass = `h-9 w-full border border-black/15 bg-white px-2 text-sm ${disabledClass}`;
const smallInputClass = `h-9 w-full border border-black/15 bg-white px-2 text-sm ${disabledClass}`;
const gastoRowGridClassCompact =
  'grid grid-cols-1 gap-4 mb-6 border-b border-black/10 pb-4 last:mb-4 last:border-0 last:pb-0 lg:mb-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_minmax(7rem,11rem)_auto] lg:items-end lg:gap-2 lg:border-0 lg:pb-0';

function gastoFieldLabel(label: string, rowIndex: number, requerido = false) {
  return (
    <span className={`${fieldLabelClass} ${rowIndex > 0 ? 'lg:hidden' : ''}`}>
      {label} {requerido && <span className="text-red-500">*</span>}
    </span>
  );
}

/** Resumen mostrado colapsado en modo tarjeta (`stacked`): monto formateado, o vacío si no hay monto cargado. */
function formatGastoSummary(row: OtroGastoDraft): string {
  const monto = parseCurrencyForMoneda(row.montoStr, row.moneda);
  if (monto == null) return '';
  return `${row.moneda} ${monto.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Gasto que viene de una compra de Cuenta corriente: solo lectura (se cambia desde la compra). */
function GastoDeCompraFila({ row }: { row: OtroGastoDraft }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border border-black/10 bg-vialto-mist/50 px-3 py-2 text-sm">
      <div className="min-w-0">
        <p className="truncate text-vialto-charcoal" title={row.descripcion}>
          {row.descripcion}
        </p>
        <p className="text-xs text-vialto-steel">
          De una compra de Cuenta corriente: se edita desde la compra.
          {row.fecha ? ` · ${row.fecha.split('-').reverse().join('/')}` : ''}
        </p>
      </div>
      <span className="shrink-0 tabular-nums">{formatGastoSummary(row)}</span>
    </div>
  );
}

interface Props {
  rows: OtroGastoDraft[];
  onChange: (rows: OtroGastoDraft[]) => void;
  /** Extra CSS classes for the wrapper */
  className?: string;
  /** Clerk org id para resolver nombres en vista superadmin. */
  tenantId?: string;
  /** Fuerza layout de una columna (con label en cada fila) en vez del grid compacto a partir de `lg:`. Usar cuando el fieldset vive en un contenedor angosto. */
  stacked?: boolean;
  /** Si se muestra la columna "Cargado por". Default true; el dato se sigue guardando igual aunque no se muestre. */
  mostrarCargadoPor?: boolean;
  /** Marca los gastos con obligatorios vacíos: borde rojo + "Falta completar" (ver `faltantesOtroGasto`). */
  marcarIncompletos?: boolean;
  /**
   * Solo lectura: inputs deshabilitados y sin botón de eliminar. Lo usa la edición del
   * viaje cuando tiene factura vigente o está cancelado (el backend rechaza cambios en
   * `otrosGastos`). Liquidar al transportista no lo bloquea.
   */
  disabled?: boolean;
}

export function OtrosGastosFieldset({
  rows,
  onChange,
  className,
  tenantId,
  stacked = false,
  mostrarCargadoPor = true,
  marcarIncompletos = false,
  disabled = false,
}: Props) {
  const userLabelMap = useOrgUserLabels(tenantId);
  const [removeIndex, setRemoveIndex] = useState<number | null>(null);

  function update(i: number, patch: Partial<OtroGastoDraft>) {
    const next = rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r));
    onChange(next);
  }

  function confirmRemove() {
    if (removeIndex === null) return;
    const i = removeIndex;
    setRemoveIndex(null);
    onChange(rows.filter((_, idx) => idx !== i));
  }

  return (
    <div className={className}>
      <div className="mb-2">
        <span className={fieldLabelClass}>Otros gastos</span>
      </div>

      {rows.map((row, i) => {
        if (row.ccCompraId) {
          return <GastoDeCompraFila key={`cc-${row.ccCompraId}`} row={row} />;
        }
        const f = marcarIncompletos
          ? faltantesOtroGasto(row)
          : { descripcion: false, monto: false };
        return stacked ? (
          <ClienteCard
            key={i}
            title={row.descripcion.trim() || `Gasto ${i + 1}`}
            summary={formatGastoSummary(row)}
            removable={!disabled}
            onRemove={() => setRemoveIndex(i)}
          >
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <span className={fieldLabelClass}>
                  Descripción <span className="text-red-500">*</span>
                </span>
                <input
                  type="text"
                  disabled={disabled}
                  value={row.descripcion}
                  onChange={(e) => update(i, { descripcion: e.target.value })}
                  placeholder="Ej. Peaje, estadía…"
                  className={conBordeError(inputClass, f.descripcion)}
                  aria-label={`Descripción gasto ${i + 1}`}
                />
                <FaltaCampo show={f.descripcion} />
              </div>
              <div className="grid grid-cols-[minmax(5rem,1fr)_5rem_minmax(7rem,1fr)] gap-2">
                <div className="flex flex-col gap-1">
                  <span className={fieldLabelClass}>
                    Monto <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    disabled={disabled}
                    value={row.montoStr}
                    onChange={(e) => update(i, { montoStr: maskCurrencyForMoneda(e.target.value, row.moneda) })}
                    placeholder="0.00"
                    className={`${conBordeError(smallInputClass, f.monto)} text-right tabular-nums`}
                    aria-label={`Monto gasto ${i + 1}`}
                  />
                  <FaltaCampo show={f.monto} />
                </div>
                <div className="flex flex-col gap-1">
                  <span className={fieldLabelClass}>Moneda</span>
                  <select
                    disabled={disabled}
                    value={row.moneda}
                    onChange={(e) => {
                      const m = e.target.value as ViajeMonedaCodigo;
                      update(i, {
                        moneda: m,
                        montoStr: preserveAmountOnMonedaChange(row.montoStr, row.moneda, m),
                      });
                    }}
                    className={smallInputClass}
                    aria-label={`Moneda gasto ${i + 1}`}
                  >
                    <option value="ARS">ARS</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <span className={fieldLabelClass}>Fecha</span>
                  <input
                    type="date"
                    disabled={disabled}
                    value={row.fecha}
                    onChange={(e) => update(i, { fecha: e.target.value })}
                    className={smallInputClass}
                    aria-label={`Fecha gasto ${i + 1}`}
                  />
                </div>
              </div>
              {mostrarCargadoPor && (
                <div className="flex min-w-0 flex-col gap-1">
                  <span className={fieldLabelClass}>Cargado por</span>
                  <OtroGastoAutorDisplay
                    row={row}
                    labelMap={userLabelMap}
                    variant="field"
                    aria-label={`Usuario que cargó el gasto ${i + 1}`}
                  />
                </div>
              )}
            </div>
          </ClienteCard>
        ) : (
          <div key={i} className={gastoRowGridClassCompact}>
            {/* Descripción */}
            <div className="flex min-w-0 flex-col gap-1">
              {gastoFieldLabel('Descripción', i, true)}
              <input
                type="text"
                disabled={disabled}
                value={row.descripcion}
                onChange={(e) => update(i, { descripcion: e.target.value })}
                placeholder="Ej. Peaje, estadía…"
                className={conBordeError(inputClass, f.descripcion)}
                aria-label={`Descripción gasto ${i + 1}`}
              />
              <FaltaCampo show={f.descripcion} />
            </div>

            {/* Monto */}
            <div className="flex flex-col gap-1 lg:w-36">
              {gastoFieldLabel('Monto', i, true)}
              <input
                type="text"
                inputMode="decimal"
                disabled={disabled}
                value={row.montoStr}
                onChange={(e) => update(i, { montoStr: maskCurrencyForMoneda(e.target.value, row.moneda) })}
                placeholder="0.00"
                className={`${conBordeError(smallInputClass, f.monto)} text-right tabular-nums lg:w-36`}
                aria-label={`Monto gasto ${i + 1}`}
              />
              <FaltaCampo show={f.monto} />
            </div>

            {/* Moneda */}
            <div className="flex flex-col gap-1 lg:w-20">
              {gastoFieldLabel('Moneda', i)}
              <select
                disabled={disabled}
                value={row.moneda}
                onChange={(e) => {
                  const m = e.target.value as ViajeMonedaCodigo;
                  update(i, {
                    moneda: m,
                    montoStr: preserveAmountOnMonedaChange(row.montoStr, row.moneda, m),
                  });
                }}
                className={`${smallInputClass} lg:w-20`}
                aria-label={`Moneda gasto ${i + 1}`}
              >
                <option value="ARS">ARS</option>
                <option value="USD">USD</option>
              </select>
            </div>

            {/* Fecha */}
            <div className="flex flex-col gap-1 lg:w-36">
              {gastoFieldLabel('Fecha', i)}
              <input
                type="date"
                disabled={disabled}
                value={row.fecha}
                onChange={(e) => update(i, { fecha: e.target.value })}
                className={`${smallInputClass} lg:w-36`}
                aria-label={`Fecha gasto ${i + 1}`}
              />
            </div>

            {/* Cargado por (solo lectura) */}
            {mostrarCargadoPor && (
              <div className="flex min-w-0 flex-col gap-1">
                {gastoFieldLabel('Cargado por', i)}
                <OtroGastoAutorDisplay
                  row={row}
                  labelMap={userLabelMap}
                  variant="field"
                  aria-label={`Usuario que cargó el gasto ${i + 1}`}
                />
              </div>
            )}

            {/* Eliminar */}
            {!disabled && (
            <div className="flex flex-col gap-1">
              {i === 0 ? (
                <span className={`${fieldLabelClass} hidden lg:block`}>&nbsp;</span>
              ) : (
                gastoFieldLabel('Eliminar', i)
              )}
              <button
                type="button"
                onClick={() => setRemoveIndex(i)}
                className="h-9 w-full px-2 border border-red-200 text-red-700 text-xs hover:bg-red-50 active:bg-red-100 lg:w-auto"
                aria-label={`Eliminar gasto ${i + 1}`}
              >
                ✕
              </button>
            </div>
            )}
          </div>
        );
      })}
      <ConfirmDialog
        open={removeIndex !== null}
        title="Eliminar gasto"
        message="¿Eliminás este gasto de la lista?"
        confirmLabel="Eliminar"
        tone="danger"
        onCancel={() => setRemoveIndex(null)}
        onConfirm={confirmRemove}
      />
    </div>
  );
}
