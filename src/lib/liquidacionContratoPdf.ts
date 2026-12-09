import { apiFetch } from '@/lib/api';
import { descargarRespuesta } from '@/lib/downloadFilename';

/**
 * PDF de liquidación (resumen comercial que genera Vialto para el transportista). Distinto del
 * comprobante: sin ARCA el comprobante es el adjunto manual; este PDF lo arma el sistema.
 * Con `tenantId` (superadmin mirando otra empresa) se usa la ruta de plataforma.
 */
export function liquidacionContratoPdfPath(liquidacionId: string, tenantId?: string): string {
  const id = encodeURIComponent(liquidacionId);
  if (tenantId) {
    return `/api/platform/arca/liquidaciones/${id}/pdf-contrato?tenantId=${encodeURIComponent(tenantId)}`;
  }
  return `/api/integracion-arca/liquidaciones/${id}/pdf-contrato`;
}

/** Descarga el PDF de liquidación usando el nombre enviado por el backend en `Content-Disposition`. */
export async function descargarPdfLiquidacion(
  liquidacionId: string,
  getToken: () => Promise<string | null>,
  tenantId?: string,
): Promise<void> {
  const res = await apiFetch(liquidacionContratoPdfPath(liquidacionId, tenantId), getToken);
  if (!res.ok) throw new Error('No se pudo generar el PDF de liquidación.');
  await descargarRespuesta(res, 'Liquidación.pdf');
}
