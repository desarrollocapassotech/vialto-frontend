import { useAuth } from '@clerk/clerk-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ComprobanteAdjuntoField } from '@/components/shared/ComprobanteAdjuntoField';
import { uploadComprobante } from '@/lib/comprobanteUpload';
import { useAbrirAdjunto } from '@/hooks/useAbrirAdjunto';
import { useAutocompletarNumeroComprobante } from '@/hooks/useAutocompletarNumeroComprobante';
import { ChevronRight } from 'lucide-react';
import {
  ViewModalShell,
  viewModalBtnGhost,
  viewModalBtnPrimary,
} from '@/components/ui/ViewModalShell';
import { MonedaSelect } from '@/components/forms/MonedaSelect';
import { ErrorPieModal } from '@/components/shared/ErrorPieModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  FacturaLineasEditor,
  computeFacturaTotales,
  computeIvaPorAlicuota,
  labelIvaAlicuota,
  toFacturaLineasPayload,
  validateFacturaLineasDraft,
  type FacturaLineaDraft,
} from '@/components/facturacion/FacturaLineasEditor';
import {
  formatCurrencyArFromNumber,
  maskCurrencyArInput,
  parseCurrencyAr,
  type ViajeMonedaCodigo,
} from '@/lib/currencyMask';
import { fechaDiaYmd, fmtDateUtc } from '@/lib/fmtDateUtc';
import { friendlyError } from '@/lib/friendlyError';
import { useToast } from '@/lib/toast';
import { useConfirmarDescarte } from '@/hooks/useConfirmarDescarte';
import { roundMoney2 } from '@/lib/facturaTotales';
import {
  ViajesCompraField,
  errorRepartoViajes,
  viajeCompraDraftFromApi,
  viajesCompraToApi,
  type ViajeCompraDraft,
} from './ViajesCompraField';
import { abrirAdjuntoEnPestana } from '@/lib/abrirAdjunto';
import {
  actualizarMovimiento,
  apiPathOrdenPago,
  tieneOrdenPago,
  claseMontoCobroPago,
  eliminarMovimiento,
  estadoMovimientoCcLabel,
  type MovimientoCc,
} from '@/lib/cuentaCorriente';
import { imputacionesDeCargo } from './ImputacionesCargoModal';
import { DeshacerImputacionButton } from './DeshacerImputacionButton';

const inputClass = 'h-9 w-full border border-black/15 bg-white px-2 text-sm';
const labelClass = 'block text-xs uppercase tracking-wider text-vialto-steel mb-1';

/** IVA con el que arranca una línea nueva, igual que al crear la venta/compra. */
const IVA_PCT_DEFAULT = 21;

type Props = {
  movimiento: MovimientoCc;
  /** Movimientos de la cuenta: de acá salen las imputaciones. */
  movimientos: MovimientoCc[];
  onClose: () => void;
  /** Después de guardar: recargar la grilla. */
  onSaved: () => void;
  /**
   * Factura/liquidación (no manual): su edición es la de siempre (número y vencimiento,
   * `ComprobanteCcModal`). Null = no se puede editar nada.
   */
  onEditarAutomatico: (() => void) | null;
  /** Abre el detalle de un comprobante asociado (el cobro de una venta, la venta de un cobro). */
  onVerMovimiento: (m: MovimientoCc) => void;
  /** Vista de solo lectura del superadmin: sin Editar, Eliminar ni Deshacer imputación. */
  soloLectura?: boolean;
};

const monto = (n: number, moneda: string) => `$ ${formatCurrencyArFromNumber(n)} ${moneda}`;

/** Nombre del movimiento para el título y el botón: venta / compra / cobro / pago. */
export function nombreMovimientoCc(m: MovimientoCc): string {
  if (m.tipo === 'pago') return m.clienteId ? 'cobro' : 'pago';
  return m.clienteId ? 'venta' : 'compra';
}

/**
 * ¿Se puede eliminar? Toda venta/compra/cobro/pago manual no anulado, aunque esté imputado
 * (el backend deshace sus imputaciones antes de borrarlo). Facturas, liquidaciones y
 * anulaciones no: se manejan desde su módulo. Lo usan el botón del modal y la fila.
 */
