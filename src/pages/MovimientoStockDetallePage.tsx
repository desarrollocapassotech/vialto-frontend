import { pageTitleClass } from "@/lib/listadoTabla";
import { CargandoVialto } from "@/components/shared/CargandoVialto";
import { useAuth, useUser } from '@clerk/clerk-react';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { MovimientoStockDetalleBody } from '@/components/stock/MovimientoStockDetalleBody';
import { useBreadcrumbOverride } from '@/hooks/useBreadcrumbOverride';
import { apiJson } from '@/lib/api';
import { friendlyError } from '@/lib/friendlyError';
import { isPlatformSuperadmin, isStockViewer } from '@/lib/roleLabels';
import {
  movimientoStockTipoBadgeClass,
  movimientoStockTipoLabel,
} from '@/lib/stockMovimientoTipo';
import type { MovimientoStock } from '@/types/api';
import { AyudaTarjeta } from '@/components/ayuda/AyudaTarjeta';

export function MovimientoStockDetallePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const tenantIdParam = searchParams.get('tenantId');
  const fromMovimientosList = searchParams.get('from') === 'movimientos';
  const { getToken } = useAuth();
  const { user, isLoaded } = useUser();
  const superadmin = isLoaded && isPlatformSuperadmin(user?.publicMetadata);
  const stockViewer = isStockViewer({
    publicMetadata: user?.publicMetadata,
  });

  const [row, setRow] = useState<MovimientoStock | null>(null);
  const [error, setError] = useState<string | null>(null);

  const needsTenant = superadmin && !tenantIdParam;
  const url =
    superadmin && tenantIdParam
      ? `/api/platform/stock/movimientos/${encodeURIComponent(id ?? '')}?tenantId=${encodeURIComponent(tenantIdParam)}`
      : `/api/stock/movimientos/${encodeURIComponent(id ?? '')}`;

  useEffect(() => {
    if (!id || needsTenant) return;
    void (async () => {
      setError(null);
      try {
        const data = await apiJson<MovimientoStock>(url, () => getToken());
        setRow(data);
      } catch (e) {
        setError(friendlyError(e, 'stock'));
        setRow(null);
      }
    })();
  }, [id, url, getToken, needsTenant]);

  const volverMovimientosHref = (() => {
    const q = new URLSearchParams();
    if (tenantIdParam?.trim()) q.set('tenantId', tenantIdParam.trim());
    const s = q.toString();
    return `/stock/movimientos${s ? `?${s}` : ''}`;
  })();

  const homeCrumb = stockViewer
    ? { label: 'Inicio', to: '/stock/inventario' }
    : { label: 'Inicio', to: '/' };

  // El origen de navegación (lista de movimientos vs. ingresos/egresos) y el
  // tipo del movimiento sólo se conocen en runtime, así que el breadcrumb
  // automático (calculado por ruta) no lo puede reflejar.
  useBreadcrumbOverride(
    row
      ? [
          homeCrumb,
          stockViewer || fromMovimientosList
            ? { label: 'Movimientos', to: volverMovimientosHref }
            : row.tipo === 'egreso'
              ? { label: 'Egresos / despacho', to: '/stock/egresos' }
              : { label: 'Ingresos al depósito', to: '/stock/ingresos' },
          { label: 'Movimiento de stock' },
        ]
      : null,
  );

  if (!id) {
    return <p className="text-sm text-vialto-steel">Movimiento no especificado.</p>;
  }

  if (needsTenant) {
    return (
      <div className="max-w-lg space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <p>Para ver un movimiento como administrador de plataforma, abrilo desde el historial de egresos de la empresa (el enlace incluye la empresa).</p>
        <Link to="/stock/egresos" className="text-vialto-fire font-medium hover:underline">
          Ir a egresos
        </Link>
      </div>
    );
  }

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }

  if (!row) {
    return <CargandoVialto mensaje="Cargando el movimiento de stock…" />;
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className={pageTitleClass}>
          Movimiento de stock
          <AyudaTarjeta id="stock-movimiento-detalle" className="ml-1.5" />
        </h1>
        <p className="mt-1">
          <span className={movimientoStockTipoBadgeClass(row.tipo)}>
            {movimientoStockTipoLabel(row.tipo)}
          </span>
        </p>
      </div>

      <div className="rounded-lg border border-black/10 bg-white">
        <MovimientoStockDetalleBody row={row} tenantId={tenantIdParam ?? undefined} />
      </div>
    </div>
  );
}
