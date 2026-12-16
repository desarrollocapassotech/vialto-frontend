import { pageTitleClass } from "@/lib/listadoTabla";
import { useAuth } from "@clerk/clerk-react";
import { Download, Eye, FileText } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ListadoCard } from "@/components/listado/ListadoCard";
import { ListadoDatos } from "@/components/listado/ListadoDatos";
import { DivisionImpactoLinea } from "@/components/stock/DivisionImpactoLinea";
import { StockOperacionTipoCelda } from "@/components/stock/StockOperacionTipoCelda";
import { ListadoPagination } from "@/components/listado/ListadoPagination";
import { ExcelExportModal } from "@/components/stock/ExcelExportModal";
import { useVerRemitoInterno } from "@/hooks/useVerRemitoInterno";
import { ListadoFiltroBuscador } from "@/components/listado/ListadoFiltroBuscador";
import { StockOperacionViewModal } from "@/components/stock/StockOperacionViewModal";
import { ViajesListadoHeaderFiltro } from "@/components/viajes/ViajesListadoHeaderFiltro";
import { SearchableEntitySelect } from "@/components/forms/SearchableEntitySelect";
import { apiJson } from "@/lib/api";
import { friendlyError } from "@/lib/friendlyError";
import { paginatedItems } from "@/lib/paginatedItems";
import {
  listadoTablaAccionesTdClass, listadoTablaTdClass,
  listadoTablaThClass,
} from "@/lib/listadoTabla";
import {
  generarExcel,
  flattenOperacionesMixtas,
  stockOperacionesMixtasColumnas,
} from "@/lib/stockExcelExport";
import {
  getDivisionImpacto,
  stockOperacionLotesLabel,
  stockOperacionProductoLabel,
} from "@/lib/stockDivision";
import { movimientoStockTipoNumeroClass } from "@/lib/stockMovimientoTipo";
import { presentacionLabelFromLike } from "@/lib/stockPresentacion";
import { formatMovimientoStockFechaFromIso } from "@/lib/viajeFechaHora";
import { useFieldConfig } from "@/hooks/useFieldConfig";
import type {
  StockOperacion,
  Producto,
  Cliente,
  Deposito,
  PaginatedMeta,
  PaginatedResponse,
} from "@/types/api";
import { useSearchParams } from "react-router-dom";
import { LimpiarFiltrosButton } from "@/components/listado/LimpiarFiltrosButton";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";

type Usuario = {
  id: string;
  nombre: string;
};

type ProductosResponse = {
  items: Producto[];
};

type OperacionesPaginatedResponse = {
  items: StockOperacion[];
  meta: PaginatedMeta;
};

