import { hoyArgentinaIso } from "@/lib/facturaFechaEmision";
import { useAuth } from '@clerk/clerk-react';
import { useRef, useState, type FormEvent } from 'react';
import { FileSpreadsheet, Info } from 'lucide-react';
import { ImportarAfipModal } from './ImportarAfipModal';
import { TooltipsDelegados } from '@/components/ui/TooltipsDelegados';
import {
  ViewModalShell,
  viewModalBtnGhost,
  viewModalBtnPrimary,
} from '@/components/ui/ViewModalShell';
import { MonedaSelect } from '@/components/forms/MonedaSelect';
import { formatCurrencyArFromNumber, maskCurrencyArInput, parseCurrencyAr } from '@/lib/currencyMask';
import { friendlyError } from '@/lib/friendlyError';
import {
  apiPathOrdenPago,
  createMovimiento,
  type MovimientoCc,
  type TipoContraparte,
  type TipoMovimientoCc,
} from '@/lib/cuentaCorriente';
import { fmtDateUtc } from '@/lib/fmtDateUtc';
import type { ViajeMonedaCodigo } from '@/lib/currencyMask';
import {
  FacturaLineasEditor,
  toFacturaLineasPayload,
  validateFacturaLineasDraft,
  type FacturaLineaDraft,
} from '@/components/facturacion/FacturaLineasEditor';
import { ErrorPieModal } from "@/components/shared/ErrorPieModal";
import { NumeroComprobanteField } from '@/components/shared/NumeroComprobanteField';
import { ComprobanteAdjuntoField } from '@/components/shared/ComprobanteAdjuntoField';
import { uploadComprobante } from '@/lib/comprobanteUpload';
import { abrirAdjuntoEnPestana } from '@/lib/abrirAdjunto';
import { useAutocompletarNumeroComprobante } from '@/hooks/useAutocompletarNumeroComprobante';
import { URL_NUMERO_INTERNO } from '@/lib/numeroInterno';
import { useConfirmarDescarte } from '@/hooks/useConfirmarDescarte';
import { roundMoney2 } from '@/lib/facturaTotales';
import {
  ViajesCompraField,
  errorRepartoViajes,
  viajesCompraToApi,
  type ViajeCompraDraft,
} from './ViajesCompraField';

const inputClass = 'h-9 w-full border border-black/15 bg-white px-2 text-sm';
const labelClass = 'block text-xs uppercase tracking-wider text-vialto-steel mb-1';

/** IVA con el que arranca cada línea de una venta/compra, igual que en Facturas. */
const IVA_PCT_DEFAULT = 21;

type Props = {
  tipoContraparte: TipoContraparte;
  contraparteId: string;
  contraparteNombre: string;
  tipoInicial?: TipoMovimientoCc;
  /**
   * Si se puede cargar una venta/compra a mano. `false` cuando la empresa tiene el módulo
   * que la genera (Facturación / Liquidaciones): el modal queda solo para cobros/pagos.
   */
  permiteCargo?: boolean;
  /** Aviso sutil arriba de los viajes de una compra (ej. el flete va por liquidación). */
  avisoCompra?: string | null;
  /** Facturas/liquidaciones con saldo pendiente de la cuenta: opciones para imputar el cobro/pago. */
  cargosPendientes?: MovimientoCc[];
  onClose: () => void;
  onCreated: () => void;
};

/** Texto del tooltip "Ver detalle" de una factura/liquidación de la lista (una línea por dato). */
function detalleCargo(c: MovimientoCc): string {
  const pendiente = c.pendiente ?? c.importe;
  const monto = (n: number) => `$ ${formatCurrencyArFromNumber(n)} ${c.moneda}`;
  return [
    `${c.concepto}${c.numeroComprobante ? ` ${c.numeroComprobante}` : ''}`,
    `Fecha: ${fmtDateUtc(c.fecha)}`,
    `Vencimiento: ${c.fechaVencimiento ? fmtDateUtc(c.fechaVencimiento) : 'sin vencimiento'}`,
    `Total: ${monto(c.importe)}`,
    `Cobrado: ${monto(c.importe - pendiente)}`,
    `Saldo: ${monto(pendiente)}`,
  ].join('\n');
}