export function movimientoCcEliminable(m: MovimientoCc): boolean {
  return (
    m.origen === 'manual' &&
    m.estadoDisponibilidad !== 'anulado' &&
    (m.tipo === 'cargo' || m.tipo === 'pago')
  );
}

/** Cuántas imputaciones tiene (para avisar que se deshacen al eliminar). */
export function cantidadImputacionesCc(m: MovimientoCc, movimientos: MovimientoCc[]): number {
  if (m.tipo === 'pago') return m.imputacionesPorCargo?.length ?? 0;
  if (m.tipo === 'cargo') return imputacionesDeCargo(m, movimientos).length;
  return 0;
}

/** Confirmación + eliminar una venta/compra/cobro/pago manual (deshace sus imputaciones). */
export function EliminarMovimientoDialog({
  movimiento: m,
  cantidadImputaciones,
  onCancel,
  onEliminado,
}: {
  movimiento: MovimientoCc;
  /** Imputaciones que se van a deshacer (0 = ninguna). */
  cantidadImputaciones: number;
  onCancel: () => void;
  /** Después de eliminar: recargar la grilla (y cerrar el modal que lo mostraba). */
  onEliminado: () => void;
}) {
  const { getToken } = useAuth();
  const { showToast } = useToast();
  const [eliminando, setEliminando] = useState(false);
  const nombre = nombreMovimientoCc(m);
  const esCargo = m.tipo === 'cargo';

  async function eliminar() {
    setEliminando(true);
    try {
      await eliminarMovimiento(() => getToken(), m.id);
      // Venta/compra en femenino, cobro/pago en masculino.
      showToast(`${nombre[0].toUpperCase()}${nombre.slice(1)} eliminad${esCargo ? 'a' : 'o'}.`, 'success');
      onEliminado();
    } catch (err) {
      showToast(friendlyError(err, 'cuentaCorriente'), 'error');
    } finally {
      setEliminando(false);
    }
  }

  return (
    <ConfirmDialog
      open
      title={`¿Eliminar ${esCargo ? 'la' : 'el'} ${nombre}?`}
      message={`Se elimina ${esCargo ? 'la' : 'el'} ${nombre} ${
        m.numeroComprobante?.trim() || 'sin comprobante'
      } por ${monto(m.importe, m.moneda)}.${
        cantidadImputaciones > 0
          ? ` Antes se ${cantidadImputaciones === 1 ? 'deshace su imputación' : `deshacen sus ${cantidadImputaciones} imputaciones`}: ${
              esCargo
                ? `${m.clienteId ? 'los cobros vuelven' : 'los pagos vuelven'} a quedar sin imputar`
                : `${m.clienteId ? 'las ventas vuelven' : 'las compras vuelven'} a quedar pendientes`
            }.`
          : ''
      } El saldo de la cuenta se recalcula sin este movimiento.`}
      confirmLabel="Eliminar"
      cancelLabel="Cancelar"
      tone="danger"
      busy={eliminando}
      onCancel={onCancel}
      onConfirm={() => void eliminar()}
    />
  );
}

/** Líneas para editar: las guardadas o, en una venta/compra vieja, una sola con su importe e IVA. */
function lineasIniciales(m: MovimientoCc): FacturaLineaDraft[] {
  if (m.lineas?.length) {
    return m.lineas.map((l) => ({ descripcion: l.descripcion, importe: l.importe, ivaPct: l.ivaPct }));
  }
  return [
    {
      descripcion: m.concepto,
      importe: m.importeNeto ?? m.importe,
      ivaPct: m.ivaPct ?? 0,
    },
  ];
}

function Dato({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 px-3 py-2">
      <dt className="text-[11px] uppercase tracking-wider text-vialto-steel">{label}</dt>
      <dd className="truncate text-sm text-vialto-charcoal">{children}</dd>
    </div>
  );
}

/**
 * Detalle de una venta/compra/cobro/pago con todos sus datos y, si es manual, edición de
 * todo: comprobante, fechas, medio de cobro, moneda e importe/líneas (estos dos últimos
 * solo sin imputaciones, porque cambiarían saldos ya imputados).
 */
