
import { Spinner } from '@/components/ui/Spinner';
import {
  ChoferSearchSelect,
  ClienteSearchSelect,
  TransportistaSearchSelect,
} from '@/components/forms/MaestroSearchSelects';
import {
  ViajeOperacionTipoFieldset,
  type ViajeOperacionModo,
} from '@/components/viajes/ViajeOperacionTipoFieldset';
import { MonedaSelect } from '@/components/forms/MonedaSelect';
import { ViajeFechaHoraFields } from '@/components/viajes/ViajeFechaHoraFields';
import { ViajeVehiculosLista } from '@/components/viajes/ViajeVehiculosLista';
import {
  preserveAmountOnMonedaChange,
  parseCurrencyForMoneda,
  maskCurrencyForMoneda,
  type ViajeMonedaCodigo,
} from '@/lib/currencyMask';
import {
  choferesFlotaPropia,
  labelCantidadViajes,
  mensajesAyudaFlotaPropia,
  normalizarIdEnLista,
  vehiculosFlotaPropia,
} from '@/lib/viajesFlota';
import { useFieldConfig } from '@/hooks/useFieldConfig';
import { useCurrentTenant } from '@/hooks/useCurrentTenant';
import { canAccessEmisionLiquidoProductoArca, canAccessStock } from '@/lib/tenantModules';
import { useProductoLabels } from '@/hooks/useProductoLabels';
import { useEffect, useMemo, useRef } from 'react';
import type { Chofer, Cliente, Transportista, Vehiculo } from '@/types/api';
import type { ViajeInlineDraft } from './viajesSuperadminTypes';
import {
  resolverCantidadConPesos,
  sumaPesosTn,
  type OpcionProducto,
} from '@/lib/productosViaje';
import { ViajeProductosLista } from '@/components/viajes/ViajeProductosLista';

type Props = {
  draft: ViajeInlineDraft;
  setDraft: React.Dispatch<React.SetStateAction<ViajeInlineDraft | null>>;
  clientes: Cliente[];
  choferes: Chofer[];
  transportistas: Transportista[];
  vehiculos: Vehiculo[];
  /** Ruta para abrir alta de vehículo en nueva pestaña */
  crearVehiculoHref?: string;
  /** Aviso si el viaje tenía chofer/vehículo incompatible con flota propia al abrir edición. */
  inconsistenciaHint?: string | null;
  opcionesProducto: OpcionProducto[];
  tableColSpan: number;
  saving: boolean;
  /** Error de validación o API; se muestra encima de los botones Guardar/Cancelar. */
  formError?: string | null;
  errorFechaCarga?: string | null;
  errorFechaDescarga?: string | null;
  onSave: () => void;
  onCancel: () => void;
};

const LABEL =
  'text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.15em] text-vialto-steel';
const INPUT =
  'h-9 border border-black/15 bg-white px-2 text-sm';

