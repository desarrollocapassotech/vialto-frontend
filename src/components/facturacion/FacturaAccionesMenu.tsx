import { useMemo, useState } from 'react';
import {
  Ban,
  Banknote,
  Download,
  Eye,
  FileMinus,
  FileText,
  Paperclip,
  Receipt,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { AccionesFila } from '@/components/ui/AccionesFila';
import type { AccionOpcion } from '@/components/ui/AccionesOpcionesSheet';
import type { Factura } from '@/types/api';
import { usePuedeOperar } from '@/hooks/usePermisosRol';

interface Props {
  factura: Factura;
  deleting: boolean;
  hasArca?: boolean;
  /** Empresa sin módulo ARCA: reemplaza "Eliminar" por "Anular" (con NC interna). */
  allowAnularSinArca?: boolean;
  onVer: () => void;
  onEliminar: () => void;
  onVerComprobante?: () => void;
  /** Solo sin ARCA: se ofrece si la factura todavía no tiene comprobante adjunto. */
  onAdjuntarComprobante?: () => void;
  onEmitirArca?: () => void;
  onAnular?: () => void;
  onVerNotaCredito?: () => void;
  /** Solo emitidas en ARCA: baja el PDF con su nombre ("Factura B 00001-00000009.pdf"). */
  onDescargarComprobante?: () => void;
  onDescargarNotaCredito?: () => void;
  /** Solo facturas a cliente, no anuladas y no ya cobradas. */
  onMarcarCobrada?: () => void;
  /** Si se pasa junto con `onOpenChange`, el abierto/cerrado pasa a ser controlado por el padre (ej. click en la fila de la tabla). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function FacturaAccionesMenu({
  factura,
  deleting,
  hasArca = false,
  allowAnularSinArca = false,
  onVer,
  onEliminar,
  onVerComprobante,
  onAdjuntarComprobante: onAdjuntarComprobanteProp,
  onEmitirArca: onEmitirArcaProp,
  onAnular: onAnularProp,
  onVerNotaCredito,
  onDescargarComprobante,
  onDescargarNotaCredito,
  onMarcarCobrada: onMarcarCobradaProp,
  open: openProp,
  onOpenChange,
}: Props) {
  // Solo quien opera Facturas ve emitir, anular, cobrar, adjuntar y eliminar
  // (matriz `lib/permisosRol.ts`); un Miembro solo consulta.
  const puedeOperar = usePuedeOperar('facturas');
  const onAdjuntarComprobante = puedeOperar ? onAdjuntarComprobanteProp : undefined;
  const onEmitirArca = puedeOperar ? onEmitirArcaProp : undefined;
  const onAnular = puedeOperar ? onAnularProp : undefined;
  const onMarcarCobrada = puedeOperar ? onMarcarCobradaProp : undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const controlado = openProp !== undefined;
  const open = controlado ? openProp : internalOpen;
  const setOpen = controlado ? (onOpenChange ?? (() => {})) : setInternalOpen;

  const options = useMemo<AccionOpcion[]>(() => {
    const opts: AccionOpcion[] = [
      { id: 'ver', label: 'Ver factura', icon: Eye, onClick: onVer },
    ];
    const tieneCaeOriginal = Boolean(factura.cae);
    const anulada =
      factura.arcaEstado === 'anulado' || Boolean(factura.anulacionCae);
    const autorizada =
      factura.arcaEstado === 'autorizado' ||
      (tieneCaeOriginal && !anulada);
    const puedeEmitirArca =
      hasArca &&
      factura.tipo === 'cliente' &&
      factura.moneda !== 'USD' &&
      !autorizada &&
      !anulada &&
      !tieneCaeOriginal;
    if (puedeEmitirArca && onEmitirArca) {
      const conError = factura.arcaEstado === 'error';
      opts.push({
        id: conError ? 'reintentar' : 'emitir-arca',
        label: conError ? 'Reintentar emisión' : 'Emitir a ARCA',
        icon: conError ? RotateCw : Receipt,
        onClick: onEmitirArca,
      });
    }
    const puedeAnular =
      !anulada &&
      ((hasArca &&
        factura.tipo === 'cliente' &&
        tieneCaeOriginal &&
        (factura.arcaEstado === 'autorizado' ||
          factura.arcaEstado === 'pendiente_cae' ||
          factura.arcaEstado === 'error')) ||
        (allowAnularSinArca && factura.tipo === 'cliente'));
    if (puedeAnular && onAnular) {
      opts.push({
        id: 'anular',
        label: 'Anular',
        icon: Ban,
        onClick: onAnular,
        danger: true,
      });
    }
    if (
      onMarcarCobrada &&
      factura.tipo === 'cliente' &&
      !anulada &&
      // Con error de AFIP no se cobra: primero hay que reintentar la emisión.
      factura.arcaEstado !== 'error' &&
      !factura.cobrado
    ) {
      opts.push({
        id: 'marcar-cobrada',
        label: 'Marcar como cobrada',
        icon: Banknote,
        onClick: onMarcarCobrada,
      });
    }
    if (onVerComprobante && factura.comprobanteUrl?.trim()) {
      opts.push({
        id: 'comprobante',
        label: 'Ver comprobante',
        icon: FileText,
        onClick: onVerComprobante,
      });
    }
    if (onDescargarComprobante && tieneCaeOriginal) {
      opts.push({
        id: 'descargar-comprobante',
        label: 'Descargar comprobante',
        icon: Download,
        onClick: onDescargarComprobante,
      });
    }
    if (onAdjuntarComprobante && !factura.comprobanteUrl?.trim()) {
      opts.push({
        id: 'adjuntar-comprobante',
        label: 'Adjuntar comprobante',
        icon: Paperclip,
        onClick: onAdjuntarComprobante,
      });
    }
    const tieneNotaCredito =
      Boolean(factura.notaCreditoUrl?.trim()) ||
      Boolean(factura.anulacionCae) ||
      (allowAnularSinArca && factura.anulacionCbteNro != null);
    if (anulada && onVerNotaCredito && tieneNotaCredito) {
      opts.push({
        id: 'nota-credito',
        label: 'Ver Nota de Crédito',
        icon: FileMinus,
        onClick: onVerNotaCredito,
      });
    }
    if (
      anulada &&
      onDescargarNotaCredito &&
      (factura.anulacionCae || (allowAnularSinArca && factura.anulacionCbteNro != null))
    ) {
      opts.push({
        id: 'descargar-nota-credito',
        label: 'Descargar Nota de Crédito',
        icon: Download,
        onClick: onDescargarNotaCredito,
      });
    }
    const puedeEliminar = puedeOperar && !allowAnularSinArca && !autorizada && !anulada;
    if (puedeEliminar) {
      opts.push({
        id: 'eliminar',
        label: deleting ? 'Eliminando…' : 'Eliminar',
        icon: Trash2,
        onClick: onEliminar,
        danger: true,
        disabled: deleting,
      });
    }
    return opts;
  }, [
    factura,
    hasArca,
    allowAnularSinArca,
    onVer,
    onEmitirArca,
    onAnular,
    onMarcarCobrada,
    onVerComprobante,
    onAdjuntarComprobante,
    onVerNotaCredito,
    onDescargarComprobante,
    onDescargarNotaCredito,
    onEliminar,
    deleting,
    puedeOperar,
  ]);

  return (
    <AccionesFila
      options={options}
      destacadas={FACTURA_ACCIONES_DESTACADAS}
      maxIconos={3}
      subtitle={factura.numero}
      open={open}
      onOpenChange={setOpen}
    />
  );
}

/** Orden de prioridad de las acciones que se muestran como ícono en la grilla. */
/** "Ver" no se lista: `AccionesFila` lo agrega como ícono solo si sobra lugar (igual que Viajes). */
const FACTURA_ACCIONES_DESTACADAS = [
  'reintentar',
  'emitir-arca',
  'marcar-cobrada',
  'anular',
  'comprobante',
  'adjuntar-comprobante',
  'nota-credito',
];
