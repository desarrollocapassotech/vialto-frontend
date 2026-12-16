import { pageTitleClass } from "@/lib/listadoTabla";
import { useAuth } from "@clerk/clerk-react";
import { Download, Eye, FileText } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ListadoDatos } from "@/components/listado/ListadoDatos";
import { ExcelExportModal } from "@/components/stock/ExcelExportModal";
import { useVerRemitoInterno } from "@/hooks/useVerRemitoInterno";
import { StockOperacionViewModal } from "@/components/stock/StockOperacionViewModal";
import { ViajesListadoHeaderFiltro } from "@/components/viajes/ViajesListadoHeaderFiltro";
import { SearchableEntitySelect } from "@/components/forms/SearchableEntitySelect";
import { ListadoPagination } from "@/components/listado/ListadoPagination";
import { apiJson } from "@/lib/api";
import { friendlyError } from "@/lib/friendlyError";
import { buildQs } from "@/lib/queryString";
import {
  listadoTablaAccionesTdClass, listadoTablaTdClass,
  listadoTablaThClass,
} from "@/lib/listadoTabla";
import {
  flattenStockOperaciones,
  stockOperacionColumnas,
} from "@/lib/stockExcelExport";
import { etiquetaStockDocumentoExterno } from "@/lib/stockDocumentoExterno";
import { formatMovimientoStockFechaFromIso } from "@/lib/viajeFechaHora";
import { useFieldConfig } from "@/hooks/useFieldConfig";
import type {
  StockOperacion,
  Cliente,
  Deposito,
  Producto,
  PaginatedMeta,
} from "@/types/api";
import { useHistorialStockFiltros } from "@/hooks/useHistorialStockFiltros";
import { LimpiarFiltrosButton } from "@/components/listado/LimpiarFiltrosButton";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";

type EgresosPaginatedResponse = {
  items: StockOperacion[];
  meta: PaginatedMeta;
};

const EXPORT_PAGE_SIZE = "500";