export function MovimientoCcDetalleModal({
  movimiento: m,
  movimientos,
  onClose,
  onSaved,
  onEditarAutomatico,
  onVerMovimiento,
  soloLectura = false,
}: Props) {
  const { getToken } = useAuth();
  const { showToast } = useToast();
  const nombre = nombreMovimientoCc(m);
  const esCargo = m.tipo === 'cargo';
  const esCliente = !!m.clienteId;
  /** Venta/compra: su factura; cobro: el recibo; pago: la orden de pago. */
  const nombreNumero = esCargo
    ? 'Número de comprobante'
    : esCliente
      ? 'Número de recibo'
      : 'Número de orden de pago';
  const manual = m.origen === 'manual';
  /** Pago a proveedor: el número de la orden de pago lo asigna el sistema, no se edita. */
  const esPagoProveedor = m.tipo === 'pago' && !esCliente;
  const anulado = m.estadoDisponibilidad === 'anulado';
  const porId = new Map(movimientos.map((x) => [x.id, x]));

  // Imputaciones: de la venta/compra (qué cobros la cancelan) o del cobro/pago (a qué ventas fue).
  const imputaciones = esCargo
    ? imputacionesDeCargo(m, movimientos).map(({ pago, importe, imputacionId }) => ({
        otro: pago,
        importe,
        imputacionId,
      }))
    : (m.imputacionesPorCargo ?? []).map((i) => ({
        otro: porId.get(i.cargoId) ?? null,
        importe: i.importe,
        imputacionId: i.imputacionId,
      }));
  const tieneImputaciones = imputaciones.length > 0;
  const editable = !soloLectura && manual && !anulado;
  const puedeEditar = editable || (!soloLectura && !!onEditarAutomatico);
  // Eliminar aunque esté imputado: el backend deshace sus imputaciones antes.
  const puedeEliminar = !soloLectura && movimientoCcEliminable(m);
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);

  const [editando, setEditando] = useState(false);
  const [numero, setNumero] = useState(m.numeroComprobante ?? '');
  const [fecha, setFecha] = useState(fechaDiaYmd(m.fecha) ?? '');
  const [vencimiento, setVencimiento] = useState(fechaDiaYmd(m.fechaVencimiento) ?? '');
  const [moneda, setMoneda] = useState<ViajeMonedaCodigo>(m.moneda as ViajeMonedaCodigo);
  const [importeStr, setImporteStr] = useState(formatCurrencyArFromNumber(m.importe));
  const [formaPago, setFormaPago] = useState(m.referencia ?? '');
  const [lineas, setLineas] = useState<FacturaLineaDraft[]>(() => lineasIniciales(m));
  const [lineasIncompletas, setLineasIncompletas] = useState<number[]>([]);
  // Compra manual: viajes a los que se carga como gasto (opcional).
  const esCompra = esCargo && !esCliente;
  const viajesGuardados = m.viajesCompra ?? [];
  const [viajes, setViajes] = useState<ViajeCompraDraft[]>(() =>
    viajesGuardados.map(viajeCompraDraftFromApi),
  );
  const [marcarErrorViajes, setMarcarErrorViajes] = useState(false);
  const netoLineas = roundMoney2(lineas.reduce((s, l) => s + (Number(l.importe) || 0), 0));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Archivo del comprobante (movimiento manual). Al adjuntar una factura de ARCA se
  // completa el número si está vacío o lo había completado el sistema.
  const { abrirAdjunto, visorAdjunto } = useAbrirAdjunto();
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);
  const [quitarArchivo, setQuitarArchivo] = useState(false);
  const autocompletarNumero = useAutocompletarNumeroComprobante();
  const estadoAdjuntoRef = useRef({ comprobanteFile, numero });
  estadoAdjuntoRef.current = { comprobanteFile, numero };
  function cambiarArchivo(file: File | null) {
    setComprobanteFile(file);
    if (!file) return;
    setQuitarArchivo(false);
    void autocompletarNumero(file, {
      vigente: () => estadoAdjuntoRef.current.comprobanteFile === file,
      numeroActual: () => estadoAdjuntoRef.current.numero,
      aplicar: (_leido, nuevo) => setNumero(nuevo),
    });
  }
  /** Mensaje de la confirmación de cambio de importe con imputaciones (null = cerrada). */
  const [confirmarImporte, setConfirmarImporte] = useState<string | null>(null);
  /** Vencimiento anterior a la emisión (YYYY-MM-DD, se comparan como texto). */
  const vencimientoAnterior = !!vencimiento && !!fecha && vencimiento < fecha;
  // Cerrar/cancelar con cambios sin guardar pide confirmación y cierra todo (no vuelve a "Ver").
  // Guardia solo en modo editar (regla de CLAUDE.md: ver + editar en el mismo modal).
  const descarte = useConfirmarDescarte(onClose, editando);

  // Detalle de importes para ver: líneas guardadas, o el neto + IVA de la carga vieja.
  const lineasVista = m.lineas?.length ? lineasIniciales(m) : null;
  const totalesVista = lineasVista ? computeFacturaTotales(lineasVista, IVA_PCT_DEFAULT) : null;
  const ivaVista = lineasVista ? computeIvaPorAlicuota(lineasVista, IVA_PCT_DEFAULT) : [];

  function editar() {
    if (!editable) {
      onEditarAutomatico?.();
      return;
    }
    setEditando(true);
  }

  /** Total que va a quedar con lo cargado en el formulario (para comparar con el actual). */
  function totalNuevo(): number | null {
    if (esCargo) return computeFacturaTotales(lineas, IVA_PCT_DEFAULT).total;
    const n = parseCurrencyAr(importeStr);
    return n && n > 0 ? n : null;
  }

  /**
   * Cambio de importe con imputaciones: antes de guardar se confirma, diciendo qué va a
   * pasar (se recalcula lo pendiente, o se recortan imputaciones si queda por debajo).
   */
  function mensajeCambioImporte(nuevo: number): string {
    const imputado = imputaciones.reduce((s, i) => s + i.importe, 0);
    const otro = esCargo ? (esCliente ? 'los cobros' : 'los pagos') : esCliente ? 'las ventas' : 'las compras';
    const base = `El importe pasa de ${monto(m.importe, m.moneda)} a ${monto(nuevo, m.moneda)} y tiene ${monto(imputado, m.moneda)} imputados.`;
    if (nuevo + 0.005 < imputado) {
      return `${base} Se van a recortar imputaciones por ${monto(imputado - nuevo, m.moneda)}, de la más nueva a la más vieja: ese importe vuelve a quedar disponible en ${otro}.`;
    }
    return esCargo
      ? `${base} Las imputaciones quedan igual y ${esCliente ? 'la venta' : 'la compra'} queda con ${monto(nuevo - imputado, m.moneda)} pendientes.`
      : `${base} Las imputaciones quedan igual y quedan ${monto(nuevo - imputado, m.moneda)} sin imputar (a cuenta).`;
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!validarFormulario()) return;
    const nuevo = totalNuevo();
    if (tieneImputaciones && nuevo != null && Math.abs(nuevo - m.importe) > 0.005) {
      setConfirmarImporte(mensajeCambioImporte(nuevo));
      return;
    }
    await enviar();
  }

  /** Validaciones del formulario; muestra el error y devuelve false si algo falta. */
  function validarFormulario(): boolean {
    if (!esPagoProveedor && !numero.trim()) {
      setError(`Ingresá el ${nombreNumero.toLowerCase()}.`);
      return false;
    }
    if (!fecha) {
      setError('Ingresá la fecha de emisión.');
      return false;
    }
    if (esCargo && vencimientoAnterior) {
      setError('El vencimiento no puede ser anterior a la fecha de emisión.');
      return false;
    }
    if (esCargo) {
      const v = validateFacturaLineasDraft(lineas);
      if (!v.ok) {
        setLineasIncompletas(v.indices);
        setError(v.message);
        return false;
      }
    } else if (totalNuevo() == null) {
      setError('Ingresá un importe mayor a 0.');
      return false;
    }
    if (esCompra) {
      const errViajes = errorRepartoViajes(viajes, netoLineas);
      if (errViajes) {
        setMarcarErrorViajes(true);
        setError(errViajes);
        return false;
      }
    }
    return true;
  }

  async function enviar() {
    setConfirmarImporte(null);
    const importe = esCargo ? undefined : (totalNuevo() ?? undefined);
    setSaving(true);
    setError(null);
    try {
      // Archivo: uno nuevo se sube; "Quitar" sin elegir otro lo borra; si no, no se toca.
      const comprobanteUrl = !esCargo
        ? undefined
        : comprobanteFile
        ? await uploadComprobante(() => getToken(), comprobanteFile, 'cuenta-corriente')
        : quitarArchivo
          ? null
          : undefined;
      await actualizarMovimiento(() => getToken(), m.id, {
        ...(comprobanteUrl !== undefined ? { comprobanteUrl } : {}),
        // La orden de pago la numera el sistema: no se toca.
        ...(esPagoProveedor ? {} : { numeroComprobante: numero.trim() }),
        fecha,
        ...(esCargo ? { fechaVencimiento: vencimiento || null } : { formaPago: formaPago.trim() }),
        // El importe se manda siempre: con imputaciones, el backend las ajusta al nuevo total.
        // La moneda solo sin imputaciones (no se imputa entre monedas).
        ...(tieneImputaciones ? {} : { moneda }),
        ...(esCargo
          ? {
              lineas: toFacturaLineasPayload(lineas).map((l) => ({
                descripcion: l.descripcion,
                importe: l.importe,
                ivaPct: l.ivaPct ?? IVA_PCT_DEFAULT,
              })),
            }
          : { importe }),
        ...(esCompra ? { viajes: viajesCompraToApi(viajes) } : {}),
      });
      // Venta/compra en femenino, cobro/pago en masculino.
      showToast(
        `${nombre[0].toUpperCase()}${nombre.slice(1)} actualizad${esCargo ? 'a' : 'o'}.`,
        'success',
      );
      onSaved();
      onClose();
    } catch (err) {
      setError(friendlyError(err, 'cuentaCorriente'));
    } finally {
      setSaving(false);
    }
  }

  // El número va siempre en el título (por eso no se repite en la franja de datos).
  const titulo = `${editando ? 'Editar' : 'Ver'} ${nombre} · ${m.numeroComprobante?.trim() || 'sin comprobante'}`;
  const tipoNoObvio = !['VENTA', 'COMPRA', 'COBRO', 'PAGO'].includes(m.concepto);

  return (
    <ViewModalShell
      ayuda="cuenta-corriente-movimiento"
      title={titulo}
      onClose={descarte.solicitarCierre}
      descarte={descarte}
      maxWidthClass={esCargo ? 'sm:max-w-5xl' : 'sm:max-w-3xl'}
      scrollBody
      // `key` distinta en cada botón: sin ella React reutiliza el botón "Editar" (type=button)
      // como "Guardar" (type=submit) en el mismo click, y el navegador envía el formulario
      // apenas se abre la edición (se guardaba solo y se cerraba).
      footer={
        editando ? (
          <>
            <ErrorPieModal key="error" error={error} />
            <button key="cancelar" type="button" className={viewModalBtnGhost} onClick={descarte.solicitarCierre}>
              Cancelar
            </button>
            <button
              key="guardar"
              type="submit"
              form="detalle-cc-form"
              className={viewModalBtnPrimary}
              disabled={saving}
            >
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </>
        ) : (
          <>
            {/* Eliminar: manual y no anulado (aunque esté imputado: el backend deshace las imputaciones). */}
            {puedeEliminar && (
              <button
                key="eliminar"
                type="button"
                className={`${viewModalBtnGhost} mr-auto border-red-200 text-red-700 hover:bg-red-50`}
                onClick={() => setConfirmandoEliminar(true)}
              >
                Eliminar
              </button>
            )}
            <button key="cerrar" type="button" className={viewModalBtnGhost} onClick={onClose}>
              Cerrar
            </button>
            {puedeEditar && (
              <button key="editar" type="button" className={viewModalBtnPrimary} onClick={editar}>
                Editar
              </button>
            )}
          </>
        )
      }
    >
      {editando ? (
        <form id="detalle-cc-form" onSubmit={guardar} className="space-y-4">
          <div
            className={`grid grid-cols-1 items-start gap-3 ${
              esCargo
                ? 'sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_7rem]'
                : 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]'
            }`}
          >
            {/* Venta/compra: archivo a la izquierda del número, como en Nueva factura.
                Cobro/pago no lleva archivo (se confundía con la factura que cancela). */}
            {esCargo && (
              <div className="min-w-0 sm:max-w-[14rem]">
                <ComprobanteAdjuntoField
                  file={comprobanteFile}
                  existingUrl={quitarArchivo ? null : m.comprobanteUrl}
                  onFileChange={cambiarArchivo}
                  onClearExisting={() => setQuitarArchivo(true)}
                  disabled={saving}
                  labelClassName={labelClass}
                />
              </div>
            )}
            <div>
              <label className={labelClass} htmlFor="det-numero">
                {nombreNumero} {!esPagoProveedor && <span className="text-red-500">*</span>}
              </label>
              {esPagoProveedor ? (
                // La orden de pago la numera el sistema: solo se muestra.
                <input
                  id="det-numero"
                  type="text"
                  readOnly
                  tabIndex={-1}
                  value={numero || 's/n'}
                  className={`${inputClass} cursor-default border-dashed bg-vialto-mist/60 tabular-nums text-vialto-steel`}
                />
              ) : (
                <input
                  id="det-numero"
                  type="text"
                  maxLength={64}
                  className={inputClass}
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                  required
                />
              )}
            </div>
            {esCargo ? (
              <div>
                <label className={labelClass} htmlFor="det-fecha">
                  Fecha de emisión
                </label>
                <input
                  id="det-fecha"
                  type="date"
                  className={inputClass}
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  required
                />
              </div>
            ) : (
              <div>
                <label className={labelClass} htmlFor="det-importe">
                  Importe
                </label>
                <input
                  id="det-importe"
                  type="text"
                  inputMode="decimal"
                  className={inputClass}
                  value={importeStr}
                  onChange={(e) => setImporteStr(maskCurrencyArInput(e.target.value))}
                  required
                />
              </div>
            )}
            <div>
              <label className={labelClass} htmlFor="det-moneda">
                Moneda
              </label>
              <MonedaSelect
                id="det-moneda"
                value={moneda}
                onChange={setMoneda}
                className={inputClass}
                disabled={tieneImputaciones}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {esCargo ? (
              <div>
                <label className={labelClass} htmlFor="det-vencimiento">
                  Vencimiento
                </label>
                <input
                  id="det-vencimiento"
                  type="date"
                  // El calendario no ofrece días anteriores a la emisión.
                  min={fecha || undefined}
                  className={`${inputClass} ${vencimientoAnterior ? 'border-red-400' : ''}`}
                  value={vencimiento}
                  onChange={(e) => setVencimiento(e.target.value)}
                />
              </div>
            ) : (
              <>
                <div>
                  <label className={labelClass} htmlFor="det-fecha">
                    Fecha de emisión
                  </label>
                  <input
                    id="det-fecha"
                    type="date"
                    className={inputClass}
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="det-forma-pago">
                    Medio de {esCliente ? 'cobro' : 'pago'} / referencia
                  </label>
                  <input
                    id="det-forma-pago"
                    type="text"
                    className={inputClass}
                    value={formaPago}
                    onChange={(e) => setFormaPago(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>

          {esCargo && (
            <FacturaLineasEditor
              lineas={lineas}
              onChange={(next) => {
                setLineas(next);
                setLineasIncompletas([]);
                setError(null);
              }}
              ivaPctDefault={IVA_PCT_DEFAULT}
              incompleteIndices={lineasIncompletas}
              agregarAbajo
              totalesALaDerecha
              labelImporte="Importe"
              mostrarSubtotal
            />
          )}

          {esCompra && (
            <ViajesCompraField
              neto={netoLineas}
              moneda={moneda}
              value={viajes}
              onChange={(rows) => {
                setViajes(rows);
                setError(null);
              }}
              marcarError={marcarErrorViajes}
              repartoManualInicial={viajesGuardados.length > 0}
            />
          )}

        </form>
      ) : (
        <div className="space-y-5">
          {/* Franja compacta (mismo estilo que el resumen de "Imputar cobro"). El comprobante va
              en el título; el tipo solo si no es el obvio (ej. FACTURA A, LIQUIDACION). */}
          <dl className="grid grid-cols-2 border border-black/10 bg-vialto-mist/40 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none sm:divide-x sm:divide-black/10">
            {tipoNoObvio && <Dato label="Tipo">{m.concepto}</Dato>}
            <Dato label="Emisión">{fmtDateUtc(m.fecha)}</Dato>
            {esCargo ? (
              <Dato label="Vencimiento">{m.fechaVencimiento ? fmtDateUtc(m.fechaVencimiento) : '—'}</Dato>
            ) : (
              <Dato label={`Medio de ${esCliente ? 'cobro' : 'pago'}`}>{m.referencia?.trim() || '—'}</Dato>
            )}
            <Dato label="Moneda">{m.moneda}</Dato>
            <Dato label="Estado">{estadoMovimientoCcLabel(m)}</Dato>
            {tieneOrdenPago(m) && (
              <Dato label="Orden de pago">
                <button
                  type="button"
                  className="text-vialto-charcoal underline-offset-2 hover:underline"
                  onClick={() =>
                    void abrirAdjuntoEnPestana(
                      { apiPath: apiPathOrdenPago(m.id) },
                      () => getToken(),
                      'Orden de pago',
                    )
                  }
                >
                  Ver PDF
                </button>
              </Dato>
            )}
            {manual && m.comprobanteUrl?.trim() && (
              <Dato label="Comprobante">
                <button
                  type="button"
                  className="text-vialto-charcoal underline-offset-2 hover:underline"
                  onClick={() => abrirAdjunto({ url: m.comprobanteUrl! }, 'Comprobante')}
                >
                  Ver archivo
                </button>
              </Dato>
            )}
          </dl>

          {esCargo && lineasVista && (
            <div className="overflow-x-auto border border-black/10">
              <table className="w-full text-sm">
                <thead className="bg-vialto-mist/50 text-left text-[11px] uppercase tracking-wider text-vialto-steel">
                  <tr>
                    <th className="px-3 py-2 font-normal">Descripción</th>
                    <th className="px-3 py-2 text-right font-normal">Importe</th>
                    <th className="px-3 py-2 text-right font-normal">IVA %</th>
                    <th className="px-3 py-2 text-right font-normal">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 tabular-nums">
                  {lineasVista.map((l, i) => {
                    const iva = Math.round(((l.importe * (l.ivaPct ?? 0)) / 100) * 100) / 100;
                    return (
                      <tr key={i}>
                        <td className="px-3 py-2">{l.descripcion}</td>
                        <td className="px-3 py-2 text-right">{monto(l.importe, m.moneda)}</td>
                        <td className="px-3 py-2 text-right">
                          {(l.ivaPct ?? 0).toLocaleString('es-AR', { maximumFractionDigits: 2 })}%
                        </td>
                        <td className="px-3 py-2 text-right">{monto(l.importe + iva, m.moneda)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Totales a la derecha, igual que al cargarla. */}
          <div className="space-y-1 text-right text-xs text-vialto-steel">
            {totalesVista ? (
              <>
                <p>
                  Subtotal: <span className="font-medium tabular-nums text-vialto-charcoal">{monto(totalesVista.neto, m.moneda)}</span>
                </p>
                {ivaVista.map(({ pct, iva }) => (
                  <p key={pct}>
                    {labelIvaAlicuota(pct)}:{' '}
                    <span className="font-medium tabular-nums text-vialto-charcoal">{monto(iva, m.moneda)}</span>
                  </p>
                ))}
              </>
            ) : (
              m.importeNeto != null && (
                <>
                  <p>
                    Subtotal: <span className="font-medium tabular-nums text-vialto-charcoal">{monto(m.importeNeto, m.moneda)}</span>
                  </p>
                  <p>
                    {m.ivaPct != null ? labelIvaAlicuota(m.ivaPct) : 'IVA'}:{' '}
                    <span className="font-medium tabular-nums text-vialto-charcoal">{monto(m.ivaMonto ?? 0, m.moneda)}</span>
                  </p>
                </>
              )
            )}
            <p className="text-sm">
              Total:{' '}
              <span
                className={`font-semibold tabular-nums ${
                  esCargo ? 'text-vialto-charcoal' : claseMontoCobroPago(esCliente)
                }`}
              >
                {monto(m.importe, m.moneda)}
              </span>
            </p>
            {m.pendiente != null && m.tipo !== 'credito' && (
              <p>
                {esCargo ? (esCliente ? 'Falta cobrar' : 'Falta pagar') : 'Sin imputar'}:{' '}
                <span className={`font-medium tabular-nums ${m.pendiente > 0.005 ? 'text-vialto-fire' : 'text-vialto-charcoal'}`}>
                  {monto(m.pendiente, m.moneda)}
                </span>
              </p>
            )}
          </div>

          {viajesGuardados.length > 0 && (
            <section>
              <p className="mb-1 text-xs uppercase tracking-wider text-vialto-steel">
                Cargada como gasto de {viajesGuardados.length === 1 ? 'un viaje' : `${viajesGuardados.length} viajes`} (importe sin IVA)
              </p>
              <ul className="divide-y divide-black/10 border border-black/10 text-sm">
                {viajesGuardados.map((v) => (
                  <li key={v.viajeId} className="flex items-center gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium">{v.numero}</span>
                      <span className="ml-2 text-xs text-vialto-steel">
                        {[
                          v.fechaCarga ? fmtDateUtc(v.fechaCarga) : null,
                          v.cliente,
                          [v.origen, v.destino].filter(Boolean).join(' → '),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{monto(v.importe, m.moneda)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tieneImputaciones && (
            <section>
              <p className="mb-1 text-xs uppercase tracking-wider text-vialto-steel">
                {esCargo ? `${esCliente ? 'Cobros' : 'Pagos'} imputados` : 'Imputado a'}
              </p>
              <ul className="divide-y divide-black/10 border border-black/10">
                {imputaciones.map(({ otro, importe, imputacionId }, i) => {
                  const contenido = (
                    <>
                      <span className="min-w-0 flex-1 truncate">
                        <span className={otro?.numeroComprobante?.trim() ? 'font-medium' : 'italic text-vialto-steel'}>
                          {otro?.numeroComprobante?.trim() || 'Sin comprobante'}
                        </span>
                        {otro && (
                          <span className="ml-2 text-xs text-vialto-steel">
                            {otro.concepto} · {fmtDateUtc(otro.fecha)}
                          </span>
                        )}
                      </span>
                      {/* El monto imputado es plata de un cobro (verde) o de un pago (rojo). */}
                      <span className={`shrink-0 tabular-nums ${claseMontoCobroPago(esCliente)}`}>
                        {monto(importe, m.moneda)}
                      </span>
                      {otro && <ChevronRight className="h-4 w-4 shrink-0 text-vialto-steel" aria-hidden />}
                    </>
                  );
                  return (
                    <li key={otro?.id ?? i} className="flex items-center gap-2 pr-3">
                      {/* Tocar el comprobante asociado abre su detalle. */}
                      {otro ? (
                        <button
                          type="button"
                          onClick={() => onVerMovimiento(otro)}
                          className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left text-sm hover:bg-vialto-mist"
                          title={`Ver ${nombreMovimientoCc(otro)}`}
                        >
                          {contenido}
                        </button>
                      ) : (
                        <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-sm">{contenido}</div>
                      )}
                      {!soloLectura && (
                        <DeshacerImputacionButton
                          imputacionId={imputacionId}
                          descripcion={`${monto(importe, m.moneda)} ${esCargo ? 'del' : 'a'} ${
                            otro ? nombreMovimientoCc(otro) : 'comprobante'
                          } ${otro?.numeroComprobante?.trim() || 'sin comprobante'}`}
                          onDeshecha={() => {
                            onSaved();
                            onClose();
                          }}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {!manual && (
            <p className="text-xs text-vialto-steel">
              Generado desde {m.origen === 'liquidacion' ? 'Liquidaciones' : m.origen === 'factura' ? 'Facturas' : 'otro módulo'}: desde acá solo se editan el número y el vencimiento.
            </p>
          )}
        </div>
      )}
      {confirmarImporte && (
        <ConfirmDialog
          open
          title="¿Cambiar el importe? Se recalculan las imputaciones"
          message={confirmarImporte}
          confirmLabel="Guardar"
          cancelLabel="Seguir editando"
          busy={saving}
          onCancel={() => setConfirmarImporte(null)}
          onConfirm={() => void enviar()}
        />
      )}
      {confirmandoEliminar && (
        <EliminarMovimientoDialog
          movimiento={m}
          cantidadImputaciones={imputaciones.length}
          onCancel={() => setConfirmandoEliminar(false)}
          onEliminado={() => {
            setConfirmandoEliminar(false);
            onSaved();
            onClose();
          }}
        />
      )}
      {visorAdjunto}
    </ViewModalShell>
  );
}