export function ViajeInlineEditForm({
  draft,
  setDraft,
  clientes,
  choferes,
  transportistas,
  vehiculos,
  crearVehiculoHref = '/vehiculos/nuevo',
  inconsistenciaHint,
  opcionesProducto,
  tableColSpan,
  saving,
  formError,
  errorFechaCarga,
  errorFechaDescarga,
  onSave,
  onCancel,
}: Props) {
  const { isVisible } = useFieldConfig("viajes");
  const { tenant } = useCurrentTenant();
  const tieneStock = canAccessStock(tenant?.modules ?? []);
  const tieneLiquidoArca = canAccessEmisionLiquidoProductoArca(tenant?.modules ?? []);
  const mostrarUnidad = tieneStock && isVisible("edicion_viaje", "unidadCarga");
  const mostrarPeso = isVisible("edicion_viaje", "pesoCarga");
  const labelCantidad = labelCantidadViajes(tenant);
  const productoLabelsTenant = useProductoLabels();
  const desgloseActivo = isVisible("edicion_viaje", "desgloseMontos");
  const choferesPropios = useMemo(() => choferesFlotaPropia(choferes), [choferes]);
  const vehiculosPropios = useMemo(() => vehiculosFlotaPropia(vehiculos), [vehiculos]);
  const ayudaFlota = useMemo(
    () => mensajesAyudaFlotaPropia(choferes, vehiculos),
    [choferes, vehiculos],
  );

  const lastInitNum = useRef<string | null>(null);
  useEffect(() => {
    if (!draft || !desgloseActivo) return;
    if (lastInitNum.current === draft.numero) return;
    lastInitNum.current = draft.numero;

    setDraft((p) => {
      if (!p) return p;
      let changed = false;
      const next = { ...p };
      if (
        next.cantidadFactura === "" &&
        (!mostrarPeso || sumaPesosTn(next.productoItems) == null)
      ) {
        next.cantidadFactura = "1";
        next.precioUnitarioFactura = next.monto;
        changed = true;
      }
      if (next.cantidadTransportista === "") {
        next.cantidadTransportista = "1";
        next.precioUnitarioTransportista = next.precioTransportistaExterno;
        changed = true;
      }
      return changed ? next : p;
    });
  }, [draft, desgloseActivo, mostrarPeso, setDraft]);

  function set(patch: Partial<ViajeInlineDraft>) {
    setDraft((p) => (p ? { ...p, ...patch } : p));
  }

  function applyModo(m: ViajeOperacionModo) {
    setDraft((p) => {
      if (!p) return p;
      return {
        ...p,
        operacionModo: m,
        ...(m === 'externo'
          ? { choferId: '', vehiculosRows: [] }
          : {
            transportistaId: '',
            choferExternoId: '',
            choferId: normalizarIdEnLista(p.choferId, choferesPropios),
            vehiculosRows:
              p.vehiculosRows.length > 0 ? p.vehiculosRows : [{ tipo: 'tractor', vehiculoId: '' }],
          }),
      };
    });
  }

  return (
    <>
      <tr className="bg-vialto-mist">
        <td colSpan={tableColSpan} className="px-4 py-4">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">

            {/* Cliente + Monto */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:col-span-2 lg:col-span-3">
              <div className="flex flex-col gap-1">
                <span className={LABEL}>Cliente</span>
                <ClienteSearchSelect
                  clientes={clientes}
                  value={draft.clienteId}
                  onChange={(id) => set({ clienteId: id })}
                  inputClassName={INPUT}
                  aria-label="Cliente"
                />
              </div>
              {desgloseActivo ? (
                <>
                  <div className="flex flex-col gap-1">
                    <span className={LABEL}>{labelCantidad}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={draft.cantidadFactura}
                      onChange={(e) => {
                        const val = e.target.value;
                        set({
                          cantidadFactura: val,
                          cantidadFacturaManual: val.trim() !== '',
                        });
                      }}
                      placeholder="0.00"
                      className={`min-w-0 flex-1 ${INPUT} text-right tabular-nums`}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className={LABEL}>Tarifa</span>
                    <div className="flex min-w-0 gap-2">
                      <input
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={draft.precioUnitarioFactura}
                        onChange={(e) =>
                          set({
                            precioUnitarioFactura: maskCurrencyForMoneda(
                              e.target.value,
                              draft.monedaMonto,
                            ),
                          })
                        }
                        placeholder="0.00"
                        className={`min-w-0 flex-1 ${INPUT} text-right tabular-nums`}
                      />
                      <MonedaSelect
                        value={draft.monedaMonto}
                        onChange={(m: ViajeMonedaCodigo) =>
                          set({
                            monedaMonto: m,
                            precioUnitarioFactura: preserveAmountOnMonedaChange(
                              draft.precioUnitarioFactura,
                              draft.monedaMonto,
                              m,
                            ),
                          })
                        }
                        aria-label="Moneda precio unitario"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className={LABEL}>Total</span>
                    <div className={`flex items-center px-3 h-9 rounded-none border border-black/15 bg-vialto-mist/40 text-vialto-steel text-right tabular-nums min-w-0`}>
                      <span className="w-full truncate text-sm">
                        {(
                          (Number(draft.cantidadFactura.replace(",", ".")) || 0) *
                          (parseCurrencyForMoneda(draft.precioUnitarioFactura, draft.monedaMonto) || 0)
                        ).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-1">
                  <span className={LABEL}>Monto a facturar</span>
                  <div className="flex min-w-0 gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={draft.monto}
                      onChange={(e) => set({ monto: e.target.value })}
                      placeholder="0.00"
                      className={`min-w-0 flex-1 ${INPUT} text-right tabular-nums`}
                    />
                    <MonedaSelect
                      value={draft.monedaMonto}
                      onChange={(m: ViajeMonedaCodigo) =>
                        set({
                          monedaMonto: m,
                          monto: preserveAmountOnMonedaChange(draft.monto, draft.monedaMonto, m),
                        })
                      }
                      aria-label="Moneda monto a facturar"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Operación: externo o flota propia */}
            <ViajeOperacionTipoFieldset
              modo={draft.operacionModo}
              onModoChange={applyModo}
              groupName={`viaje-op-sa-${draft.numero || 'edit'}`}
              externoContent={
                <div className="grid gap-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className={LABEL}>Transporte / Porteador</span>
                      <TransportistaSearchSelect
                        transportistas={transportistas}
                        value={draft.transportistaId}
                        mostrarTipo={!tieneLiquidoArca}
                        onChange={(id) => set({ transportistaId: id })}
                        inputClassName={INPUT}
                        aria-label="Transporte / Porteador"
                      />
                    </div>
                    {desgloseActivo ? (
                      <>
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className={LABEL}>Cantidad</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            value={draft.cantidadTransportista}
                            onChange={(e) => set({ cantidadTransportista: e.target.value })}
                            placeholder="0.00"
                            className={`min-w-0 flex-1 ${INPUT} text-right tabular-nums`}
                          />
                        </div>
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className={LABEL}>Precio unitario</span>
                          <div className="flex min-w-0 gap-2">
                            <input
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              value={draft.precioUnitarioTransportista}
                              onChange={(e) =>
                                set({
                                  precioUnitarioTransportista: maskCurrencyForMoneda(
                                    e.target.value,
                                    draft.monedaPrecioTransportistaExterno,
                                  ),
                                })
                              }
                              placeholder="0.00"
                              className={`min-w-0 flex-1 ${INPUT} text-right tabular-nums`}
                            />
                            <MonedaSelect
                              value={draft.monedaPrecioTransportistaExterno}
                              onChange={(m: ViajeMonedaCodigo) =>
                                set({
                                  monedaPrecioTransportistaExterno: m,
                                  precioUnitarioTransportista: preserveAmountOnMonedaChange(
                                    draft.precioUnitarioTransportista,
                                    draft.monedaPrecioTransportistaExterno,
                                    m,
                                  ),
                                })
                              }
                              aria-label="Moneda precio unitario transportista"
                            />
                          </div>
                        </div>
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className={LABEL}>Pago a transporte</span>
                          <div className={`flex items-center px-3 h-9 rounded-none border border-black/15 bg-vialto-mist/40 text-vialto-steel text-right tabular-nums min-w-0`}>
                            <span className="w-full truncate text-sm">
                              {(
                                (Number(draft.cantidadTransportista.replace(",", ".")) || 0) *
                                (parseCurrencyForMoneda(draft.precioUnitarioTransportista, draft.monedaPrecioTransportistaExterno) || 0)
                              ).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className={LABEL}>Precio transporte</span>
                        <div className="flex min-w-0 gap-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            value={draft.precioTransportistaExterno}
                            onChange={(e) => set({ precioTransportistaExterno: e.target.value })}
                            placeholder="0.00"
                            className={`min-w-0 flex-1 ${INPUT} text-right tabular-nums`}
                          />
                          <MonedaSelect
                            value={draft.monedaPrecioTransportistaExterno}
                            onChange={(m: ViajeMonedaCodigo) =>
                              set({
                                monedaPrecioTransportistaExterno: m,
                                precioTransportistaExterno: preserveAmountOnMonedaChange(
                                  draft.precioTransportistaExterno,
                                  draft.monedaPrecioTransportistaExterno,
                                  m,
                                ),
                              })
                            }
                            aria-label="Moneda precio transporte / porteador"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="grid gap-3">
                    <div className="flex min-w-0 flex-col gap-1 max-w-md">
                      <span className={LABEL}>Chofer</span>
                      <ChoferSearchSelect
                        choferes={choferes}
                        value={draft.choferExternoId}
                        onChange={(id) => set({ choferExternoId: id })}
                        inputClassName={INPUT}
                        aria-label="Chofer transporte / porteador"
                      />
                    </div>
                    <ViajeVehiculosLista
                      groupId={`viaje-sa-ext-${draft.numero || 'e'}`}
                      crearVehiculoHref={crearVehiculoHref ?? '/vehiculos/nuevo'}
                      rows={draft.vehiculosRows}
                      onChange={(rows) => set({ vehiculosRows: rows })}
                      vehiculos={vehiculos}
                      alMenosUno={false}
                    />
                  </div>
                </div>
              }
              propioContent={
                <div className="grid gap-3">
                  <div className="flex min-w-0 flex-col gap-1 max-w-md">
                    <span className={LABEL}>Chofer (flota propia)</span>
                    <ChoferSearchSelect
                      choferes={choferesPropios}
                      value={draft.choferId}
                      onChange={(id) => set({ choferId: id })}
                      inputClassName={INPUT}
                      aria-label="Chofer flota propia"
                    />
                    {ayudaFlota.chofer && (
                      <p className="text-xs text-amber-800/90">{ayudaFlota.chofer}</p>
                    )}
                  </div>
                  <ViajeVehiculosLista
                    groupId={`viaje-sa-${draft.numero || 'e'}`}
                    crearVehiculoHref={crearVehiculoHref}
                    rows={draft.vehiculosRows}
                    onChange={(rows) => set({ vehiculosRows: rows })}
                    vehiculos={vehiculosPropios}
                  />
                  {ayudaFlota.vehiculo && (
                    <p className="text-xs text-amber-800/90">{ayudaFlota.vehiculo}</p>
                  )}
                  {inconsistenciaHint ? (
                    <p className="text-xs text-amber-800/90">{inconsistenciaHint}</p>
                  ) : null}
                </div>
              }
            />

            <ViajeFechaHoraFields
              fechaCarga={draft.fechaCarga}
              horaCarga={draft.horaCarga}
              fechaDescarga={draft.fechaDescarga}
              horaDescarga={draft.horaDescarga}
              onPatch={(p) => set(p)}
              labelClassName={LABEL}
              inputClassName={INPUT}
              errorFechaCarga={errorFechaCarga}
              errorFechaDescarga={errorFechaDescarga}
            />

            {/* Km / Litros */}
            {(isVisible("edicion_viaje", "kmRecorridos") ||
              isVisible("edicion_viaje", "litrosConsumidos")) && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:col-span-2 lg:col-span-3">
                  {isVisible("edicion_viaje", "kmRecorridos") && (
                    <div className="flex flex-col gap-1">
                      <span className={LABEL}>Km recorridos</span>
                      <input
                        type="number"
                        value={draft.kmRecorridos}
                        onChange={(e) => set({ kmRecorridos: e.target.value })}
                        placeholder="0"
                        className={INPUT}
                      />
                    </div>
                  )}
                  {isVisible("edicion_viaje", "litrosConsumidos") && (
                    <div className="flex flex-col gap-1">
                      <span className={LABEL}>Litros consumidos</span>
                      <input
                        type="number"
                        value={draft.litrosConsumidos}
                        onChange={(e) => set({ litrosConsumidos: e.target.value })}
                        placeholder="0"
                        className={INPUT}
                      />
                    </div>
                  )}
                </div>
              )}

            {isVisible('edicion_viaje', 'productoItems') && (
              <div className="flex flex-col gap-1 md:col-span-2 lg:col-span-3">
                <ViajeProductosLista
                  labelCarga={productoLabelsTenant.plural}
                  labelClassName={LABEL}
                  groupId={`viaje-inline-${draft.numero || 'e'}`}
                  value={draft.productoItems}
                  onChange={(items) =>
                    setDraft((p) => {
                      if (!p) return p;
                      const autocompletar =
                        mostrarPeso &&
                        desgloseActivo &&
                        labelCantidad === 'Toneladas';
                      return {
                        ...p,
                        productoItems: items,
                        ...(autocompletar
                          ? {
                            cantidadFactura: resolverCantidadConPesos(
                              p.cantidadFactura,
                              Boolean(p.cantidadFacturaManual),
                              items,
                              p.productoItems,
                            ),
                          }
                          : {}),
                      };
                    })
                  }
                  opciones={opcionesProducto}
                  triggerClassName={INPUT}
                  inputClassName={INPUT}
                  disabled={saving}
                  mostrarUnidad={mostrarUnidad}
                  mostrarPeso={mostrarPeso}
                />
              </div>
            )}

            <div className="flex flex-col gap-1 md:col-span-2 lg:col-span-3">
              <span className={LABEL}>ID propio</span>
              <input
                type="text"
                value={draft.numeroIdentificacionPersonalizado}
                onChange={(e) =>
                  set({ numeroIdentificacionPersonalizado: e.target.value })
                }
                placeholder="Ej: número de CTG"
                className={INPUT}
              />
            </div>

            {isVisible("edicion_viaje", "detalleCarga") && (
              <div className="flex flex-col gap-1 md:col-span-2 lg:col-span-3">
                <span className={LABEL}>Detalle de la mercadería</span>
                <textarea
                  value={draft.detalleCarga}
                  onChange={(e) => set({ detalleCarga: e.target.value })}
                  placeholder="Ej.: 20 pallets, refrigerado, precinto 1234"
                  className="min-h-20 border border-black/15 bg-white px-2 py-2 text-sm"
                />
              </div>
            )}

            {/* Observaciones */}
            {isVisible("edicion_viaje", "observaciones") && (
              <div className="flex flex-col gap-1 md:col-span-2 lg:col-span-3">
                <span className={LABEL}>Observaciones</span>
                <textarea
                  value={draft.observaciones}
                  onChange={(e) => set({ observaciones: e.target.value })}
                  placeholder="Cualquier otra nota del viaje"
                  className="min-h-20 border border-black/15 bg-white px-2 py-2 text-sm"
                />
              </div>
            )}
          </div>

          {formError && (
            <p role="alert" className="mt-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded px-3 py-2">
              {formError}
            </p>
          )}

          {/* Acciones del form */}
          <div className="mt-3 inline-flex gap-2">
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="inline-flex items-center gap-2 text-xs uppercase tracking-wider px-3 py-1 border border-black/20 bg-vialto-charcoal text-white hover:bg-vialto-graphite disabled:opacity-60"
            >
              {saving && <Spinner className="h-3.5 w-3.5" />}
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="text-xs uppercase tracking-wider px-3 py-1 border border-black/20 hover:bg-vialto-mist disabled:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </td>
      </tr>
    </>
  );
}
