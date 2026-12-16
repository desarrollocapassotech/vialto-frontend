import { useAuth } from "@clerk/clerk-react";
import { formatIdFiscal } from "@/lib/ciudades/paises";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ClienteViewModal } from "@/components/clientes/ClienteViewModal";
import { ListadoDatos } from "@/components/listado/ListadoDatos";
import { ListadoPagination } from "@/components/listado/ListadoPagination";
import { apiJson } from "@/lib/api";
import { condicionIvaLabel } from "@/lib/arcaCbteTipo";
import { friendlyError } from "@/lib/friendlyError";
import { Eye } from "lucide-react";
import {
  listadoTablaTdClass,
  listadoTablaHeadRowClass,
  listadoTablaThClass,
} from "@/lib/listadoTabla";
import { ViajesListadoHeaderFiltro } from "@/components/viajes/ViajesListadoHeaderFiltro";
import { useFieldConfig } from "@/hooks/useFieldConfig";
import { useIdFiscalLabel } from "@/hooks/useIdFiscalLabel";
import { ListadoFiltroBuscador } from "@/components/listado/ListadoFiltroBuscador";
import type { Cliente, PaginatedMeta } from "@/types/api";
import { LimpiarFiltrosButton } from "@/components/listado/LimpiarFiltrosButton";
import { BuscadorListado } from "@/components/listado/BuscadorListado";
import { compararAlfabetico } from "@/lib/ordenAlfabetico";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";

type ClientesPaginatedResponse = {
  items: Cliente[];
  meta: PaginatedMeta;
};

