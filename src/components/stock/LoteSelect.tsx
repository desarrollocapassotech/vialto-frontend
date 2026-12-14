import { useAuth } from '@clerk/clerk-react';
import { useEffect, useRef, useState } from 'react';
import { apiJson } from '@/lib/api';
import { fmtDateUtc } from '@/lib/fmtDateUtc';
import {
  buildLotesUrl,
  compareLotesFefo,
  STOCK_SIN_LOTE_VALUE,
  type LotesDisponiblesResponse,
} from '@/lib/stockLote';

export type LoteSelectStock = {
  bultos: number;
  sueltas: number;
  fechaVencimiento: string | null;
};

/** Formato: «LOTE-123 - 15/08/2026 - 4 Bultos | 12 Sueltos». */
function etiquetaLoteOption(
  lote: string,
  fechaVencimiento: string | null,
  cantidad1: number,
  cantidad2: number,
): string {
  // Solo el día (fmtDateUtc): con hora mostraba otro día que el campo Vencimiento.
  const vto = fechaVencimiento ? fmtDateUtc(fechaVencimiento) : null;
  const vtoLabel = vto && vto !== '—' ? vto : '—';
  return `${lote} · vence ${vtoLabel} · ${cantidad1} bultos, ${cantidad2} sueltas`;
}

export function LoteSelect({
  productoId,
  clienteId,
  depositoId,
  presentacionId,
  value,
  onLoteChange,
  lotesBase,
  tenantId,
  className,
  disabled,
  required = false,
  requiereLote,
  placeholder,
  error,
  refreshKey,
  excludedLotes = [],
  autoElegirUnico = false,
}: {
  productoId: string;
  clienteId: string;
  depositoId: string;
  presentacionId: string;
  value: string;
  /** Lote elegido y saldo disponible en ese lote (null si no hay selección válida). */
  onLoteChange: (lote: string, stock: LoteSelectStock | null) => void;
  lotesBase: string;
  tenantId?: string;
  className?: string;
  disabled?: boolean;
  /** Si true, la opción vacía no es válida. «Sin lote» sigue disponible si hay stock sin lote. */
  required?: boolean;
  /** En egresos estrictos no se ofrece «sin lote». */
  requiereLote?: boolean;
  placeholder?: string;
  error?: boolean;
  /** Incrementar tras una división u otro movimiento que altere saldos por lote. */
  refreshKey?: number;
  /** Lotes ya elegidos en otras líneas del mismo producto (no se listan salvo el valor actual). */
  excludedLotes?: string[];
  /** Si queda una sola opción con stock y no hay nada elegido, la elige sola. */
  autoElegirUnico?: boolean;
}) {
  const { getToken } = useAuth();
  const [data, setData] = useState<LotesDisponiblesResponse>({ lotes: [], sinLote: null });
  const [isLoading, setIsLoading] = useState(false);
  const requestIdRef = useRef(0);

  const ready = Boolean(productoId && clienteId && depositoId && presentacionId);
  const isRequired = required || requiereLote;

  useEffect(() => {
    if (!ready) {
      setData({ lotes: [], sinLote: null });
      setIsLoading(false);
      return;
    }
    const currentRequestId = ++requestIdRef.current;
    setIsLoading(true);
    const url = buildLotesUrl(lotesBase, productoId, clienteId, depositoId, presentacionId, tenantId);
    void apiJson<LotesDisponiblesResponse>(url, () => getToken())
      .then((response) => {
        // Descarta la respuesta si ya se disparó una petición más nueva.
        if (currentRequestId !== requestIdRef.current) return;
        setData(response);
      })
      .catch(() => {
        if (currentRequestId !== requestIdRef.current) return;
        setData({ lotes: [], sinLote: null });
      })
      .finally(() => {
        if (currentRequestId !== requestIdRef.current) return;
        setIsLoading(false);
      });
  }, [
    productoId,
    clienteId,
    depositoId,
    presentacionId,
    lotesBase,
    tenantId,
    getToken,
    ready,
    refreshKey,
  ]);

  function stockForValue(selected: string): LoteSelectStock | null {
    if (!selected) return null;
    if (selected === STOCK_SIN_LOTE_VALUE) {
      if (!data.sinLote) return null;
      return {
        bultos: data.sinLote.cantidad1,
        sueltas: data.sinLote.cantidad2,
        fechaVencimiento: null,
      };
    }
    const item = data.lotes.find((l) => l.lote === selected);
    if (!item) return null;
    return {
      bultos: item.cantidad1,
      sueltas: item.cantidad2,
      fechaVencimiento: item.fechaVencimiento,
    };
  }

  function handleChange(selectedLote: string) {
    onLoteChange(selectedLote, stockForValue(selectedLote));
  }

  const excludedSet = new Set(excludedLotes.filter((l) => l && l !== value));
  const opcionesDisponibles = [
    ...(data.sinLote && !requiereLote && !excludedSet.has(STOCK_SIN_LOTE_VALUE)
      ? [STOCK_SIN_LOTE_VALUE]
      : []),
    ...data.lotes.map((l) => l.lote).filter((l) => !excludedSet.has(l)),
  ];
  const unicaOpcion = opcionesDisponibles.length === 1 ? opcionesDisponibles[0] : '';
  useEffect(() => {
    if (autoElegirUnico && ready && !isLoading && !value && unicaOpcion) handleChange(unicaOpcion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoElegirUnico, ready, isLoading, value, unicaOpcion]);

  const sinLoteLabel = data.sinLote
    ? `Sin lote (${data.sinLote.cantidad1} bulto${data.sinLote.cantidad1 !== 1 ? 's' : ''}${
        data.sinLote.cantidad2 > 0 ? `, ${data.sinLote.cantidad2} sueltas` : ''
      })`
    : 'Sin lote';

  const emptyLabel = isLoading
    ? 'Cargando lotes…'
    : (placeholder ?? (isRequired ? 'Elegí un lote…' : '— Sin lote —'));
  const excluded = new Set(excludedLotes.filter((l) => l && l !== value));

  return (
    <select
      value={value}
      onChange={(e) => handleChange(e.target.value)}
      disabled={disabled || !ready || isLoading}
      className={`${className ?? ''} ${error ? 'border-red-400' : ''}`}
    >
      <option value="" disabled={isRequired}>
        {emptyLabel}
      </option>
      {!isLoading && data.sinLote && !requiereLote && !excluded.has(STOCK_SIN_LOTE_VALUE) && (
        <option value={STOCK_SIN_LOTE_VALUE}>{sinLoteLabel}</option>
      )}
      {!isLoading &&
        [...data.lotes]
          .filter((l) => !excluded.has(l.lote))
          .sort(compareLotesFefo)
          .map((l) => (
            <option key={l.lote} value={l.lote}>
              {etiquetaLoteOption(l.lote, l.fechaVencimiento, l.cantidad1, l.cantidad2)}
            </option>
          ))}
    </select>
  );
}