function buildQs(params: Record<string, string>, tenantId?: string): string {
  const parts: string[] = [];
  if (tenantId) parts.push(`tenantId=${encodeURIComponent(tenantId)}`);
  for (const [k, v] of Object.entries(params))
    parts.push(`${k}=${encodeURIComponent(v)}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

export function StockMovimientosTenantPage({
  tenantId,
}: {
  tenantId?: string;
}) {
  const { getToken } = useAuth();
  const { verRemito, visorRemito } = useVerRemitoInterno(tenantId);
  const platform = Boolean(tenantId);
  const { isVisible } = useFieldConfig("stock");

  const [searchParams, setSearchParams] = useSearchParams();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [depositos, setDepositos] = useState<Deposito[]>([]);

  const productoId = searchParams.get("productoId") ?? "";
  const tipo = searchParams.get("tipo") ?? "";
  const fechaDesde = searchParams.get("fechaDesde") ?? "";
  const fechaHasta = searchParams.get("fechaHasta") ?? "";
  const clienteId = searchParams.get("clienteId") ?? "";
  const createdBy = searchParams.get("createdBy") ?? "";
  const depositoId = searchParams.get("depositoId") ?? "";
  const lote = searchParams.get("lote") ?? "";
  /** Texto libre del filtro de la columna Lotes (contiene). `lote` es el exacto que llega desde Inventario. */
  const loteBuscar = searchParams.get("loteBuscar") ?? "";
  const remito = searchParams.get("remito") ?? "";

  function setFiltroUrl(clave: string, valor: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (valor) next.set(clave, valor);
      else next.delete(clave);
      return next;
    });
  }

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [meta, setMeta] = useState<PaginatedMeta | null>(null);

  const usuariosById = useMemo(
    () => new Map(usuarios.map((u) => [u.id, u])),
    [usuarios],
  );

  // Resetear página al cambiar filtros
  useEffect(() => {
    setPage(1);
  }, [
    productoId,
    tipo,
    fechaDesde,
    fechaHasta,
    clienteId,
    createdBy,
    depositoId,
    lote,
    loteBuscar,
    remito,
  ]);

  const params: Record<string, string> = {};

  if (tipo) params.tipo = tipo;
  if (fechaDesde) params.fechaDesde = fechaDesde;
  if (fechaHasta) params.fechaHasta = fechaHasta;
  if (productoId) params.productoId = productoId;
  if (clienteId) params.clienteId = clienteId;
  if (createdBy) params.createdBy = createdBy;
  if (depositoId) params.depositoId = depositoId;
  if (lote) params.lote = lote;
  if (loteBuscar) params.loteBuscar = loteBuscar;
  if (remito) params.remito = remito;

  params.page = String(page);
  params.pageSize = String(pageSize);

  const productosBase = platform
    ? "/api/platform/stock/productos"
    : "/api/stock/productos";

  const clientesBase = platform ? "/api/platform/clientes" : "/api/clientes";

  const usuariosBase = platform ? "/api/platform/users" : "/api/users";

  const operacionesUrl = platform
    ? `/api/platform/stock/operaciones/paginated${buildQs(params, tenantId)}`
    : `/api/stock/movimientos${buildQs(params)}`;

  const depositosBase = platform
    ? "/api/platform/stock/depositos"
    : "/api/stock/depositos";

  const [items, setItems] = useState<StockOperacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viendoOperacion, setViendoOperacion] = useState<StockOperacion | null>(
    null,
  );
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const excelRows = flattenOperacionesMixtas(items);
  const excelCols = stockOperacionesMixtasColumnas().filter((c) => {
    if (c.id === "conductor") return isVisible("alta_egreso", "choferId");
    if (c.id === "destinatario") return isVisible("alta_egreso", "destinatarioId");
    if (c.id === "destino") return isVisible("alta_egreso", "direccionEntregaId");
    return true;
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiJson<OperacionesPaginatedResponse>(
        operacionesUrl,
        () => getToken(),
      );
      setItems(data.items);
      setMeta(data.meta);
    } catch (e) {
      setError(friendlyError(e, "stock"));
    } finally {
      setLoading(false);
    }
  }, [operacionesUrl, getToken]);

  const loadProductos = useCallback(async () => {
    try {
      const url = `${productosBase}/paginated${buildQs(
        {
          page: "1",
          pageSize: "100",
          filtroActivo: "activos",
        },
        tenantId,
      )}`;

      const data = await apiJson<ProductosResponse>(url, () => getToken());

      setProductos(data.items);
    } catch (e) {
      setError(friendlyError(e, "stock"));
    }
  }, [productosBase, tenantId, getToken]);

  const loadClientes = useCallback(async () => {
    try {
      const data = await apiJson<Cliente[]>(
        `${clientesBase}${buildQs({}, tenantId)}`,
        () => getToken(),
      );

      setClientes(data);
    } catch (e) {
      setError(friendlyError(e, "stock"));
    }
  }, [clientesBase, tenantId, getToken]);

  const loadUsuarios = useCallback(async () => {
    try {
      const data = await apiJson<any[]>(
        `${usuariosBase}${buildQs({}, tenantId)}`,
        () => getToken(),
      );

      setUsuarios(
        data.map((u) => ({
          id: u.userId,
          nombre: `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim(),
        })),
      );
    } catch (e) {
      setError(friendlyError(e, "stock"));
    }
  }, [usuariosBase, tenantId, getToken]);

  const loadDepositos = useCallback(async () => {
    try {
      const data = await apiJson<PaginatedResponse<Deposito>>(
        `${depositosBase}${buildQs({ page: "1", pageSize: "500" }, tenantId)}`,
        () => getToken(),
      );

      setDepositos(paginatedItems(data));
    } catch (e) {
      setError(friendlyError(e, "stock"));
    }
  }, [depositosBase, tenantId, getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadProductos();
  }, [loadProductos]);

  useEffect(() => {
    void loadClientes();
  }, [loadClientes]);

  useEffect(() => {
    void loadUsuarios();
  }, [loadUsuarios]);

  useEffect(() => {
    void loadDepositos();
  }, [loadDepositos]);

  const exportExcelButton = (
    <button
      type="button"
      onClick={() => setExportModalOpen(true)}
      disabled={items.length === 0}
      className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider border border-black/20 px-3 py-2 hover:bg-vialto-mist disabled:opacity-40"
    >
      <Download className="h-3.5 w-3.5" aria-hidden />
      Exportar
    </button>
  );

  return (
    <div className="w-full space-y-6">
      {/* Título a la izquierda; acciones a la derecha, en la misma línea. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {!platform && (
          <div className="min-w-0">
            <h1 className={pageTitleClass}>
              Movimientos
              <AyudaTarjeta id="stock-movimientos" className="ml-1.5" />
            </h1>
          </div>
        )}
        {(!!productoId || !!tipo || !!fechaDesde || !!fechaHasta || !!clienteId || !!createdBy || !!depositoId || !!lote || !!loteBuscar || !!remito) && (
          <LimpiarFiltrosButton
            onClick={() =>
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                for (const k of ["productoId","tipo","fechaDesde","fechaHasta","clienteId","createdBy","depositoId","lote","loteBuscar","remito"]) next.delete(k);
                return next;
              })
            }
            soloDesktop
          />
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {exportExcelButton}
        </div>
      </div>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {lote && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-black/10 bg-vialto-mist/50 px-4 py-3 text-sm text-vialto-charcoal">
          <p>
            Filtrado por lote:{" "}
            <span className="font-medium">
              {lote === "__sin_lote__" ? "Sin lote" : lote}
            </span>
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.delete("lote");
                return next;
              });
            }}
            className="text-xs uppercase tracking-wider text-vialto-fire hover:underline"
          >
            Quitar filtro
          </button>
        </div>
      )}

      <ListadoDatos
        className={!platform ? "mt-4" : ""}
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
                          const params = new URLSearchParams(prev);

                          if (value) params.set("fechaDesde", value);
                          else params.delete("fechaDesde");

                          return params;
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
                        setSearchParams((prev) => {
                          const params = new URLSearchParams(prev);

                          if (e.target.value) {
                            params.set("fechaHasta", e.target.value);
                          } else {
                            params.delete("fechaHasta");
                          }

                          return params;
                        });
                      }}
                      className="h-9 w-full border border-black/15 bg-white px-2 text-sm"
                    />
                  </label>
                </div>
              </ViajesListadoHeaderFiltro>
            ),
            // Solo la fecha; fecha y hora en el tooltip.
            cell: (op) => (
              <span
                className="whitespace-nowrap"
                title={formatMovimientoStockFechaFromIso(op.fecha, { alwaysShowTime: true })}
              >
                {formatMovimientoStockFechaFromIso(op.fecha, { soloFecha: true })}
              </span>
            ),
          },
          {
            id: "tipo",
            thClassName: `${listadoTablaThClass} align-top`,
            header: (
              <ViajesListadoHeaderFiltro
                title="Tipo"
                filterActive={!!tipo}
                filterSignature={tipo}
                onClear={() =>
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete("tipo");
                    return next;
                  })
                }
              >
                <select
                  value={tipo}
                  onChange={(e) => {
                    const value = e.target.value;

                    setSearchParams((prev) => {
                      const params = new URLSearchParams(prev);

                      if (value) params.set("tipo", value);
                      else params.delete("tipo");

                      return params;
                    });
                  }}
                  className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                    tipo ? "text-vialto-fire" : "text-vialto-charcoal"
                  }`}
                >
                  <option value="">Todos</option>
                  <option value="division">División</option>
                  <option value="egreso">Egreso</option>
                  <option value="ingreso">Ingreso</option>
                </select>
              </ViajesListadoHeaderFiltro>
            ),
            cell: (op) => <StockOperacionTipoCelda tipo={op.tipo} soloIcono />,
          },
          {
            id: "impacto",
            thClassName: `${listadoTablaThClass} align-top`,
            header: "Impacto",
            cell: (op) => {
              if (op.tipo === "division") {
                const impacto = getDivisionImpacto(op);
                return impacto ? <DivisionImpactoLinea impacto={impacto} /> : "—";
              }
              const totalBultos = op.movimientos.reduce((s, m) => s + m.bultos, 0);
              const totalUnidades = op.movimientos.reduce(
                (s, m) => s + m.unidades,
                0,
              );
              if (totalBultos === 0 && totalUnidades === 0) return "—";
              const ref = op.movimientos[0];
              const u1 = presentacionLabelFromLike(ref?.presentacion) || "Bultos";
              const u2 = "Sueltas";
              const sign = op.tipo === "egreso" ? "−" : "+";
              return (
                <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                  {totalBultos > 0 && (
                    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                      <span className={movimientoStockTipoNumeroClass(op.tipo)}>
                        {sign}
                        {totalBultos}
                      </span>
                      <span className="text-xs font-normal text-vialto-steel">
                        {u1}
                      </span>
                    </span>
                  )}
                  {totalUnidades > 0 && (
                    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                      <span className={movimientoStockTipoNumeroClass(op.tipo)}>
                        {sign}
                        {totalUnidades}
                      </span>
                      <span className="text-xs font-normal text-vialto-steel">
                        {u2}
                      </span>
                    </span>
                  )}
                </span>
              );
            },
            tdClassName: listadoTablaTdClass,
          },
          {
            id: "kg",
            thClassName: `${listadoTablaThClass} align-top`,
            header: "Kg",
            cell: (op) => {
              if (op.tipo === "division") {
                const kg = op.movimientos[0]?.kg ?? 0;
                return `${kg} kg`;
              }
              const totalKg = op.movimientos.reduce((s, m) => s + m.kg, 0);
              return `${totalKg} kg`;
            },
            tdClassName: `${listadoTablaTdClass} whitespace-nowrap`,
          },
          {
            id: "remito",
            thClassName: `${listadoTablaThClass} align-top`,
            header: (
              <ViajesListadoHeaderFiltro
                title="Remito"
                filterActive={!!remito}
                filterSignature={remito}
                onClear={() => setFiltroUrl("remito", "")}
              >
                <ListadoFiltroBuscador
                  value={remito}
                  onApply={(v) => setFiltroUrl("remito", v)}
                  placeholder="N° de remito…"
                  ariaLabel="Filtrar por remito"
                />
              </ViajesListadoHeaderFiltro>
            ),
            // Últimos 6 caracteres (lo que distingue un remito de otro); completo en el tooltip.
            cell: (op) =>
              op.numeroRemito ? (
                <span className="whitespace-nowrap" title={op.numeroRemito}>
                  {op.numeroRemito.length > 6 ? `…${op.numeroRemito.slice(-6)}` : op.numeroRemito}
                </span>
              ) : (
                "—"
              ),
            tdClassName: `${listadoTablaTdClass} font-mono`,
          },
          {
            id: "producto",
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
                      const params = new URLSearchParams(prev);

                      if (id) params.set("productoId", id);
                      else params.delete("productoId");

                      return params;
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
              const productos = stockOperacionProductoLabel(op);
              return (
                <span className="block max-w-[14rem] truncate" title={productos}>
                  {productos}
                </span>
              );
            },
            tdClassName: listadoTablaTdClass,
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
                      const params = new URLSearchParams(prev);

                      if (id) params.set("clienteId", id);
                      else params.delete("clienteId");

                      return params;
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
                      const params = new URLSearchParams(prev);

                      if (id) params.set("depositoId", id);
                      else params.delete("depositoId");

                      return params;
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
            id: "lotes",
            thClassName: `${listadoTablaThClass} align-top`,
            header: (
              <ViajesListadoHeaderFiltro
                title="Lotes"
                filterActive={!!loteBuscar || !!lote}
                filterSignature={`${loteBuscar}|${lote}`}
                onClear={() =>
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete("loteBuscar");
                    next.delete("lote");
                    return next;
                  })
                }
              >
                <ListadoFiltroBuscador
                  value={loteBuscar}
                  onApply={(v) => setFiltroUrl("loteBuscar", v)}
                  placeholder="Lote…"
                  ariaLabel="Filtrar por lote"
                />
              </ViajesListadoHeaderFiltro>
            ),
            cell: (op) => {
              const lotes = stockOperacionLotesLabel(op);
              return (
                <span className="block max-w-[9rem] truncate" title={lotes}>
                  {lotes}
                </span>
              );
            },
            tdClassName: `${listadoTablaTdClass} text-xs`,
          },
          {
            id: "usuario",
            thClassName: `${listadoTablaThClass} align-top`,
            header: (
              <ViajesListadoHeaderFiltro
                title="Usuario"
                filterActive={!!createdBy}
                filterSignature={createdBy}
                valor={usuarios.find((x) => x.id === createdBy)?.nombre}
                onClear={() =>
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete("createdBy");
                    return next;
                  })
                }
              >
                <SearchableEntitySelect<Usuario>
                  items={usuarios}
                  value={createdBy}
                  onChange={(id) => {
                    setSearchParams((prev) => {
                      const params = new URLSearchParams(prev);

                      if (id) params.set("createdBy", id);
                      else params.delete("createdBy");

                      return params;
                    });
                  }}
                  allowEmptyValue
                  emptyListChoiceLabel="Todos"
                  placeholderCerrado="Todos"
                  placeholderBuscar="Buscar usuario..."
                  filterItems={(lista, q) => {
                    const lq = q.toLowerCase();

                    return lista.filter((u) =>
                      u.nombre.toLowerCase().includes(lq),
                    );
                  }}
                  getPrimaryLabel={(u) => u.nombre}
                  searchAriaLabel="Filtrar usuarios"
                  aria-label="Filtrar por usuario"
                />
              </ViajesListadoHeaderFiltro>
            ),
            // El backend resuelve el nombre en Clerk (también usuarios que ya no son de la
            // empresa); nunca mostrar el id `user_…`.
            cell: (op) =>
              op.createdByNombre ||
              usuariosById.get(op.createdBy)?.nombre ||
              (op.createdBy ? "Usuario" : "—"),
            tdClassName: listadoTablaTdClass,
          },
        ]}
        rows={loading ? null : items}
        rowKey={(op) => op.id}
        emptyMessage="No hay movimientos para mostrar."
        loadingMessage="Cargando movimientos de stock…"
        renderMobileCard={(op, { acciones, onClick }) => {
          const impacto =
            op.tipo === "division" ? getDivisionImpacto(op) : null;
          return (
            <ListadoCard
              primary={
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{formatMovimientoStockFechaFromIso(op.fecha)}</span>
                  <StockOperacionTipoCelda tipo={op.tipo} />
                </div>
              }
              fields={[
                ...(impacto
                  ? [
                      {
                        label: "Transformación",
                        value: <DivisionImpactoLinea impacto={impacto} />,
                      },
                    ]
                  : []),
                {
                  label: "Producto",
                  value: stockOperacionProductoLabel(op),
                },
                {
                  label: "Cliente",
                  value: op.cliente?.nombre ?? op.clienteId,
                },
                {
                  label: "Depósito",
                  value: op.deposito?.nombre ?? "—",
                },
                ...(op.numeroRemito
                  ? [{ label: "Remito", value: op.numeroRemito }]
                  : []),
              ]}
              actions={acciones}
              onClick={onClick}
            />
          );
        }}
        rowActions={(op) => [
          { id: "ver", label: "Ver movimiento", icon: Eye, onClick: () => setViendoOperacion(op) },
          ...(op.tipo === "egreso"
            ? [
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
              ]
            : []),
        ]}
        actionsThClassName={`${listadoTablaThClass} align-top text-right`}
        actionsTdClassName={`${listadoTablaAccionesTdClass} text-right whitespace-nowrap`}
      />

      {meta && (
        <ListadoPagination
          meta={meta}
          pageSize={pageSize}
          onPageChange={(newPage) => {
            setPage(newPage);
          }}
          onPageSizeChange={(newPageSize) => {
            setPageSize(newPageSize);
            setPage(1);
          }}
        />
      )}

      {visorRemito}

      {viendoOperacion && (
        <StockOperacionViewModal
          operacion={viendoOperacion}
          tenantId={tenantId}
          onClose={() => setViendoOperacion(null)}
        />
      )}

      {exportModalOpen && (
        <ExcelExportModal
          columns={excelCols}
          rowCount={excelRows.length}
          onExport={(selectedIds) => {
            const cols = excelCols.filter((c) => selectedIds.includes(c.id));
            generarExcel(cols, excelRows, "movimientos-stock");
          }}
          onClose={() => setExportModalOpen(false)}
        />
      )}
    </div>
  );
}