export function EgresosStockHistorialTenantPage({
  tenantId,
  embeddedInSuperadmin,
}: {
  tenantId?: string;
  embeddedInSuperadmin?: boolean;
}) {
  const { getToken } = useAuth();
  const { verRemito, visorRemito } = useVerRemitoInterno(tenantId);
  const platform = Boolean(tenantId);
  const { isVisible } = useFieldConfig("stock");
  const mostrarConductor = isVisible("alta_egreso", "choferId");
  const mostrarDestinatario = isVisible("alta_egreso", "destinatarioId");
  const mostrarDireccionEntrega = isVisible("alta_egreso", "direccionEntregaId");

  const {
    setSearchParams,
    clienteId,
    depositoId,
    productoId,
    fechaDesde,
    fechaHasta,
    params,
    clientes,
    depositos,
    productos,
  } = useHistorialStockFiltros(platform, tenantId, getToken);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [meta, setMeta] = useState<PaginatedMeta | null>(null);

  // Resetear página al cambiar filtros
  useEffect(() => {
    setPage(1);
  }, [clienteId, depositoId, productoId, fechaDesde, fechaHasta]);

  const egresosUrl = platform
    ? `/api/platform/stock/egresos${buildQs(
        { ...params, page: String(page), pageSize: String(pageSize) },
        tenantId,
      )}`
    : `/api/stock/egresos${buildQs({ ...params, page: String(page), pageSize: String(pageSize) })}`;

  const [items, setItems] = useState<StockOperacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viendo, setViendo] = useState<StockOperacion | null>(null);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportRows, setExportRows] = useState<StockOperacion[]>([]);
  const [exportLoading, setExportLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiJson<EgresosPaginatedResponse>(egresosUrl, () =>
        getToken(),
      );
      setItems(data.items);
      setMeta(data.meta);
    } catch (e) {
      setError(friendlyError(e, "stock"));
    } finally {
      setLoading(false);
    }
  }, [egresosUrl, getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAbrirExport = useCallback(async () => {
    setExportLoading(true);
    setError(null);
    try {
      const allUrl = platform
        ? `/api/platform/stock/egresos${buildQs(
            { ...params, page: "1", pageSize: EXPORT_PAGE_SIZE },
            tenantId,
          )}`
        : `/api/stock/egresos${buildQs({ ...params, page: "1", pageSize: EXPORT_PAGE_SIZE })}`;
      const data = await apiJson<EgresosPaginatedResponse>(allUrl, () =>
        getToken(),
      );
      setExportRows(data.items);
      setExportModalOpen(true);
    } catch (e) {
      setError(friendlyError(e, "stock"));
    } finally {
      setExportLoading(false);
    }
  }, [platform, params, tenantId, getToken]);

  const excelCols = stockOperacionColumnas("egreso").filter((c) => {
    if (c.id === "conductor") return mostrarConductor;
    if (c.id === "destinatario") return mostrarDestinatario;
    if (c.id === "destino") return mostrarDireccionEntrega;
    return true;
  });
  const excelRows = flattenStockOperaciones(exportRows);

  const exportButton = (
    <button
      type="button"
      onClick={() => void handleAbrirExport()}
      disabled={exportLoading || (items.length === 0 && !meta)}
      className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider border border-black/20 px-3 py-2 hover:bg-vialto-mist disabled:opacity-40"
    >
      <Download className="h-3.5 w-3.5" aria-hidden />
      {exportLoading ? "Preparando…" : "Exportar"}
    </button>
  );

  return (
    <div className="w-full space-y-6">
      {/* Título a la izquierda; acciones a la derecha, en la misma línea. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0">
          {!embeddedInSuperadmin && (
            <h1 className={pageTitleClass}>
              Historial de egresos
              <AyudaTarjeta id="stock-egresos-historial" className="ml-1.5" />
            </h1>
          )}
        </div>
        {(!!fechaDesde || !!fechaHasta || !!clienteId || !!depositoId || !!productoId) && (
          <LimpiarFiltrosButton
            onClick={() =>
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                for (const k of ["fechaDesde","fechaHasta","clienteId","depositoId","productoId"]) next.delete(k);
                return next;
              })
            }
            soloDesktop
          />
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{exportButton}</div>
      </div>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <ListadoDatos
        className={!embeddedInSuperadmin ? "mt-4" : ""}
        columns={[
          {
            id: "fecha",
            primary: true,
            thClassName: `${listadoTablaThClass} align-top`,
            header: (
              <ViajesListadoHeaderFiltro
                title="Fecha"
                filterActive={!!fechaDesde || !!fechaHasta}
                filterSignature={`${fechaDesde}|${fechaHasta}`}
                onClear={() =>
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete("fechaDesde");
                    next.delete("fechaHasta");
                    return next;
                  })
                }
              >
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-vialto-steel">
                    Desde
                    <input
                      type="date"
                      value={fechaDesde}
                      onChange={(e) => {
                        const value = e.target.value;
                        setSearchParams((prev) => {
                          const next = new URLSearchParams(prev);
                          if (value) next.set("fechaDesde", value);
                          else next.delete("fechaDesde");
                          return next;
                        });
                      }}
                      className="h-9 w-full border border-black/15 bg-white px-2 text-sm"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-vialto-steel">
                    Hasta
                    <input
                      type="date"
                      value={fechaHasta}
                      onChange={(e) => {
                        const value = e.target.value;
                        setSearchParams((prev) => {
                          const next = new URLSearchParams(prev);
                          if (value) next.set("fechaHasta", value);
                          else next.delete("fechaHasta");
                          return next;
                        });
                      }}
                      className="h-9 w-full border border-black/15 bg-white px-2 text-sm"
                    />
                  </label>
                </div>
              </ViajesListadoHeaderFiltro>
            ),
            cell: (op) => formatMovimientoStockFechaFromIso(op.fecha),
          },
          {
            id: "remito",
            thClassName: `${listadoTablaThClass} align-top`,
            header: "Remito",
            cell: (op) => op.numeroRemito ?? "—",
            tdClassName: `${listadoTablaTdClass} font-mono`,
          },
          {
            id: "cliente",
            thClassName: `${listadoTablaThClass} align-top`,
            header: (
              <ViajesListadoHeaderFiltro
                title="Cliente"
                filterActive={!!clienteId}
                filterSignature={clienteId}
                valor={clientes.find((x) => x.id === clienteId)?.nombre}
                onClear={() =>
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete("clienteId");
                    return next;
                  })
                }
              >
                <SearchableEntitySelect<Cliente>
                  items={clientes}
                  value={clienteId}
                  onChange={(id) => {
                    setSearchParams((prev) => {
                      const next = new URLSearchParams(prev);
                      if (id) next.set("clienteId", id);
                      else next.delete("clienteId");
                      return next;
                    });
                  }}
                  allowEmptyValue
                  emptyListChoiceLabel="Todos"
                  placeholderCerrado="Todos"
                  placeholderBuscar="Buscar por nombre…"
                  filterItems={(lista, q) => {
                    const lq = q.toLowerCase();
                    return lista.filter((c) =>
                      c.nombre.toLowerCase().includes(lq),
                    );
                  }}
                  getPrimaryLabel={(c) => c.nombre}
                  searchAriaLabel="Filtrar clientes"
                  aria-label="Filtrar por cliente"
                />
              </ViajesListadoHeaderFiltro>
            ),
            cell: (op) => op.cliente?.nombre ?? op.clienteId,
            tdClassName: listadoTablaTdClass,
          },
          {
            id: "deposito",
            thClassName: `${listadoTablaThClass} align-top`,
            header: (
              <ViajesListadoHeaderFiltro
                title="Depósito"
                filterActive={!!depositoId}
                filterSignature={depositoId}
                valor={depositos.find((x) => x.id === depositoId)?.nombre}
                onClear={() =>
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete("depositoId");
                    return next;
                  })
                }
              >
                <SearchableEntitySelect<Deposito>
                  items={depositos}
                  value={depositoId}
                  onChange={(id) => {
                    setSearchParams((prev) => {
                      const next = new URLSearchParams(prev);
                      if (id) next.set("depositoId", id);
                      else next.delete("depositoId");
                      return next;
                    });
                  }}
                  allowEmptyValue
                  emptyListChoiceLabel="Todos"
                  placeholderCerrado="Todos"
                  placeholderBuscar="Buscar por nombre…"
                  filterItems={(lista, q) => {
                    const lq = q.toLowerCase();
                    return lista.filter((d) =>
                      d.nombre.toLowerCase().includes(lq),
                    );
                  }}
                  getPrimaryLabel={(d) => d.nombre}
                  searchAriaLabel="Filtrar depósitos"
                  aria-label="Filtrar por depósito"
                />
              </ViajesListadoHeaderFiltro>
            ),
            cell: (op) => op.deposito?.nombre ?? "—",
            tdClassName: listadoTablaTdClass,
          },
          {
            id: "documentoExterno",
            thClassName: `${listadoTablaThClass} align-top`,
            header: "Nº doc. externo",
            cell: (op) =>
              etiquetaStockDocumentoExterno(op.numeroDocumentoExterno),
            tdClassName: listadoTablaTdClass,
          },
          ...(mostrarDestinatario
            ? [
                {
                  id: "destinatario",
                  thClassName: `${listadoTablaThClass} align-top`,
                  header: "Destinatario",
                  cell: (op: StockOperacion) => op.destinatario ?? "—",
                  tdClassName: listadoTablaTdClass,
                },
              ]
            : []),
          {
            id: "productos",
            thClassName: `${listadoTablaThClass} align-top`,
            header: (
              <ViajesListadoHeaderFiltro
                title="Productos"
                filterActive={!!productoId}
                filterSignature={productoId}
                valor={productos.find((x) => x.id === productoId)?.nombre}
                onClear={() =>
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete("productoId");
                    return next;
                  })
                }
              >
                <SearchableEntitySelect<Producto>
                  items={productos}
                  value={productoId}
                  onChange={(id) => {
                    setSearchParams((prev) => {
                      const next = new URLSearchParams(prev);
                      if (id) next.set("productoId", id);
                      else next.delete("productoId");
                      return next;
                    });
                  }}
                  allowEmptyValue
                  emptyListChoiceLabel="Todos"
                  placeholderCerrado="Todos"
                  placeholderBuscar="Buscar por nombre…"
                  filterItems={(lista, q) => {
                    const lq = q.toLowerCase();
                    return lista.filter((p) =>
                      p.nombre.toLowerCase().includes(lq),
                    );
                  }}
                  getPrimaryLabel={(p) => p.nombre}
                  searchAriaLabel="Filtrar productos"
                  aria-label="Filtrar por producto"
                />
              </ViajesListadoHeaderFiltro>
            ),
            cell: (op) => {
              const count = op.movimientos.length;
              if (count === 1) {
                return op.movimientos[0].producto?.nombre ?? "1 producto";
              }
              return `${count} productos`;
            },
            tdClassName: listadoTablaTdClass,
          },
        ]}
        rows={loading ? null : items}
        rowKey={(op) => op.id}
        emptyMessage="No hay egresos registrados."
        loadingMessage="Cargando egresos de stock…"
        rowActions={(op) => [
          { id: "ver", label: "Ver egreso", icon: Eye, onClick: () => setViendo(op) },
          {
            id: "remito",
            label: "Ver remito",
            icon: FileText,
            onClick: () =>
              void verRemito(
                op.id,
                op.numeroRemito ? `Remito ${op.numeroRemito}` : "Remito interno",
              ),
          },
        ]}
        actionsThClassName={`${listadoTablaThClass} align-top text-right`}
        actionsTdClassName={`${listadoTablaAccionesTdClass} text-right whitespace-nowrap`}
      />

      {meta && (
        <ListadoPagination
          meta={meta}
          pageSize={pageSize}
          loading={loading}
          totalLabel="registros"
          onPageChange={setPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setPage(1);
          }}
        />
      )}

      {visorRemito}

      {viendo && (
        <StockOperacionViewModal
          operacion={viendo}
          tenantId={tenantId}
          onClose={() => setViendo(null)}
        />
      )}

      {exportModalOpen && (
        <ExcelExportModal
          columns={excelCols}
          rowCount={excelRows.length}
          onExport={(selectedIds) => {
            const cols = excelCols.filter((c) => selectedIds.includes(c.id));
            void generarExcel(cols, excelRows, "historial-egresos");
          }}
          onClose={() => setExportModalOpen(false)}
        />
      )}
    </div>
  );
}

async function generarExcel<T>(
  cols: import("@/lib/stockExcelExport").ExcelColDef<T>[],
  rows: T[],
  filename: string,
) {
  const { generarExcel: gen } = await import("@/lib/stockExcelExport");
  return gen(cols, rows, filename);
}