/** Ordena del más viejo al más nuevo: mismo orden en que el backend reparte el importe. */
function porAntiguedad(a: MovimientoCc, b: MovimientoCc): number {
  const porFecha = new Date(a.fecha).getTime() - new Date(b.fecha).getTime();
  return porFecha !== 0 ? porFecha : new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
}

export function MovimientoCcFormModal({
  tipoContraparte,
  contraparteId,
  contraparteNombre,
  tipoInicial = 'cargo',
  permiteCargo = true,
  avisoCompra = null,
  cargosPendientes = [],
  onClose,
  onCreated,
}: Props) {
  const { getToken } = useAuth();
  // Fijo según el botón que abrió el modal (Nueva venta/compra o Registrar cobro/pago).
  const tipo: TipoMovimientoCc = permiteCargo ? tipoInicial : 'pago';
  const [importeStr, setImporteStr] = useState('');
  // Venta/compra: líneas como en una factura, cada una con su importe neto e IVA.
  const [lineas, setLineas] = useState<FacturaLineaDraft[]>([
    { descripcion: '', importe: 0, importeStr: '', ivaPct: IVA_PCT_DEFAULT },
  ]);
  const [lineasIncompletas, setLineasIncompletas] = useState<number[]>([]);
  const [moneda, setMoneda] = useState<ViajeMonedaCodigo>('ARS');
  const [fecha, setFecha] = useState(() => hoyArgentinaIso());
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [numeroComprobante, setNumeroComprobante] = useState('');
  // "Comprobante interno": el backend asigna el próximo número interno al guardar.
  const [numeroAutomatico, setNumeroAutomatico] = useState(false);
  const [formaPago, setFormaPago] = useState('');
  const [saving, setSaving] = useState(false);
  // Archivo del comprobante (factura, recibo, orden de pago). Al adjuntar una factura de
  // ARCA se completa el número leyéndolo del archivo (estado vigente en un ref: es async).
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);
  const autocompletarNumero = useAutocompletarNumeroComprobante();
  const estadoAdjuntoRef = useRef({ comprobanteFile, numeroComprobante, numeroAutomatico });
  estadoAdjuntoRef.current = { comprobanteFile, numeroComprobante, numeroAutomatico };
  function cambiarArchivo(file: File | null) {
    setComprobanteFile(file);
    if (!file) return;
    void autocompletarNumero(file, {
      vigente: () =>
        estadoAdjuntoRef.current.comprobanteFile === file &&
        !estadoAdjuntoRef.current.numeroAutomatico,
      numeroActual: () => estadoAdjuntoRef.current.numeroComprobante,
      aplicar: (_leido, numero) => setNumeroComprobante(numero),
    });
  }
  // Va a la izquierda del número de comprobante, en la misma fila (como en Nueva factura).
  const campoArchivo = (
    <div className="min-w-0 sm:max-w-[14rem]">
      <ComprobanteAdjuntoField
        file={comprobanteFile}
        onFileChange={cambiarArchivo}
        disabled={saving}
        labelClassName={labelClass}
      />
    </div>
  );
  const [importandoAfip, setImportandoAfip] = useState(false);
  const descarte = useConfirmarDescarte(onClose);
  const [error, setError] = useState<string | null>(null);

  const esCargo = tipo === 'cargo';
  const esCliente = tipoContraparte === 'cliente';
  /** Cobro: recibo que se le da al cliente; pago: orden de pago al proveedor. */
  const nombreNumeroCobroPago = 'Número de recibo';
  /** Pago a proveedor: el sistema numera la orden de pago y genera su PDF. */
  const esPagoProveedor = !esCargo && !esCliente;
  // Compra: viajes a los que se carga como gasto (opcional), con el reparto del neto.
  const esCompra = esCargo && !esCliente;
  const [viajes, setViajes] = useState<ViajeCompraDraft[]>([]);
  const [marcarErrorViajes, setMarcarErrorViajes] = useState(false);
  const netoLineas = roundMoney2(lineas.reduce((s, l) => s + (Number(l.importe) || 0), 0));
  /** Vencimiento anterior a la emisión (YYYY-MM-DD, se comparan como texto). */
  const vencimientoAnterior = !!fechaVencimiento && !!fecha && fechaVencimiento < fecha;

  // Cobro/pago: a qué facturas/liquidaciones imputarlo. Vacío = "No imputar" (queda a cuenta).
  const [imputarA, setImputarA] = useState<string[]>([]);
  const listaRef = useRef<HTMLDivElement>(null);
  // Solo los de la moneda del cobro/pago: no se imputa entre monedas.
  const opcionesImputar = cargosPendientes.filter((c) => c.moneda === moneda).sort(porAntiguedad);
  const elegidos = opcionesImputar.filter((c) => imputarA.includes(c.id));
  const totalElegido = elegidos.reduce((s, c) => s + (c.pendiente ?? c.importe), 0);
  // Filtro de la lista por lo que se ve (concepto, comprobante, fecha, importes). Lo elegido
  // se conserva aunque quede oculto por el filtro.
  const [filtroCargos, setFiltroCargos] = useState('');
  const opcionesFiltradas = (() => {
    const q = filtroCargos.trim().toLowerCase();
    if (!q) return opcionesImputar;
    return opcionesImputar.filter((c) =>
      [
        c.concepto,
        c.numeroComprobante ?? '',
        fmtDateUtc(c.fecha),
        formatCurrencyArFromNumber(c.pendiente ?? c.importe),
        formatCurrencyArFromNumber(c.importe),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  })();

  /** Recalcula el importe a cobrar con la suma de lo elegido (después se puede editar). */
  function cambiarImputacion(ids: string[]) {
    setImputarA(ids);
    const nuevos = opcionesImputar.filter((c) => ids.includes(c.id));
    if (nuevos.length === 0) return;
    const suma = nuevos.reduce((s, c) => s + (c.pendiente ?? c.importe), 0);
    setImporteStr(formatCurrencyArFromNumber(suma));
  }

  function toggleCargo(id: string) {
    cambiarImputacion(imputarA.includes(id) ? imputarA.filter((x) => x !== id) : [...imputarA, id]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // Venta/compra: el total (neto + IVA de cada línea) lo calcula el backend igual que el pie del editor.
    const importe = esCargo ? undefined : parseCurrencyAr(importeStr);
    // Venta/compra: se identifica por su factura; cobro, por su recibo. El pago a proveedor
    // lleva la orden de pago que numera el sistema.
    if (!esPagoProveedor && !numeroAutomatico && !numeroComprobante.trim()) {
      setError(
        esCargo
          ? 'Ingresá el número de comprobante.'
          : 'Ingresá el número de recibo.',
      );
      return;
    }
    // Fechas YYYY-MM-DD: se comparan como texto. El backend valida lo mismo.
    if (esCargo && vencimientoAnterior) {
      setError('El vencimiento no puede ser anterior a la fecha de emisión.');
      return;
    }
    if (esCargo) {
      const v = validateFacturaLineasDraft(lineas);
      if (!v.ok) {
        setLineasIncompletas(v.indices);
        setError(v.message);
        return;
      }
      setLineasIncompletas([]);
      if (lineas.some((l) => (l.ivaPct ?? IVA_PCT_DEFAULT) < 0 || (l.ivaPct ?? IVA_PCT_DEFAULT) > 100)) {
        setError('El IVA tiene que ser un porcentaje entre 0 y 100.');
        return;
      }
    } else if (!importe || importe <= 0) {
      setError('Ingresá un importe mayor a 0.');
      return;
    }
    if (esCompra) {
      const errViajes = errorRepartoViajes(viajes, netoLineas);
      if (errViajes) {
        setMarcarErrorViajes(true);
        setError(errViajes);
        return;
      }
    }
    setSaving(true);
    setError(null);
    // Pago a proveedor: la orden de pago se abre en una pestaña nueva al guardar. La pestaña
    // se abre ya, en el click (después de esperar al backend el navegador la bloquea).
    const ventanaOrdenPago = esPagoProveedor ? window.open('', '_blank') : null;
    try {
      const comprobanteUrl = comprobanteFile
        ? await uploadComprobante(() => getToken(), comprobanteFile, 'cuenta-corriente')
        : undefined;
      const creado = await createMovimiento(() => getToken(), {
        comprobanteUrl,
        ...(tipoContraparte === 'cliente'
          ? { clienteId: contraparteId }
          : { proveedorId: contraparteId }),
        tipo,
        // Sin `concepto`: el backend lo pone solo (VENTA/COMPRA/COBRO/PAGO).
        imputarACargoIds: !esCargo && imputarA.length > 0 ? imputarA : undefined,
        importe,
        lineas: esCargo
          ? toFacturaLineasPayload(lineas).map((l) => ({
              descripcion: l.descripcion,
              importe: l.importe,
              ivaPct: l.ivaPct ?? IVA_PCT_DEFAULT,
            }))
          : undefined,
        moneda,
        fecha,
        fechaVencimiento: fechaVencimiento || undefined,
        // Pago a proveedor sin número: el backend asigna el de la orden de pago.
        numeroComprobante:
          numeroAutomatico || esPagoProveedor ? undefined : numeroComprobante.trim() || undefined,
        numeroAutomatico: (!esPagoProveedor && numeroAutomatico) || undefined,
        formaPago: formaPago.trim() || undefined,
        viajes: esCompra && viajes.length > 0 ? viajesCompraToApi(viajes) : undefined,
      });
      if (esPagoProveedor) {
        void abrirAdjuntoEnPestana(
          { apiPath: apiPathOrdenPago(creado.id) },
          () => getToken(),
          'Orden de pago',
          ventanaOrdenPago,
        );
      }
      onCreated();
      onClose();
    } catch (err) {
      ventanaOrdenPago?.close();
      setError(friendlyError(err, 'cuentaCorriente'));
    } finally {
      setSaving(false);
    }
  }

  // Va junto al medio de cobro (cobro/pago) o junto al vencimiento (venta/compra).
  const campoFecha = (
    <div>
      <label className={labelClass} htmlFor="cc-fecha">
        {esCargo ? 'Emisión' : 'Fecha de emisión'}
      </label>
      <input
        id="cc-fecha"
        type="date"
        className={inputClass}
        value={fecha}
        onChange={(e) => setFecha(e.target.value)}
        required
      />
    </div>
  );

  return (
    <ViewModalShell
      ayuda={esCargo ? 'cuenta-corriente-cargo' : 'cuenta-corriente-cobro'}
      title={`${
        esCargo
          ? esCliente
            ? 'Nueva venta'
            : 'Nueva compra'
          : esCliente
            ? 'Registrar cobro'
            : 'Registrar pago'
      } · ${contraparteNombre}`}
      onClose={descarte.solicitarCierre}
      descarte={descarte}
      // Más ancho y alto: líneas de la venta/compra o lista de facturas a imputar del cobro/pago.
      maxWidthClass={esCargo ? 'sm:max-w-5xl' : 'sm:max-w-3xl'}
      scrollBody
      footer={
        <>
          <ErrorPieModal error={error} />
          <button type="button" className={viewModalBtnGhost} onClick={descarte.solicitarCierre}>
            Cancelar
          </button>
          <button
            type="submit"
            form="movimiento-cc-form"
            className={viewModalBtnPrimary}
            disabled={saving}
          >
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="movimiento-cc-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Venta/compra: número de comprobante y moneda primero, debajo emisión y vencimiento. */}
        {esCargo ? (
          <>
            {/* Carga masiva: Excel de "Mis Comprobantes" de AFIP (emitidos / recibidos). */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setImportandoAfip(true)}
                className="inline-flex items-center gap-1.5 border border-black/15 px-3 py-1.5 text-xs uppercase tracking-wider text-vialto-steel hover:bg-vialto-mist hover:text-vialto-charcoal"
              >
                <FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Importar desde AFIP
              </button>
            </div>
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[auto_minmax(0,1fr)_7rem]">
              {campoArchivo}
              <NumeroComprobanteField
                id="cc-comprobante"
                label={
                  <>
                    Número de comprobante <span className="text-red-500">*</span>
                  </>
                }
                labelClassName={labelClass}
                inputClassName={inputClass}
                value={numeroComprobante}
                onChange={setNumeroComprobante}
                placeholder="Ej. 0001-00001234"
                automatico={numeroAutomatico}
                onAutomaticoChange={setNumeroAutomatico}
                urlNumeroInterno={URL_NUMERO_INTERNO.cuentaCorriente}
                getToken={() => getToken()}
              />
              <div>
                <label className={labelClass} htmlFor="cc-moneda">
                  Moneda
                </label>
                <MonedaSelect id="cc-moneda" value={moneda} onChange={setMoneda} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {campoFecha}
              <div>
                <label className={labelClass} htmlFor="cc-vencimiento">
                  Vencimiento
                </label>
                <input
                  id="cc-vencimiento"
                  type="date"
                  // El calendario no ofrece días anteriores a la emisión.
                  min={fecha || undefined}
                  className={`${inputClass} ${vencimientoAnterior ? 'border-red-400' : ''}`}
                  value={fechaVencimiento}
                  onChange={(e) => setFechaVencimiento(e.target.value)}
                />
              </div>
            </div>
          </>
        ) : (
          <>
          {/* Cobro/pago: número de recibo, importe y moneda arriba; debajo emisión y medio de
              cobro. Sin archivo, y "recibo" en vez de "comprobante": se confundía con la
              factura que cancela. */}
          {/* Pago a proveedor: sin campo de número, la orden de pago la numera siempre el
              sistema al guardar (y se abre su PDF). */}
          <div
            className={`grid grid-cols-1 items-start gap-3 ${
              esPagoProveedor
                ? 'sm:grid-cols-[minmax(0,1fr)_7rem]'
                : 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]'
            }`}
          >
            {!esPagoProveedor && (
              <NumeroComprobanteField
                id="cc-recibo"
                label={
                  <>
                    {nombreNumeroCobroPago} <span className="text-red-500">*</span>
                  </>
                }
                labelClassName={labelClass}
                inputClassName={inputClass}
                value={numeroComprobante}
                onChange={setNumeroComprobante}
                placeholder="Ej. 0001-00000123"
                automatico={numeroAutomatico}
                onAutomaticoChange={setNumeroAutomatico}
                urlNumeroInterno={URL_NUMERO_INTERNO.cuentaCorriente}
                getToken={() => getToken()}
              />
            )}
            <div>
              <label className={labelClass} htmlFor="cc-importe">
                Importe
              </label>
              <input
                id="cc-importe"
                type="text"
                inputMode="decimal"
                className={inputClass}
                value={importeStr}
                onChange={(e) => setImporteStr(maskCurrencyArInput(e.target.value))}
                placeholder="0,00"
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="cc-moneda">
                Moneda
              </label>
              {/* La moneda filtra los comprobantes a imputar: al cambiarla se desmarcan los elegidos. */}
              <MonedaSelect
                id="cc-moneda"
                value={moneda}
                onChange={(m) => {
                  setMoneda(m);
                  setImputarA([]);
                }}
                className={inputClass}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {campoFecha}
            <div>
              <label className={labelClass} htmlFor="cc-forma-pago">
                Medio de {esCliente ? 'cobro' : 'pago'} / referencia
              </label>
              <input
                id="cc-forma-pago"
                type="text"
                className={inputClass}
                value={formaPago}
                onChange={(e) => setFormaPago(e.target.value)}
                placeholder="Ej. Transferencia, cheque N° 123"
              />
            </div>
          </div>
          <fieldset>
            <legend className={labelClass}>Comprobantes sin imputar</legend>
            {opcionesImputar.length > 0 && (
              <input
                type="search"
                data-descarte-ignorar
                className={`${inputClass} mb-2`}
                value={filtroCargos}
                onChange={(e) => setFiltroCargos(e.target.value)}
                placeholder="Buscar por comprobante, fecha o importe…"
                aria-label={esCliente ? 'Filtrar facturas' : 'Filtrar liquidaciones'}
              />
            )}
            <TooltipsDelegados contenedorRef={listaRef} />
            <div
              ref={listaRef}
              className="max-h-[45vh] overflow-y-auto border border-black/15 bg-white text-sm"
            >
              <label className="flex cursor-pointer items-center gap-2 border-b border-black/10 px-2 py-1.5 hover:bg-vialto-mist">
                <input
                  type="checkbox"
                  checked={imputarA.length === 0}
                  onChange={() => cambiarImputacion([])}
                />
                <span className="font-medium uppercase tracking-wide">No imputar</span>
                <span className="text-xs text-vialto-steel">(queda a cuenta)</span>
              </label>
              {opcionesImputar.length === 0 ? (
                <p className="px-2 py-1.5 text-xs text-vialto-steel">
                  No hay comprobantes en {moneda} con saldo pendiente.
                </p>
              ) : opcionesFiltradas.length === 0 ? (
                <p className="px-2 py-1.5 text-xs text-vialto-steel">Sin coincidencias.</p>
              ) : (
                opcionesFiltradas.map((c) => {
                  const checked = imputarA.includes(c.id);
                  const pendiente = c.pendiente ?? c.importe;
                  return (
                    <label
                      key={c.id}
                      className="flex cursor-pointer items-center gap-2 px-2 py-1.5 hover:bg-vialto-mist"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCargo(c.id)}
                      />
                      {/* Primero el número de comprobante; concepto y fecha como dato secundario. */}
                      <span className="min-w-0 flex-1 truncate">
                        <span
                          className={
                            c.numeroComprobante?.trim() ? 'font-medium' : 'italic text-vialto-steel'
                          }
                        >
                          {c.numeroComprobante?.trim() || 'Sin comprobante'}
                        </span>
                        <span className="ml-2 text-xs text-vialto-steel">
                          {c.concepto} · {fmtDateUtc(c.fecha)}
                        </span>
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        $ {formatCurrencyArFromNumber(pendiente)} {c.moneda}
                        {pendiente < c.importe - 0.005 && (
                          <span className="block text-[11px] text-vialto-steel">
                            de $ {formatCurrencyArFromNumber(c.importe)}
                          </span>
                        )}
                      </span>
                      {/* Detalle en tooltip; no marca/desmarca la factura. */}
                      <button
                        type="button"
                        aria-label="Ver detalle"
                        title={detalleCargo(c)}
                        onClick={(e) => e.preventDefault()}
                        className="shrink-0 rounded p-0.5 text-vialto-steel/50 transition-colors hover:text-vialto-charcoal"
                      >
                        <Info className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
                      </button>
                    </label>
                  );
                })
              )}
            </div>
            {elegidos.length > 0 && (
              <p className="mt-1 text-xs text-vialto-steel tabular-nums">
                Total elegido: $ {formatCurrencyArFromNumber(totalElegido)} {elegidos[0].moneda}.
                {(parseCurrencyAr(importeStr) ?? 0) < totalElegido - 0.005
                  ? ' Se imputa de la más vieja a la más nueva; la última puede quedar parcial.'
                  : (parseCurrencyAr(importeStr) ?? 0) > totalElegido + 0.005
                    ? ' Lo que sobra queda a cuenta.'
                    : ''}
              </p>
            )}
          </fieldset>
          </>
        )}

        {/* Venta/compra: el importe sale de las líneas (total = neto + IVA de cada una). */}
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

        {esCompra && avisoCompra && <p className="text-xs text-amber-800/90">{avisoCompra}</p>}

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
          />
        )}

      </form>
      {importandoAfip && (
        <ImportarAfipModal
          lado={tipoContraparte}
          onClose={() => setImportandoAfip(false)}
          // Importó: recargar la cuenta y cerrar también "Nueva venta/compra".
          onImportado={() => {
            onCreated();
            onClose();
          }}
        />
      )}
    </ViewModalShell>
  );
}