export function ClientesTenantPage() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [rows, setRows] = useState<Cliente[] | null>(null);
  /** Pedido de la lista en curso (filtros, página): muestra el loader en la grilla. */
  const [cargandoLista, setCargandoLista] = useState(false);
  const [serverMeta, setServerMeta] = useState<PaginatedMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [viewingCliente, setViewingCliente] = useState<Cliente | null>(null);
  
  const { isVisible } = useFieldConfig("clientes");
  const idFiscalVisible = isVisible("detalle_cliente", "idFiscal");
  const paisVisible = isVisible("detalle_cliente", "pais");
  const condicionVisible = isVisible("detalle_cliente", "condicionIvaTributaria");
  const emailVisible = isVisible("detalle_cliente", "email");
  const telefonoVisible = isVisible("detalle_cliente", "telefono");
  const idFiscalLabel = useIdFiscalLabel();

  // Estados de los filtros de columna
  const [filtroNombre, setFiltroNombre] = useState("");
  const [filtroIdFiscal, setFiltroIdFiscal] = useState("");
  const [filtroPais, setFiltroPais] = useState("");
  const [busqueda, setBusqueda] = useState("");

  function limpiarFiltros() {
    setFiltroNombre("");
    setFiltroIdFiscal("");
    setFiltroPais("");
    setBusqueda("");
    setPage(1);
  }

  const anyFiltroActivo = !!filtroNombre || !!filtroIdFiscal || !!filtroPais || !!busqueda.trim();

  const opcionesPais = useMemo(
    () =>
      Array.from(
        new Set(
          (rows || []).map((r) => r.pais).filter((v): v is string => !!v),
        ),
      ).sort(compararAlfabetico),
    [rows],
  );

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    (async () => {
      setCargandoLista(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });
        if (filtroNombre.trim()) params.set("nombre", filtroNombre.trim());
        if (filtroIdFiscal.trim()) params.set("idFiscal", filtroIdFiscal.trim());
        if (filtroPais.trim()) params.set("pais", filtroPais.trim());
        if (busqueda.trim()) params.set("q", busqueda.trim());

        const data = await apiJson<ClientesPaginatedResponse>(
          `/api/clientes/paginated?${params.toString()}`,
          () => getToken(),
        );
        if (!cancelled) {
          setRows(data.items);
          setServerMeta(data.meta);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setRows(null);
          setServerMeta(null);
          setError(friendlyError(e, "clientes"));
        }
      } finally {
        if (!cancelled) setCargandoLista(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded, isSignedIn, page, pageSize, filtroNombre, filtroIdFiscal, filtroPais, busqueda]);

  return (
    <div className="w-full">
      {/* Título a la izquierda; acciones a la derecha, en la misma línea. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl tracking-wide">
            Clientes
            <AyudaTarjeta id="clientes" className="ml-1.5" />
          </h1>
        </div>
        <BuscadorListado
          valor={busqueda}
          onBuscar={(t) => {
            setBusqueda(t);
            setPage(1);
          }}
          placeholder="Buscar nombre, CUIT o teléfono…"
          className="w-full sm:w-72"
        />
        {anyFiltroActivo && (
          <LimpiarFiltrosButton onClick={limpiarFiltros} soloDesktop />
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <Link
            to="/clientes/nuevo"
            className="inline-flex min-h-11 items-center px-4 bg-vialto-charcoal text-white text-sm uppercase tracking-wider hover:bg-vialto-graphite md:min-h-0 md:h-10"
          >
            Crear cliente
          </Link>
        </div>
      </div>

      {error && (
        <p className="mt-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded px-3 py-2">
          {error}
        </p>
      )}

      <ListadoDatos
        className="mt-6"
        tableColSpan={6}
        tableHead={
          <tr className={listadoTablaHeadRowClass}>
            <th scope="col" className={`${listadoTablaThClass} align-top`}>
              <ViajesListadoHeaderFiltro
                title="Nombre"
                filterActive={!!filtroNombre}
                filterSignature={filtroNombre}
                onClear={() => {
                  setFiltroNombre("");
                  setPage(1);
                }}
              >
                <ListadoFiltroBuscador
                  value={filtroNombre}
                  onApply={(val) => {
                    setFiltroNombre(val);
                    setPage(1);
                  }}
                  ariaLabel="Buscar por Nombre"
                />
              </ViajesListadoHeaderFiltro>
            </th>
            {idFiscalVisible && (
              <th scope="col" className={`${listadoTablaThClass} align-top`}>
                <ViajesListadoHeaderFiltro
                  title={idFiscalLabel}
                  filterActive={!!filtroIdFiscal}
                  filterSignature={filtroIdFiscal}
                  onClear={() => {
                    setFiltroIdFiscal("");
                    setPage(1);
                  }}
                >
                  <ListadoFiltroBuscador
                    value={filtroIdFiscal}
                    onApply={(val) => {
                      setFiltroIdFiscal(val);
                      setPage(1);
                    }}
                    ariaLabel={`Buscar por ${idFiscalLabel}`}
                  />
                </ViajesListadoHeaderFiltro>
              </th>
            )}
            {paisVisible && (
              <th scope="col" className={`${listadoTablaThClass} align-top`}>
                <ViajesListadoHeaderFiltro
                  title="País"
                  filterActive={!!filtroPais}
                  filterSignature={filtroPais}
                  onClear={() => {
                    setFiltroPais("");
                    setPage(1);
                  }}
                >
                  <select
                    value={filtroPais}
                    onChange={(e) => {
                      setFiltroPais(e.target.value);
                      setPage(1);
                    }}
                    className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                      filtroPais ? "text-vialto-fire" : "text-vialto-charcoal"
                    }`}
                    aria-label="Filtrar por País"
                  >
                    <option value="">Todos</option>
                    {opcionesPais.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </ViajesListadoHeaderFiltro>
              </th>
            )}
            {condicionVisible && (
              <th scope="col" className={listadoTablaThClass}>
                Condición tributaria
              </th>
            )}
            {emailVisible && (
              <th scope="col" className={listadoTablaThClass}>
                Email
              </th>
            )}
            {telefonoVisible && (
              <th scope="col" className={listadoTablaThClass}>
                Teléfono
              </th>
            )}
            <th scope="col" className={`${listadoTablaThClass} text-right`}>
              Acciones
            </th>
          </tr>
        }
        columns={[
          {
            id: "nombre",
            header: "Nombre",
            primary: true,
            cell: (c) => c.nombre,
            tdClassName: `${listadoTablaTdClass} font-medium`,
          },
          ...(idFiscalVisible ? [{
            id: "idFiscal",
            header: idFiscalLabel,
            cell: (c: Cliente) => <span className="whitespace-nowrap">{c.idFiscal ? formatIdFiscal(c.idFiscal, c.pais) : "—"}</span>,
            tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
          }] : []),
          ...(paisVisible ? [{
            id: "pais",
            header: "País",
            cell: (c: Cliente) => c.pais ?? "—",
            tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
          }] : []),
          ...(condicionVisible ? [{
            id: "condicionTributaria",
            header: "Condición tributaria",
            cell: (c: Cliente) =>
              c.pais === "AR"
                ? c.condicionIva != null
                  ? condicionIvaLabel(c.condicionIva)
                  : "—"
                : (c.condicionTributaria ?? "—"),
            tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
          }] : []),
          ...(emailVisible ? [{
            id: "email",
            header: "Email",
            cell: (c: Cliente) => c.email ?? "—",
            tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
          }] : []),
          ...(telefonoVisible ? [{
            id: "telefono",
            header: "Teléfono",
            cell: (c: Cliente) => c.telefono ?? "—",
            tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
          }] : []),
        ]}
        rows={error ? [] : rows}
        cargando={!error && cargandoLista}
        rowKey={(c) => c.id}
        emptyMessage={
          error
            ? "No se pudieron cargar los clientes."
            : anyFiltroActivo
              ? "No hay clientes que coincidan con los filtros aplicados."
              : "Todavía no tenés clientes cargados."
        }
        loadingMessage="Cargando clientes…"
        rowActions={(c) => [
          { id: "ver", label: "Ver cliente", icon: Eye, onClick: () => setViewingCliente(c) },
        ]}
      />

      {serverMeta && (
        <div className="mt-4">
          <ListadoPagination
            meta={serverMeta}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setPage(1);
            }}
          />
        </div>
      )}

      {viewingCliente && (
        <ClienteViewModal
          cliente={viewingCliente}
          onClose={() => setViewingCliente(null)}
          editTo={`/clientes/${encodeURIComponent(viewingCliente.id)}/editar`}
        />
      )}
    </div>
  );
}
