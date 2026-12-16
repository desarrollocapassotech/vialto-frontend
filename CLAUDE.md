## Multi-tenant (obligatorio antes de tocar llamadas a la API)

Antes de crear o modificar llamadas a la API o manejar datos de empresa, seguí las reglas
de higiene multi-tenant. **No las dupliques acá**: la fuente de verdad es un solo archivo.

@docs/reglas-multitenant.md

---

## Arquitectura del proyecto

A continuación se incluye el contenido completo del documento de arquitectura
que debés respetar en todo momento:

# Vialto Frontend — Arquitectura

> SPA React para operación logística multi-tenant.
> Este archivo adapta la arquitectura general de Vialto al contexto de frontend.
> Leer antes de crear páginas, componentes o flujos nuevos.

---

## Objetivo del frontend

El frontend debe ofrecer una experiencia clara para empresas de transporte y logística, respetando el modelo multi-tenant y los permisos por rol definidos en Clerk, sin duplicar lógica y sin crecer en código monolítico.

---

## Stack tecnológico (frontend)

| Capa | Tecnología | Uso |
|---|---|---|
| App SPA | React 19 + TypeScript | UI principal y navegación |
| Routing | React Router | Rutas públicas y privadas |
| Auth | Clerk (`@clerk/clerk-react`) | Sesión, organización activa, roles |
| Estilos | Tailwind CSS v4 | Sistema visual y utilidades |
| Build | Vite 6 | Desarrollo local y build de producción |
| Observabilidad | Sentry (`@sentry/react`) | Errores en cliente y trazas |

---

## Principios de arquitectura (CRÍTICO)

1. **Priorizar modularización**: separar por dominio y responsabilidad (`pages`, `components`, `hooks`, `lib`, `types`).
2. **Reutilización primero**: extraer componentes, hooks y utilidades antes de copiar/pegar lógica.
3. **Evitar código extenso**: componentes/páginas grandes se deben dividir en piezas chicas, legibles y testeables.
4. **Datos y permisos desde el backend**: el frontend no implementa reglas de negocio de seguridad; solo refleja estado y permisos.
5. **Tipado fuerte**: toda integración API debe usar tipos explícitos en `src/types`.

### Reglas prácticas para mantener el código corto y reutilizable

- Si una pantalla mezcla layout, fetch, formularios y tablas, dividir en subcomponentes por responsabilidad.
- Si una lógica se repite en 2 lugares, moverla a `hooks` o `lib`.
- Si un componente supera un tamaño difícil de mantener, separarlo en versión contenedora + componentes presentacionales.
- Evitar helpers ad-hoc dentro de páginas cuando pueden vivir en `lib`.

---

## Modelo multi-tenant en frontend

El tenant se define por la organización activa de Clerk.

### Reglas absolutas

1. **Nunca confiar en tenantId ingresado manualmente por usuario final**.
2. **Las vistas tenant operan con el contexto de organización de Clerk**.
3. **Las vistas superadmin usan endpoints de plataforma y selección de empresa explícita**.
4. **El frontend debe asumir que el backend valida tenant y módulos habilitados**.
5. **Ante `403`, mostrar mensaje funcional y no técnico para guiar al usuario**.

---

## Estructura actual del frontend

> Este bloque muestra la forma de las carpetas, no un listado exhaustivo de archivos — cada módulo del backend (viajes, stock, combustible, facturación, integración ARCA/liquidaciones, destinatarios, direcciones de entrega, transportistas, importaciones, etc.) tiene hoy su propia carpeta en `components/` y su propio grupo de páginas en `pages/`, siguiendo la convención `XPage` / `XSuperadminPage` / `XTenantPage` descripta abajo. Antes de asumir que un archivo puntual no existe, buscarlo — esta lista no se mantiene campo a campo.

```txt
src/
  components/
    ui/                      # componentes shadcn/base
    superadmin/
    tenant/                  # TenantOwnerDashboard.tsx + DashboardBloque.tsx — dashboard real del tenant, montado en TenantHomePage
    combustible/             # CombustibleDashboardPanels.tsx (paneles que usan los bloques del dashboard)
    stock/, viajes/, facturacion/, liquidaciones/, choferes/, clientes/,
    transportistas/, vehiculos/, destinatarios/, direcciones-entrega/, cuenta-corriente/
    crud/                    # CrudFieldLabel, CrudInput, CrudSelect, CrudFieldError, CrudFormErrorAlert
    forms/, listado/, shared/
    AppShell.tsx
    MissingClerkConfig.tsx
    Logo.tsx
  hooks/                     # useTenantsList.ts, useCurrentTenant.ts, useEntityList.ts,
                             # useTenantOwnerDashboard.ts, useImportWizard.ts, y uno por listado/módulo paginado
  lib/
    api.ts, friendlyError.ts, roleLabels.ts, sentry.ts, tenantModules.ts
    # + utilidades específicas por módulo (stock*, viajes*, combustible*, micCrt*, arca*, etc.)
  pages/
    HomePage.tsx             # decide SuperadminHomePage o TenantHomePage
    TenantHomePage.tsx       # monta TenantOwnerDashboard — este es el dashboard real
    SuperadminHomePage.tsx
    DashboardPage.tsx        # ⚠️ código huérfano, sin ruta en App.tsx — no es el dashboard activo, no editar pensando que sí
    ViajesPage.tsx / ViajeCreatePage.tsx / *SuperadminPage.tsx / *TenantPage.tsx
    ClientesPage.tsx, ChoferesPage.tsx, VehiculosPage.tsx, TransportistasPage.tsx,
    DestinatariosPage.tsx, DireccionesEntregaPage.tsx  # + Create/Edit por entidad
    Stock*Page.tsx           # panel, movimientos, ingresos, egresos, divisiones, productos, presentaciones, depósitos
    CombustiblePage.tsx / CombustibleTenantPage.tsx
    LiquidacionesTenantPage.tsx, ArcaConfigTenantPage.tsx, SuperadminArcaPage.tsx
    FacturacionPage.tsx / *SuperadminPage.tsx / *TenantPage.tsx
    CuentaCorrientePage.tsx / CuentaCorrienteSuperadminPage.tsx / CuentaCorrienteTenantPage.tsx  # superadmin = SOLO LECTURA (ver "Cuenta corriente")
    SuperadminEmpresasPage.tsx, SuperadminUsersPage.tsx, UsuariosTenantPage.tsx, BaseDeDatosPage.tsx
  types/
    api.ts, ownerDashboard.ts, combustibleDashboard.ts, micCrtDocumento.ts
  App.tsx
  main.tsx
```

### Convención de páginas por módulo

- `XPage.tsx`: orquestador que decide variante por rol/contexto.
- `XSuperadminPage.tsx`: vista global de plataforma.
- `XTenantPage.tsx`: vista para organización activa.

Este patrón evita condicionales gigantes y mejora reutilización.

---

## Ruteo y auth

- `main.tsx` monta `ClerkProvider`, `BrowserRouter` e inicialización de Sentry.
- Si falta `VITE_CLERK_PUBLISHABLE_KEY`, se muestra `MissingClerkConfig`.
- `App.tsx` define:
  - rutas públicas: `/sign-in/*`, `/sign-up/*`
  - rutas protegidas con `RequireAuth`
  - shell principal con navegación y `Outlet`

---

## Capa de datos (API)

- `src/lib/api.ts` centraliza `apiFetch` y `apiJson`.
- En desarrollo, el frontend apunta por defecto a `http://localhost:8080` si no existe `VITE_API_URL`.
- Todas las requests autenticadas deben usar token de Clerk (`Authorization: Bearer`).
- Las páginas no deberían usar `fetch` directo; deben pasar por la capa de `lib/api.ts`.

---

## Manejo de errores y observabilidad

- `friendlyError.ts` transforma errores técnicos a mensajes útiles por contexto de pantalla.
- `sentry.ts` inicializa monitoreo cuando existe `VITE_SENTRY_DSN`.
- Los mensajes de UI deben ser claros, accionables y sin filtrar detalles internos del backend.

---

## Sistema visual

- Colores y tipografías del manual de marca definidos en `src/index.css`.
- Usar tokens (`vialto-*`) en lugar de colores hardcodeados.
- Mantener consistencia visual entre vistas tenant y superadmin.
- **Esquinas rectas en todo el sistema (nov 2026)**: aspecto duro, de transporte y logística. En `index.css` (`@theme`) los radios de Tailwind (`--radius`, `--radius-sm` … `--radius-4xl`) están en 0, así que `rounded`, `rounded-lg`, `rounded-xl`, etc. no redondean nada. **`rounded-full` solo para lo que tiene que ser un círculo**: spinners (`animate-spin`), pulsos (`animate-ping`), puntitos de estado y la foto de perfil. Botones, badges, contadores, chips, switches, inputs y tarjetas: rectos (`rounded-none` si hace falta pisar un `rounded-full`). No agregar `rounded-[…]` ni `border-radius` a mano.

### Loader único: `CargandoVialto` (nov 2026)

**Regla global para toda carga, actual y futura.** Se muestra el logo de Vialto con el camión que entra por la ruta, descarga, carga y sigue hasta la flecha (`components/shared/VialtoTruckLoader.tsx`), con un **mensaje que dice qué se está cargando**: "Cargando viajes…", "Cargando el chofer…", "Emitiendo la factura en ARCA… No cierres esta ventana.". Nunca "Cargando…" o "Un momento…" a secas. Componente: `CargandoVialto` (`components/shared/CargandoVialto.tsx`):

- `variante="bloque"` (default): centrado donde va el contenido (página, sección, cuerpo de un modal). `chico` en modales y secciones angostas.
- `variante="modal"`: capa sobre todo el panel del modal que bloquea (panel `relative`). Es lo que usa `BloqueoModal`.
- `variante="pantalla"`: capa fija sobre toda la pantalla con difuminado blanco, dejando ver los skeletons detrás (cambio de período del dashboard).
- **Grillas**: `ListadoDatos` ya lo dibuja mientras `rows` es `null`; pasar `loadingMessage="Cargando <entidad>…"`. **Al cambiar un filtro, la página o el orden que se piden al servidor, el loader tiene que aparecer** (como en Viajes): o se pone `rows` en `null` antes del pedido, o se pasa `cargando={…}` con el estado del pedido en curso. Nunca `rows ?? []` (con `null` muestra "no hay datos" en vez del loader). Los filtros que se aplican en el navegador son instantáneos y no lo necesitan.
- **Quedan con texto chico, sin camión** (no se distingue a ese tamaño): textos de botones ("Cargando datos…", "Guardando…"), opciones/placeholder de selects y valores de una celda o campo suelto.

---

## Integración con arquitectura general de Vialto

- El frontend consume módulos del backend (viajes, clientes, choferes, vehículos, etc.) sin romper aislamiento por tenant.
- Clerk es fuente de verdad para sesión, organización y rol.
- La suscripción comercial es por módulos habilitados por empresa (sin planes fijos).
- Firestore (si se usa en futuros módulos de tiempo real) debe limitarse a casos de actualización en vivo; el resto continúa en flujo API sobre PostgreSQL vía backend.

---

## Variables de entorno (frontend)

```env
VITE_CLERK_PUBLISHABLE_KEY=
VITE_API_URL=
VITE_SENTRY_DSN=
VITE_SENTRY_TRACES_SAMPLE_RATE=0.1
```

---

## Columna de acciones de toda grilla: formato de Viajes (oct 2026)

**Regla global para toda tabla, actual y futura** (listados, sub-tablas, tablas de configuración y paneles del dashboard). Nada de botones de texto (`listadoTablaAccionClass`, pills "Ver producto", links "Ver viaje →"): las acciones van siempre con `AccionesFila` (`components/ui/AccionesFila.tsx`).

1. **Header "Acciones"** visible (no `sr-only`, no vacío), alineado a la derecha.
2. **Íconos**: 2 en desktop por defecto, 3 si la tabla tiene lugar (`maxIconos` / `rowActionsMaxIconos`). Si hay más acciones que íconos aparece la flecha con el desplegable del resto. En mobile, botón "Acciones" que abre el modal.
3. **"Ver …" primero**: la opción con `id: 'ver'` siempre va primera (ícono, desplegable y modal; `AccionesFila` la reordena sola). Las peligrosas (`danger`: Eliminar, Anular, Desactivar) siempre al final.
4. **Click en la fila**: con una sola acción la ejecuta directo; con varias abre el modal de acciones (`AccionesOpcionesSheet`) con las mismas opciones. Nunca "click en la fila = Ver" si hay otras acciones.

**Cómo implementarlo:**

- **Con `ListadoDatos`** (lo normal): pasar `rowActions={(row) => AccionOpcion[]}` — arma header, íconos, desplegable, modal y click en la fila. Opcionales: `rowActionsDestacadas` (ids a mostrar como ícono, en orden; default todas), `rowActionsMaxIconos`, `rowActionsSubtitle` (subtítulo del modal). No pasar `onRowClick` ni `renderActions` (`renderActions` está deprecado). Con tarjeta mobile propia, `renderMobileCard={(row, { acciones, onClick }) => <ListadoCard actions={acciones} onClick={onClick} … />}`.
- **Tabla armada a mano** (filas custom, sub-tablas, dashboard): `<CeldaAccionesFila options={…} />` como `<td>` (no propaga el click) + en el `<tr>` `onClick={() => clickFilaAcciones(opciones, abrirModal)}` (`lib/accionesFila.ts`) y `cursor-pointer`. Si hay más de una acción, controlar el modal con `open`/`onOpenChange` y un estado `accionesAbiertasId`. Si la misma fila se renderiza en tabla y en tarjeta mobile, solo la instancia de la tabla controla el modal (la de la tarjeta usa `open={false}` y solo lo abre), si no se abren dos modales.
- Cada opción: `{ id, label, icon (lucide), onClick, danger?, disabled?, description? }`. Links (`<Link>`) se pasan a `onClick: () => navigate(…)`. Acciones que eran componentes con estado propio se vuelven imperativas (ej. `useVerRemitoInterno` en vez de `ImprimirRemitoButton`).
- Ids estándar: `ver`, `editar`, `eliminar`, `desactivar`/`reactivar`.

### Patrón VER + modal read-only → EDITAR

La acción principal de cualquier listado es **"Ver"**: abre un modal en modo solo lectura (read-only). Dentro del modal hay un botón "Editar" que transiciona al formulario de edición.

**El botón dice "Ver" + la entidad (oct 2026)**: "Ver viaje", "Ver cliente", "Ver factura", "Ver vehículo", etc. — nunca "Ver" a secas. Aplica también al `label` de la opción `id: 'ver'` de `AccionesFila` (tooltip del ícono y desplegable). En Productos fuera de Stock se usa el label de la empresa: `Ver {singularFrase}`.

### Dos patrones según el tipo de edición

| Tipo de edición | Patrón |
|---|---|
| Edición en página separada (`/entidad/:id/editar`) | Crear `EntidadViewModal.tsx` con `editTo: string` (Link interno). |
| Edición en modal existente | Agregar `modo: 'view'` al modal; `onEdit?: () => void` que cambia al modo edit. |

### Estructura de un ViewModal

```tsx
// src/components/<dominio>/<Entidad>ViewModal.tsx
export function EntidadViewModal({ entidad, onClose, editTo }: {
  entidad: Entidad;
  onClose: () => void;
  editTo: string;   // URL de edición, incluye ?tenantId= en superadmin
}) {
  // Escape key → onClose
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-xl rounded border border-black/10 bg-white shadow-lg">
        {/* header: título + botón × */}
        {/* body: campos en grid grid-cols-2 usando patrón Campo */}
        {/* footer: botón Cerrar + Link/button Editar (bg-vialto-charcoal) */}
      </div>
    </div>
  );
}
```

### Campo helper (read-only)

```tsx
function Campo({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.08em] text-vialto-steel">{label}</p>
      <p className="mt-1 text-sm">{value ?? '—'}</p>
    </div>
  );
}
```

### Aplicación en páginas

```tsx
// Estado
const [viewingEntidad, setViewingEntidad] = useState<Entidad | null>(null);

// Acciones en la grilla (ListadoDatos)
rowActions={(e) => [
  { id: 'ver', label: 'Ver entidad', icon: Eye, onClick: () => setViewingEntidad(e) },
]}

// Modal al final del JSX
{viewingEntidad && (
  <EntidadViewModal
    entidad={viewingEntidad}
    onClose={() => setViewingEntidad(null)}
    editTo={`/entidades/${viewingEntidad.id}/editar`}
  />
)}
```

### Para modales con `modo: 'view'` (Productos)

```tsx
// Estado
| { mode: 'view'; producto: Producto }

// Acción en grilla
rowActions={(r) => [
  { id: 'ver', label: `Ver ${singularFrase}`, icon: Eye, onClick: () => setModal({ mode: 'view', producto: r }) },
]}

// Modal
{modal.mode === 'view' && (
  <ProductoModal
    modo="view"
    productoInicial={modal.producto}
    onEdit={() => setModal({ mode: 'edit', producto: modal.producto })}
    ...
  />
)}
```

---

## Conceptos de la factura (nov 2026)

Nueva y Editar factura tienen "Conceptos" (`FacturaConceptosEditor`, debajo de los viajes y antes de las observaciones), **con el mismo formato que los conceptos de liquidación** (`ConceptosLiquidacionLineasEditor`): una tarjeta por concepto con Concepto · Cantidad · Monto unitario · IVA (%) · Subtotal c/IVA y el tacho (`Trash2`) para quitar. Diferencias: el concepto es texto libre (sin catálogo) y **solo suman** (sin "Operación"). Importe = cantidad × unitario; el IVA arranca con el de la factura. Si se cambia algo del formato de un editor, cambiar el otro. Lógica en `lib/facturaConceptos.ts`:
- **Precarga desde los gastos del viaje**: al elegir viajes, `sincronizarConceptosConViajes` agrega un concepto por cada `otrosGastos` de los viajes nuevos (misma moneda que la factura; solo si el cliente es el principal del viaje, así un gasto no se factura dos veces) y saca los de los viajes quitados. Lo cargado o editado a mano se respeta. Un borrador que llega con viajes ya elegidos y `conceptos: undefined` (ej. "Facturar" desde Viajes) se precarga al abrir el modal.
- Las líneas (`defaultFacturaLineasFromDraft` / `defaultFacturaLineas`) agregan los conceptos al final: así salen en el panel de detalle, en los totales y en lo que se manda a ARCA. "Ver factura" los lista.
- Renglón a medio cargar = borde rojo + aviso en el pie; uno totalmente vacío se descarta al guardar. "+ Agregar concepto" no suma otro mientras haya uno sin completar: los marca y avisa (`onIncompletos`). Observaciones usa el mismo armado (título, renglones, tacho y "+ Agregar" abajo a la izquierda).
- **Cliente obligatorio en Nueva factura (nov 2026)**, como el transportista en Nueva liquidación: asterisco, `FaltaCampo` + borde rojo si se guarda sin él, y la sección de viajes aparece recién al elegirlo. El backend también lo exige (`createFactura`).
- Backend y la trampa del neto recalculado desde los viajes: `vialto-backend/CLAUDE.md`, "Conceptos de la factura además de los viajes".

## Badges de estado: ejes aditivos, nunca se reemplazan (Facturas, Liquidaciones, Viajes)

**Regla global para toda pantalla que muestre el estado de un comprobante o de un viaje.**

> **Cambio dic 2026 (QA para usuarios no digitales, aprobado): en la grilla de Facturas el estado es un solo badge.** Con la factura emitida (`facturado`) el badge de ciclo de vida se reemplaza por el de cobro: **POR COBRAR** (gris) / **VENCIDA** / **COBRADA** (verde lleno), solo en empresas que siguen el cobro (`seguimientoCobroFacturas(tenant)` de `lib/tenantModules.ts`: Cuenta corriente o "Marcar como cobrada"). Sin seguimiento de cobro dice **EMITIDA** y no hay VENCIDA, ni filtros rápidos "Sin cobrar"/"Vencidas", ni el bloque "Facturas vencidas" del dashboard. Los demás estados (BORRADOR, ESPERANDO AFIP, ERROR DE AFIP, ANULADO) quedan igual y `AmbienteTestBadge` sigue al lado. Ver `renderEstadoBadges` en `FacturacionTenantPage.tsx`. Lo de abajo sigue valiendo para modales de detalle, Liquidaciones y Viajes.
>
> **Columna "Etapa" de Viajes (dic 2026)**: íconos sin texto; los nombres van en el encabezado en lugar del título (`ViajesEtapaNombres`, `components/viajes/ViajesEtapaEncabezado.tsx`), alineados sobre cada ícono con el mismo `ETAPA_GAP_CLASS` en encabezado y celda. **Con embudo, a la derecha de los nombres** (`embudoAlFinal`, para no desalinearlos de los íconos; se había quitado el 9/12 y se repuso a pedido de un cliente): filtra por etapa, factura y liquidación combinadas (ej. Facturado + Sin liquidar), algo que los filtros rápidos no cubren; no volver a sacarlo. Viaje, Factura y Liquid. ordenan con click (flecha solo al pasar el mouse o debajo del nombre si está activa; sort fields `etapa`/`facturacion`/`liquidacion`). Precios y Pago no ordenan (se calculan en el momento).

Facturas y Liquidaciones separan el **ciclo de vida** del comprobante (`estado`: borrador / esperando AFIP / facturado o liquidado / error de AFIP / anulado) de otros ejes independientes, que se muestran como **badges adicionales al lado, sin reemplazar nunca** al badge de ciclo de vida:

- `cobrado` / `vencida` — solo Facturas (Liquidaciones no tiene noción de cobro separada del comprobante, por eso su `estado` sigue siendo un solo campo).
- `AmbienteTestBadge` ("Ambiente de pruebas") — cuando el comprobante se emitió en homologación.

El modelo de datos completo (por qué `estado` de Factura no incluye `cobrado`, cómo se calcula, y el sync de `Viaje.facturacionEstado`/`liquidacionEstado`) está documentado en `vialto-backend/CLAUDE.md`. Reglas prácticas de este lado:

- Los labels van siempre en **MAYÚSCULA**: `BORRADOR`, `ESPERANDO AFIP`, `FACTURADO`, `COBRADO`, `ERROR DE AFIP`, `ANULADO`, `VENCIDA`.
- El badge `ANULADO` lleva `line-through` y el mismo gris (`bg-gray-100 text-gray-500 border-gray-300/80`) en Facturas y Liquidaciones — no un color propio por pantalla.
- **Única excepción a "aditivos": `ANULADO` es estado final.** Con el comprobante anulado no se muestran `COBRADO` ni `VENCIDA` al lado (una factura anulada ya no tiene validez; lo cobrado se resuelve por nota de crédito/devolución, no por esa factura). `AmbienteTestBadge` sí se mantiene (dice en qué ambiente se emitió). Aplica a la grilla, a los modales de detalle y a **Cuenta corriente**: un movimiento de una factura anulada no debe mostrarse como cobrado/imputado vigente.
- Patrón de referencia a copiar (no reinventar un badge combinado): `renderEstadoBadges` en `FacturacionTenantPage.tsx` (grilla) y el header de `FacturaViewModal.tsx` / snapshot de `FacturaEditModal.tsx` — un `<span>` de ciclo de vida seguido de badges condicionales para `cobrado`/`vencida`/`AmbienteTestBadge`.
- `AmbienteTestBadge` (`components/liquidaciones/AmbienteTestBadge.tsx`) es compartido por Facturas y Liquidaciones y acepta `to?: string`:
  - **Sin `to`** → badge estático. Usar en snapshots por-comprobante (`factura.ambiente`, `liquidacion.ambiente`).
  - **Con `to="/configuracion?tab=ambiente"`** → se vuelve un `<Link>` clickeable. Usar solo en los banners de "ambiente actual del tenant" (ej. `arcaConfig?.ambiente` en los headers de página o antes de emitir), y solo en vistas de tenant — nunca en variantes `embeddedInSuperadmin`, que no tienen una ruta de configuración alcanzable para un tenant elegido.
- En la grilla de Viajes, los badges de facturación/liquidación (`ViajeFacturacionIndicador`/`ViajeLiquidacionIndicador`) son **de lectura únicamente**: el click, si ya hay factura/liquidación vinculada, abre directo su vista completa (`FacturaViewModal`/`LiquidacionViewModal`, fetch on click, sin modal intermedio); si no hay nada vinculado, muestra un modal de detalle liviano (`ViajeFacturacionDetalleModal`/`ViajeLiquidacionDetalleModal`) que informa el estado y, si el host pasa `onFacturar`/`onLiquidar` (oct 2026, la grilla de Viajes lo hace), ofrece **Facturar**/**Liquidar** para arrancar el comprobante de ese viaje — el mismo flujo que la acción de la fila (`facturarViaje`/`liquidarViaje`), con las mismas condiciones (no cancelado, pendiente de comprobante). Fuera de eso, no agregar ahí acciones sobre un comprobante existente (marcar como cobrada, emitir, anular) — esas viven únicamente en las pantallas de Facturas/Liquidaciones.
- **Grilla de Viajes embebida en superadmin: gatear por módulo con las variables `*Resuelto` (oct 2026).** En `ViajesTenantPage`, `hasLiquidaciones`/`hasLiquidoProductoArca` salen de `useCurrentTenant()` y con `platform` dan siempre `false` (es la org del superadmin, no la empresa elegida). Para decidir si se muestra una acción o un indicador usar `hasLiquidacionesResuelto`/`hasLiquidoProductoArcaResuelto`, que con `platform` leen `tenantModules` de la empresa elegida. Los modales que crean algo para esa empresa (ej. `CrearLiquidacionManualModal`) reciben `tenantId={platform ? tid : undefined}` + `rutasPlataforma={platform}`; sin esto crean el registro en la org del superadmin. Bug real (LSF Cargas): "Liquidar" no aparecía en el menú de acciones desde superadmin. Del mismo caso: un viaje con transportista y `liquidacionEstado = null` tampoco ofrece "Liquidar" en ninguna vista (`viajePendienteComprobanteTransportista` exige estado no nulo). Si vuelve a pasar, revisar los datos antes que el código.
- **"Marcar como cobrada" apagable por empresa (oct 2026)**: `Tenant.marcarCobradaHabilitada` (default `false`, switch en "Configuración por empresa" → General). Con `false`, `FacturacionTenantPage` no pasa `onMarcarCobrada` a `FacturaAccionesMenu`/`FacturaViewModal`, así que la acción se oculta (no se muestra deshabilitada). En `FacturaViewModal` el badge VENCIDA queda como badge fijo en vez de botón. También se ocultan el filtro rápido "Sin cobrar" y la opción COBRADA del filtro Estado.
- **Planes de Mantenimiento apagables por empresa (oct 2026)**: `Tenant.mantenimientoPlanesHabilitados` (default `true`, switch en "Configuración por empresa" → General, visible solo si la empresa tiene Mantenimiento). Leer siempre con `planesMantenimientoHabilitados(tenant)` (`lib/tenantModules.ts`). Con `false`, Mantenimiento queda solo con Órdenes de trabajo (sin barra de pestañas, sin asistente inicial, sin Vencimientos ni Planes), la OT no muestra "Planes que cumple" (una OT vieja que ya tenía planes los sigue mostrando y conservando) y los bloques de Mantenimiento del dashboard no están disponibles. Historial del vehículo y "Editar km" siguen igual.
- **Seguimiento de valorización apagable por empresa (nov 2026)**: campo `valorizacion` de Viajes en "Campos visibles" (`defaultVisible: false` en `field-catalog.ts`, apagado para toda empresa nueva). Con el campo visible, la grilla (columna Etapa) y el detalle del viaje (fila Etapa) muestran `ViajeValorizacionIndicador`: icono `BadgeDollarSign` sin texto, verde si está valorizado y gris si falta algún monto; tooltip "Valorizado" / "No valorizado" (+ qué falta). No se muestra en viajes cancelados. **Solo es visual**: los bloqueos por viaje sin montos (finalizar en `ViajeEtapaSelectorPopover`, facturar/liquidar en `useViajeEditor`, y lo que valida el backend) siguen igual con el indicador oculto.
- Para "ver" el PDF de un comprobante generado on-demand (CVLP y su Nota de Crédito/Débito de anulación, que no tienen URL persistida como sí tiene `Factura.comprobanteUrl`/`notaCreditoUrl`), el patrón es abrir una pestaña en blanco de forma **síncrona** en el click (`window.open('', '_blank')`) y recién después, cuando llega el blob, setear `location.href` — evita que el bloqueador de pop-ups del navegador corte la apertura por venir de un `await`. Ver `verPdf`/`verPdfAnulacion` en `LiquidacionesTenantPage.tsx` y su equivalente en `ViajeLiquidacionIndicador.tsx`.
- **Factura emitida en ARCA y su nota de crédito: siempre el PDF generado en el momento (oct 2026)**, con `verPdfFacturaArca` (`lib/facturaPdfArca.ts`), no `comprobanteUrl`/`notaCreditoUrl`. Esos archivos se guardan al emitir/anular, cada uno con el diseño vigente en ese momento, y la factura y su NC podían verse distintas. Lo usan `FacturaViewModal`, la grilla de Facturas (`verComprobante`/`verNotaCredito`), el detalle de viaje y `AnularFacturaModal`. Las facturas manuales (sin CAE) siguen abriendo el adjunto.
- **"Descargar" al lado de cada "Ver" de un comprobante de ARCA (oct 2026, pedido NyM)**: "Ver" abre una URL `blob:` y el visor del navegador la descarga con un nombre al azar (el UUID del blob). Para bajarlo con su nombre ("Factura B 00002-00001532.pdf", "Nota de Crédito A …", "Nota de Débito B …", "Liquido Producto A …"), `descargarPdfFacturaArca` (`lib/facturaPdfArca.ts`) y `descargarPdfLiquidacionArca` (`lib/liquidacionPdfArca.ts`) leen el `Content-Disposition` del backend (`descargarRespuesta`/`filenameFromContentDisposition` de `lib/downloadFilename.ts`, que prefiere `filename*` por los acentos). El nombre lo arma solo el backend (`shared/util/nombre-archivo-comprobante.util.ts`): no armarlo en el front. En la grilla es una acción del desplegable ("Descargar comprobante" / "Descargar Nota de Crédito" / "Descargar anulación"); en `FacturaViewModal`/`LiquidacionViewModal`, `BotonDescargarPdf` (ícono) al lado de su "Ver". Un comprobante nuevo de ARCA que se pueda ver lleva también su "Descargar".

---

## Controles incompatibles con el estado del tenant/registro: advertir, no ocultar

**Regla global para cualquier control cuyo valor puede volverse inválido según un módulo del tenant o un estado del registro que cambia con el tiempo.**

Cuando un control (checkbox, campo) es incompatible con cierto estado (ej. un módulo que el tenant no tenía al crear el registro y adquirió después), **no lo ocultes condicionalmente** — el registro puede haber quedado con ese control en un valor "inválido" antes del cambio de estado, y ocultarlo le quita al usuario la única forma de corregirlo desde la UI. En su lugar: dejalo siempre visible y editable, y mostrá una advertencia corta (`<p className="text-xs text-amber-800/90">`) explicando la incompatibilidad. El backend es siempre la fuente de verdad del bloqueo real (rechaza la operación inválida con un mensaje claro); el frontend solo informa, nunca decide ocultando.

Ejemplo real (histórico, la situación concreta ya no aplica pero el patrón sigue vigente): el campo "IVA incluido" del precio transportista (`ViajeCreatePage.tsx`/`ViajeEditModal.tsx`) tuvo una v1 tipo checkbox que la UI ocultaba para tenants con `integracion-arca`, lo que dejaba sin forma de destildarlo a un viaje viejo cuyo tenant adoptó ARCA después de crearlo — se corrigió mostrándolo siempre + una advertencia condicional. Esa v1 (exclusión mutua con Liquidación ARCA) después se rediseñó a un % que se suma en efectivo por encima del precio neto (ver `vialto-backend/CLAUDE.md`, sección "`precioTransportistaExterno` con % de IVA a sumar en efectivo"), así que hoy el campo ya no tiene ninguna incompatibilidad que advertir — pero el principio general ("advertir, no ocultar", nunca dejar un control sin forma de corregirse a sí mismo) sigue siendo la regla a aplicar la próxima vez que aparezca un caso así. Ese mismo caso también ilustra otro patrón reusable: **lock parcial** — el campo no se bloquea por todos los ejes fiscales del registro, solo por el que realmente lo vuelve inconsistente (no asumir que todo campo relacionado a un módulo opcional debe seguir el mismo lock que el resto de los campos fiscales del formulario).

**Excepción a propósito — puntos de entrada a una función, no campos con un valor propio (sep 2026):** esta regla es para controles que *guardan un valor* que puede quedar inválido. No aplica a un botón que dispara una función que el tenant directamente no usa. `ExportarViajeModal.tsx`: el botón "NOMINA" (emite el documento PAUT) se oculta por completo — no se muestra deshabilitado con aviso — cuando el tenant tiene oculto el campo `paut` en su configuración de campos de Transportistas (`isHiddenAnywhere("paut")`, vía `useFieldConfig`), exactamente igual que ya se ocultaba por completo para viajes de flota propia (`permitePaut = !viajeUsaFlotaPropia(viaje) && !isHiddenAnywhere("paut")`). El campo oculto es una señal de que la empresa no trabaja con PAUT, no un dato que pueda quedar en un valor inconsistente a corregir — por eso ocultar el botón es correcto acá, no una violación de la regla de arriba.

---

## Campos de formulario: obligatorios y opcionales

**Regla global para todos los formularios actuales y futuros.**

- Los campos **obligatorios** muestran un asterisco rojo al final de la etiqueta: `<span className="text-red-500">*</span>`
- Los campos **opcionales** no llevan ninguna indicación. Nunca escribir "(opcional)", "— opcional" ni ninguna variante.

### Patrón correcto

```tsx
// Obligatorio
<span className={labelClass}>Nombre <span className="text-red-500">*</span></span>

// Opcional
<span className={labelClass}>Observaciones</span>
```

### Componentes que ya manejan esto automáticamente

- `CrudFieldLabel` (en `src/components/crud/CrudFields.tsx`): recibe prop `required` y agrega el asterisco rojo.
- `Field` en `MicCrtExportModal.tsx`: detecta si el string `label` termina en `*` (con espacio previo) y renderiza el asterisco en rojo.

### `CrudInput`/`CrudSelect` no llevan `w-full` propio — ojo al anidarlos fuera de un grid directo (sep 2026)

`baseClassName` de `CrudInput`/`CrudSelect` (`src/components/crud/CrudFields.tsx`) no incluye `w-full`. Funciona igual en el caso normal (`<label className="grid gap-1.5"><input .../></label>`) porque, como hijo **directo** de un contenedor `grid`, el input se estira solo al ancho de la columna (comportamiento default de CSS Grid, `justify-items: stretch`) — no hace falta la clase. Pero si el input queda anidado dentro de un `flex` intermedio (un componente compuesto como `TelefonoInput.tsx`, que envuelve `CrudSelect` + `CrudInput` en `flex flex-col sm:flex-row`), ese stretch automático de grid ya no llega — un `<input>` sin `width:100%` explícito vuelve a su ancho intrínseco de navegador (~200px) aunque su contenedor sea ancho. Bug real: el campo de teléfono en el alta/edición de Transportista quedaba angosto y desalineado del resto del formulario. Al construir un componente compuesto sobre `CrudInput`/`CrudSelect` que no sea hijo directo de un `grid`, pasar `className="w-full"` explícito (y `w-full` también al contenedor raíz del componente, no asumir que lo hereda).

---

## Selects: opciones en orden alfabético (oct 2026)

**Regla global para todos los selects actuales y futuros** (nativos, `CrudSelect`, con buscador).

- Las opciones van **A→Z**, con `lib/ordenAlfabetico.ts`: `ordenarAlfabetico(items, (x) => x.nombre)` para listas y `compararAlfabetico` como comparador de `.sort()`. Nunca `.sort()` pelado: ordena por código de carácter ("Álvarez" y las minúsculas quedan al final).
- El helper ignora mayúsculas/acentos, compara números como números ("Camión 2" < "Camión 10") y manda "Otro/Otra" al final.
- La opción fija de arriba ("Todos", "Elegí…", "Sin asignar") queda primera: se renderiza aparte, no pasa por el orden.
- `SearchableSelect`, `SearchableEntitySelect` (y todo lo que se arma sobre él: `MaestroSearchSelects`, `PaisSearchSelect`, `TallerSelect`, stock) y `ProductoSearchableSelect` ya ordenan solos — no hace falta ordenar antes de pasarles los ítems.
- Constantes fijas (`SERVICE_STATIONS`, `PAISES_SOPORTADOS`, tipos de vehículo, condición IVA, roles, tipos de bulto MIC…) se escriben ya ordenadas en su definición. Si se agrega un valor, insertarlo en su lugar alfabético.
- **Excepciones (orden lógico, no alfabético):** etapas/estados de un circuito (viajes, facturación, liquidación, vencimientos, suscripción), alícuotas de IVA, signo de concepto, tamaños de página, pares Sí/No · Activos/Inactivos · Origen/Destino · Carga/Descarga, pagos a imputar (por fecha), lotes (FEFO) y el autocompletado de ciudades (relevancia del buscador externo).

---

## Validación de formularios: errores por campo

**Regla global para todos los formularios actuales y futuros.**

> **Estándar para formularios nuevos (nov 2026):** campos obligatorios vacíos con borde rojo + "Falta completar" sutil debajo + un solo aviso rojo que zumba en el pie. Ver "Campos obligatorios que faltan" más abajo. Lo que sigue (`CrudFieldError` / `CrudFormErrorAlert`) es el patrón viejo de páginas CRUD: al tocar una de esas pantallas, pasarla al estándar nuevo.

Cuando el usuario intenta enviar un formulario con campos inválidos:

- El borde del input afectado se marca en rojo (`border-red-400`).
- Debajo de ese input se muestra el mensaje de error con `<CrudFieldError>`.
- Los errores de validación (campos vacíos, formato incorrecto) son por campo.
- Los errores de API/servidor se muestran globalmente con `<CrudFormErrorAlert>`.

### Patrón correcto en páginas CRUD

```tsx
// Estado
const [error, setError] = useState<string | null>(null);         // error API
const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

// En onSubmit
const errs: Record<string, string> = {};
if (!nombre.trim()) errs.nombre = 'Ingresá el nombre.';
if (Object.keys(errs).length > 0) { setFieldErrors(errs); return; }
setFieldErrors({});
// …llamada API…
```

```tsx
// En JSX
<label className="grid gap-1.5">
  <CrudFieldLabel required>Nombre</CrudFieldLabel>
  <CrudInput
    value={nombre}
    error={fieldErrors.nombre}
    onChange={(e) => setNombre(e.target.value)}
  />
  <CrudFieldError message={fieldErrors.nombre} />
</label>
<CrudFormErrorAlert message={error} />
```

### Componentes disponibles

- `CrudFieldError` (`src/components/crud/CrudFieldError.tsx`): mensaje de error por campo. Usa `text-xs font-medium text-red-600`.
- `CrudInput` y `CrudSelect` (`src/components/crud/CrudFields.tsx`): reciben prop `error?: string` que agrega `border-red-400` automáticamente.
- `CrudFormErrorAlert` (`src/components/crud/CrudFormErrorAlert.tsx`): solo para errores de servidor/API.

### Errores en modales: aviso rojo en el pie que zumba (oct 2026)

**En modales la regla de arriba cambia** (lo de `CrudFieldError`/`CrudFormErrorAlert` sigue valiendo para páginas):

- El input con error sigue con `border-red-400`.
- **El texto del error no va debajo del input ni en una alerta del cuerpo**: va en el pie, a la izquierda de los botones, con `ErrorPieModal` (`components/shared/ErrorPieModal.tsx`). Es el mismo aviso rojo de `AvisoFaltantesEmision`, y zumba (`useZumbidoAviso`) cada vez que aparece o cambia.
- Junta validación y servidor: `<ErrorPieModal error={error} fieldErrors={fieldErrors} />`. Con varios errores muestra el primero + "(y N errores más)". Un error de infraestructura de AFIP se muestra con `MSG_AFIP_INFRA`.
- El pie tiene que ser `flex flex-wrap items-center` (el pie de `ViewModalShell` ya lo es).
- `fieldErrors` tiene que ser un objeto estable (estado o `useMemo`), nunca un literal armado en el render: el zumbido se dispara cuando cambia la referencia. Si se juntan varios estados (ej. `ViajeEditModal`, `OrdenTrabajoModal`), armarlos con `useMemo`.
- Para que zumbe aunque el mensaje sea el mismo, la validación tiene que crear un objeto nuevo en cada intento (`setFieldErrors(errs)`). Para un error de texto: `setError(null)` y en el próximo frame `setError(msg)` (ver `notifyError` en `FacturaCreateModal`).
- Componentes compartidos con páginas que muestran el error debajo del campo (`ViajeFechaHoraFields`, `ViajeClientesFieldset`) aceptan `ocultarTextoError` para usarlos dentro de un modal.
- **Quedan afuera a propósito**: avisos de estado que no son el error de una acción (CUIT rechazado por el padrón, campos ocultos, cámara sin permiso en `TomarFotoRemitoModal`), el panel interactivo de faltantes de `MicCrtExportModal`, y las validaciones en vivo de `CargaCombustibleCreateModal` (monto vs litros×precio y km), que cambian mientras se escribe y harían zumbar en cada tecla.

```tsx
<input className={`${I} ${fieldErrors.nombre ? 'border-red-400' : 'border-black/15'}`} />
…
<div className="flex flex-wrap items-center justify-end gap-2 border-t border-black/10 px-5 py-4">
  <ErrorPieModal error={error} fieldErrors={fieldErrors} />
  <button …>Cancelar</button>
  <button …>Guardar</button>
</div>
```

### Campos obligatorios que faltan: borde rojo + "Falta completar" + aviso que zumba (nov 2026)

**Regla global para todo formulario nuevo o que se toque** (páginas, asistentes por pasos y modales). Implementación de referencia: el alta de viaje (`ViajeCreatePage` + `components/viajes/steps/*`).

Al tocar Continuar / Guardar / Agregar con obligatorios vacíos:

1. **El campo** queda con borde rojo y debajo un texto chico y suave: **"Falta completar"**.
   - Borde: `conBordeError(clase, falta)` (`lib/bordeError.ts`). Saca el `border-black/NN` de la clase base y suma `border-red-400`; nunca concatenar `border-red-400` a mano (con dos colores de borde gana el que esté último en el CSS).
   - Texto: `<FaltaCampo show={falta} />` (`components/shared/FaltaCampo.tsx`). Acepta `texto` para otro error del mismo campo (ej. "La fecha de descarga no puede ser anterior…"). No usar `CrudFieldError` (es más fuerte de lo que pide este estándar).
2. **Un solo aviso abajo**, a la izquierda de los botones: `<ErrorPieModal error={error} />` en un contenedor `flex flex-wrap items-center justify-end gap-3`. Mensaje corto: **"Completá los campos marcados en rojo."**. No listar lo que falta (ya está marcado en cada campo) ni repetir el error dentro de una tarjeta o sección.
3. **Que zumbe en cada intento**, aunque el mensaje sea el mismo: el setter vacía y vuelve a poner el error en el próximo frame.

   ```ts
   const [error, setErrorEstado] = useState<string | null>(null);
   const setError = useCallback((msg: string | null) => {
     setErrorEstado(null);
     if (msg) requestAnimationFrame(() => setErrorEstado(msg));
   }, []);
   ```

4. **En vivo**: los faltantes se calculan siempre desde el estado, y se muestran solo después del primer intento fallido (un flag `marcarFaltantes`). Al completar un campo deja de estar rojo sin esperar otro click. Cuando ya no falta nada en lo que se está viendo, se apagan el flag y el aviso del pie (un `useEffect`). En un asistente por pasos, mirar solo el paso actual.
5. **Solo los obligatorios**, y con la misma regla que el backend (DTO / service). Ese es el criterio: no inventar obligatorios en el front. Llevan el asterisco rojo en el label. Ejemplo (viaje): cliente siempre; origen, destino y cobro solo en el cliente principal; carga opcional.
6. **Bloquear acciones que sumarían más cosas a medias.** Ej. "+ Agregar cliente" no agrega otra tarjeta si las que están tienen obligatorios vacíos: marca y avisa igual que Continuar.
7. **Al enviar el formulario completo** (último paso), volver a chequear todos los pasos y saltar al primero que tenga faltantes (`setStep(n)`).
8. **Sin validación nativa del navegador**: el `<form>` lleva `noValidate`. Si algún input tiene `required`, el navegador frena el envío con su globo "Completá este campo" antes de que corra esta validación, y se ve distinto al resto.

Validaciones que no son "campo vacío" (formato, duplicados, reglas de negocio, error de API) siguen yendo por el aviso del pie con su propio mensaje; si se refieren a un campo, también lo marcan con `conBordeError` + `FaltaCampo texto=…`.

Para listas (destinos, cargas, vehículos), el componente recibe `error` / `errorPrimerDestino` y marca la primera fila vacía (o el botón "+ Agregar" si no hay ninguna). Ver `ViajeDestinosLista`, `ViajeProductosLista` y `ViajeVehiculosLista`.

### Click afuera nunca cierra un modal (oct 2026)

**Regla global para todos los modales**, también los de solo lectura y las confirmaciones: el overlay no tiene `onClick`/`onMouseDown` de cierre. Se cierran solo con ×, los botones del pie (Cancelar/Cerrar) o Escape. `ViewModalShell` ya no acepta `onOverlayClick`. **Excepción**: menús y hojas de opciones (`AccionesOpcionesSheet`, `SelectorOpcionesSheet`, `ListadoFiltrosSheet`, menús de ordenamiento, el panel mobile de `SearchableEntitySelect`) y `VisorFotos` sí cierran al tocar afuera.

### Modales con formulario: confirmar antes de descartar (oct 2026)

**Regla global para todo modal donde se carga algo** (alta/edición, anulación con motivo, adjuntos, MIC/CRT…). Hook único: `useConfirmarDescarte(onClose, activo?)` (`hooks/useConfirmarDescarte.tsx`).

- **×, Cancelar y Escape** llaman a `solicitarCierre`: si el usuario cargó algo, aparece "¿Descartar lo cargado?" (Seguir editando / Descartar y cerrar); si no tocó nada, cierra directo.
- **El click afuera no hace nada**: ni cierra ni pregunta. Sacar el `onClick` del overlay (o el `<button>` de fondo).
- Renderizar `{dialogo}` dentro del overlay del modal, **sin portal**, para que quede en la misma capa (la grilla de Viajes mete sus modales en un contenedor `zIndex: 9999`).
- Con `ViewModalShell`: `onClose={descarte.solicitarCierre} descarte={descarte}` (dibuja el diálogo). El "Cancelar" del footer también va con `solicitarCierre`.
- Cerrar tras guardar con éxito sigue usando `onClose` directo. Si el modal queda abierto después de guardar (factura/liquidación "autorizada", borrador MIC/CRT), llamar `marcarGuardado()`.
- Modal montado aunque esté cerrado (prop `open`): pasar `activo = open`; cada apertura arranca sin cambios. Modo "ver" + "editar" en el mismo componente: `activo = modo !== 'view'`, y en modo editar **Cancelar / × / Escape cierran el modal entero** (con la confirmación si hubo cambios), no vuelven al modo "ver" (ej. `MovimientoCcDetalleModal` de Cuenta corriente). **Ojo con los botones del pie**: si "Editar" (`type="button"`) y "Guardar" (`type="submit"`) quedan en la misma posición, React reutiliza el mismo `<button>` al cambiar de modo dentro del click y el navegador envía el formulario apenas se abre la edición (se guarda solo y se cierra). Darle una `key` distinta a cada botón del pie.
- **Cómo sabe que hubo cambios** (`lib/descarteModal.ts`): pila de modales con guardia; mientras haya alguno, se escuchan `input`/`change` en el documento y se marca el de arriba. No hay que calcular el "dirty" a mano.
  - Controles custom que eligen con click (sin evento nativo) llaman `marcarModalModificado()` al elegir. Ya lo hacen `SearchableSelect`, `SearchableEntitySelect`, `ProductoSearchableSelect`, `ComprobanteAdjuntoField` y el select de `CargaCombustibleCreateModal`. Un control custom nuevo tiene que hacer lo mismo.
  - **Listas dinámicas**: los botones "+ Agregar …" / "Quitar" de filas (líneas, tramos, gastos…) son solo un click, sin `input`/`change`, así que también llaman `marcarModalModificado()`. Ya lo hacen `FacturaLineasEditor` y `FacturaTramosEditor`. Sin esto, agregar o quitar una fila y cerrar no pide confirmación.
  - Inputs que no son dato (buscador de un select) llevan `data-descarte-ignorar`.
  - Alta rápida anidada que completa un campo del modal padre (cliente/transportista/chofer/país desde `ViajeEditModal`, presentación desde `ProductoModal`): en su `onSaved` llamar `marcarModificado()` del padre.
- Con un modal anidado abierto (datos fiscales, alta rápida, confirmar emisión), el Escape del padre se desactiva para que cierre solo el de arriba. `ConfirmDialog` corta el Escape en captura (`stopImmediatePropagation`).
- **Sin confirmación a propósito** (no hay nada que perder; igual no cierran con click afuera): modales de solo lectura (`*ViewModal`), confirmaciones sí/no, filtros/orden/selectores tipo sheet, opciones de exportación (`ExcelExportModal`, `ExportarEstadoCuentaModal`, `ExportarViajeModal`), período del dashboard, `FacturarSelectorMultiClienteModal`, `TomarFotoRemitoModal`.

---

## CUIT de Cliente/Transportista: validación contra ARCA (`useArcaPadron`)

Todo formulario que cargue el CUIT de un Cliente o Transportista (hoy: `ClienteCreatePage`, `ClienteEditPage`, `TransportistaCreatePage`, `TransportistaEditPage`, `ClienteModal`, `TransportistaModal`) usa `hooks/useArcaPadron.ts` + `components/shared/ArcaPadronStatus.tsx`. No depende del módulo ARCA del tenant (el backend usa un certificado de plataforma, ver `core/padron` en el CLAUDE.md del backend) — nunca gatear por módulo ARCA.

- **Opt-in por empresa, un solo switch general, deshabilitado por defecto**: `Tenant.validacionCuitArcaHabilitada`, que el superadmin prende en "Campos por empresa" → pestaña **General**. Los formularios lo leen del tenant efectivo que ya devuelve `useTenantPaisFijo` (`tenant`, propio u override de superadmin — sin fetch extra) y pasan `habilitado: tenant?.validacionCuitArcaHabilitada === true` al hook. Mientras el tenant no cargó cuenta como deshabilitado. Con `habilitado: false` el hook no consulta y `ArcaPadronStatus` no renderiza nada; la validación local del dígito verificador (`validarIdFiscal`) sigue corriendo igual para todas las empresas.

- Solo corre con país `AR` y CUIT con dígito verificador válido. Se dispara en el `onBlur` del input de CUIT si el CUIT cambió; en edición se pasa `cuitInicial` para no consultar al abrir la pantalla (sin botón manual: solo se consulta al cambiar el CUIT).
- **Autocompletado en segundo plano, sin confirmación (oct 2026)**: si ARCA devuelve `activo`/`con_observaciones`, pisa razón social, domicilio y condición IVA aunque ya tuvieran datos (ya no existe "Usar datos de ARCA"). El nombre se completa exactamente como figura en ARCA.
- **`ArcaPadronStatus` solo muestra errores y advertencias**: no hay spinner "Consultando ARCA…" ni recuadro verde de "CUIT validado". Se ve: error de conexión (+ reintentar), `no_encontrado`/`inactivo` (rojo) y `con_observaciones` (ámbar).
- **Registro ya guardado en "Nueva factura" / "Nueva liquidación" (`useValidacionPadronRegistro`, oct 2026)**: si ARCA difiere, el backend actualiza razón social / condición IVA / domicilio solo (nunca el CUIT) y el hook llama `onActualizado` → la pantalla aplica `aplicarCambiosPadronCliente`/`aplicarCambiosPadronTransportista` al estado local. Aviso **sutil**, no modal: el bloque del receptor (`ParteFacturaResumen resaltado`) parpadea dos veces (`animate-dato-actualizado` en `index.css`) y `PadronValidacionEstado` muestra el mismo tilde verde que "validado" con "Validado con ARCA · Ver datos" (qué campos cambiaron, en el tooltip). "Ver datos" abre `DatosFiscalesFaltantesModal` con `actualizadoDesdeArca`; si el usuario guarda con el mismo CUIT se llama `confirmar()` (respeta su edición), si cambió el CUIT, `revalidar()`. El modal solo se abre solo por datos faltantes o CUIT rechazado.
- Pasar `domicilio`/`condicionIva` solo si el campo está visible (`useFieldConfig`); omitirlos si el form no los tiene.
- **Nunca bloquea el guardado**: `inactivo`/`no_encontrado` muestran aviso rojo; error de conexión muestra "No se pudo validar" + reintentar. El único bloqueo es el dígito verificador, que vive en `validarIdFiscal` (`lib/ciudades/paises.ts`).

---

## Dashboard del tenant: bloques configurables desde superadmin (nov 2026)

**El inicio de la empresa es una sola página, sin pestañas por módulo.** Reemplaza al esquema anterior (una pestaña por módulo y sub-pestañas en Financiero/Combustible). Muestra los bloques elegidos, en ese orden: `Tenant.dashboardBloques` (`String[]`, `[]` = set recomendado). El switch `dashboardHabilitado` sigue solo en superadmin (ficha de la empresa → **Dashboard**, `ConfigDashboardTab`).

**Editor visual compartido (`components/tenant/DashboardEditor.tsx`, nov 2026)**: uno solo por empresa (no por usuario). Lo usan el **admin de la empresa** desde su Inicio (botón "Personalizar panel", solo `isOrgAdmin`; guarda con `PATCH /api/tenants/:orgId/dashboard-bloques`, roles superadmin/org:admin + `OwnTenantOrAdminGuard`, y refresca la key SWR de `useCurrentTenant`) y el **superadmin** en `ConfigDashboardTab` (mismo componente, con `BloqueVistaPrevia` en vez de datos reales, guarda vía PATCH general). Gana lo último que se guarda.
- Arrastrar para ordenar (`@dnd-kit`: mouse, touch con pulsación corta y teclado), ✕ para quitar (queda al menos uno), panel lateral "Agregar bloques" con buscador y fichas por tipo (ícono, ayuda, módulo, tamaño). Barra de edición pegada arriba con Recomendado / Cancelar / Guardar.
- Controlado: el orden en edición vive en el padre. En Inicio está en `TenantOwnerDashboard` (`edicion`), así `fuentesDeBloques` pide los datos de un bloque recién agregado y se ve con datos reales mientras se edita (contenido sin clicks).
- El orden que se edita y se guarda es el **visual** (`ordenVisualDashboard` = `filasDashboard(...).flat()`), así lo que se ve al soltar es lo que queda. Guardar con `bloquesParaGuardar(tenant, orden)`: `[]` si quedó igual al recomendado, y conserva al final los guardados de módulos que la empresa ya no tiene.
- Celdas de la grilla con `clasesCeldaDashboard(id, span)` e íconos con `iconoBloque(id)` (`lib/dashboardBloques.ts`), en vista y en edición.

- **Catálogo único**: `lib/dashboardBloques.ts` (`DASHBOARD_BLOQUES`), espejo de `DASHBOARD_BLOQUES` del backend (`update-tenant.dto.ts`, valida el PATCH). Cada bloque tiene `tipo` (`tarjeta` · `pendientes` · `analisis`), `fuente` (de qué endpoint salen sus datos), `disponible(tenant)` (módulo que lo alimenta) y `recomendado(tenant)`.
- **Qué ve la empresa**: siempre con `bloquesEfectivos(tenant)`: los guardados que siguen disponibles, en su orden; sin configuración guardada (o si ninguno sigue disponible) el set recomendado (tarjetas + pendientes de sus módulos; los de análisis nunca son recomendados). Un bloque de un módulo dado de baja no se muestra pero queda guardado (vuelve si se recontrata).
- **Layout** (`TenantOwnerDashboard`, nov 2026): título y selector de período arriba; abajo **una sola grilla de 4 columnas** armada por `filasDashboard` (`lib/dashboardBloques.ts`): tarjeta = 1 columna, pendientes = 2, análisis y alertas de combustible = 4 (`bloqueAnchoCompleto`). Cada fila se completa con los primeros bloques que entran (aunque estén más adelante en el orden elegido) y, si sobra lugar, el último se estira: no quedan huecos ni una tarjeta sola en una fila entera (menos scroll vertical). Los bloques de una fila se estiran al mismo alto. En mobile, 2 columnas: tarjetas de a dos (las de ARS + USD enteras) y el resto a todo el ancho.
- **Datos**: cada fuente se pide solo si algún bloque elegido la usa (`fuentesDeBloques`): `resumen` (`useTenantOwnerDashboard`, siempre), `financiero`/`combustible`/`cuentaCorriente` (`hooks/useDashboardFuentes.ts`), `mantenimiento` (`useMantenimientoDashboard`). Rango del período: `periodoAFechas` (`lib/dashboardPeriodo.ts`), no volver a copiarlo por componente.
- **Dibujo**: un `case` por bloque en `components/tenant/DashboardBloque.tsx`. Tarjetas con `MetricCard`; pendientes con `DashboardPendientes` (de a 5 filas por página + "Ver todo →", acciones de fila estándar). Encabezado de pendientes (`DashboardPendientesMarco`): ícono del catálogo (`def.icono`) + título + cantidad en badge de color (`tono` "alerta" rojo = vencido/pérdida, "aviso" ámbar = por hacer) y, si hay plata, `montos={{ ARS, USD }}` + `etiquetaMontos` en una franja con el monto grande; nunca montos como texto chico "$ X · USD Y". **Toda tabla del dashboard ordena con click en el título de sus columnas y pagina de a 5**: `useTablaDashboard(items, { campo: { valor, tipo } })` (`hooks/`, ordena la lista entera y después pagina; vuelve a la página 1 al cambiar el orden) + `TituloOrdenable` en cada `<th>` + `PaginacionCompacta` debajo. El hook va antes de cualquier `return` temprano. En `DashboardPendientes`, cada fila pasa `orden` (un valor por columna, sin formato: fecha ISO, monto numérico) y `columnas` lleva el `tipo`; análisis reusan los paneles de `FinancieroDashboardPanels`/`CombustibleDashboardPanels`/`TableroCuentaCorriente`.
- **Sin "Resumen de alertas"** (nov 2026, a pedido): el botón/panel del encabezado se sacó; lo pendiente se ve en los bloques de Pendientes y en la campana.
- **Links viejos** `/?combustibleTab=alertas` y `/?financieroTab=alertas` (notificaciones del backend): muestran y scrollean al bloque `pendientes-combustible` / `pendientes-margen-bajo` aunque la empresa no lo tenga elegido.

### Dashboard deshabilitable por empresa (oct 2026)

`Tenant.dashboardHabilitado` (default `true`) se apaga desde superadmin (ficha de la empresa → Dashboard). Con `false`, `HomePage.tsx` redirige `/` a `primeraRutaModulo()` de `lib/tenantHome.ts` (primer módulo contratado en el **mismo orden que el menú lateral**, según rol) y `AppShell.tsx` oculta el ítem "Inicio". **Si se agrega un módulo nuevo al menú lateral, sumarlo también a `primeraRutaModulo` en la misma posición.**

### Al sumar un bloque nuevo al dashboard

1. Agregarlo a `DASHBOARD_BLOQUES` en `lib/dashboardBloques.ts` (label, `ayuda` corta para el "?" de superadmin, tipo, fuente, `disponible` y, si corresponde, `recomendado`) y al `DASHBOARD_BLOQUES` del backend con el mismo id.
2. Dibujarlo en el `switch` de `DashboardBloque.tsx`. Si necesita un endpoint nuevo, sumar una `fuente` y su hook en `useDashboardFuentes.ts` (que se pida solo cuando se usa).
3. Un bloque nuevo no aparece solo en las empresas con configuración propia: el superadmin lo agrega. Si es recomendado, sí aparece en las que usan el set recomendado.

---

## Superadmin: ficha de la empresa y cómo sumar una opción (nov 2026)

**Empresas y "Configuración por empresa" son una sola sección**: `/superadmin/empresas` es el listado y `/superadmin/empresas/:orgId` (`pages/SuperadminEmpresaPage.tsx`) es la ficha, con menú lateral (mismo estilo que Base de datos, `ConfigSeccionesNav`) y la sección en `?seccion=`: Datos de la empresa · General · Módulos contratados · una por módulo (Viajes, Clientes, Liquidaciones…) · Templates de importación. Las referencias a "Configuración por empresa → General / pestaña X" en este archivo y en el backend apuntan a esas secciones. "Editar empresa" ya no existe: datos, módulos y eliminar viven en la ficha (**la suscripción —estado, renovación, máx. usuarios— y "Habilitar/Deshabilitar empresa" se eliminaron en nov 2026: se manejan en otro sistema**, ver `vialto-backend/CLAUDE.md`), y el alta (`SuperadminTenantCreatePage` + `TenantForm`) sigue aparte. Las rutas viejas (`/superadmin/campos-empresa?tenantId=`, `/superadmin/empresas/:orgId/editar`) redirigen a la ficha. **Excepción a "VER → modal read-only" (a pedido, nov 2026)**: en el listado de Empresas, "Ver empresa" navega directo a la ficha, sin modal intermedio (se borró `TenantViewModal`).

La página es solo el orquestador (empresa + secciones + buscador). Cada sección se arma con las piezas de `components/superadmin/config/ConfigUi.tsx`, y no se escribe una tabla ni un switch a mano:

- **`ConfigSeccion titulo=…`**: bloque con título corto ("Flota", "Nombres", "Grilla de viajes"). **`ConfigFila label ayuda aviso`**: nombre a la izquierda, control a la derecha.
- **La explicación va en `ayuda`** (tooltip del ícono "?", vía `TooltipsDelegados`), **nunca como texto debajo del nombre**. `aviso` solo para un mensaje que depende del estado (ej. "No se puede apagar: ID Propio 1 está apagado"). Label corto y positivo ("Selector de país", no "Mostrar selector de país (Viajes, Clientes y Transportistas)").
- **Dónde va**: si la opción es de un solo módulo, en la pestaña de ese módulo (`ConfigViajesSecciones`, `ConfigLiquidacionesSecciones`, arriba de "Campos visibles"). En **General** solo lo que cruza módulos. No crear una sección para una sola opción si encaja en una existente.
- **Guardado**: flags del Tenant con `config.guardar({ campo: valor })` de `useTenantConfigEmpresa` (guarda al tocar, vuelve atrás si falla). Para un booleano, `<Switch config campo label />` de `ConfigGeneralTab`. Texto: `ConfigTextoInput` (guarda al salir del campo). Si el backend calcula otro campo, pasarlo en `desdeRespuesta`.
- **Buscador**: filtra solo por `label` + `ayuda` + `palabrasClave` de cada `ConfigFila`; sumar `palabrasClave` si la opción se busca por otro nombre.

## Importación masiva desde Excel (`components/importacion/ImportWizard.tsx`)

**Un solo componente para tenant-admin y superadmin.** `ImportWizard` no es un modal — es una página de ancho completo, hosteada por dos páginas finas que solo resuelven "qué tenant": `pages/ImportarDatosTenantPage.tsx` (tenant-admin, usa la org activa de Clerk) y `pages/SuperadminImportarPage.tsx` (superadmin, resuelve `:orgId` de la URL). La configuración de templates (mapeo de columnas + sugerencia IA) es exclusiva de superadmin y vive aparte, en `pages/SuperadminImportTemplatesPage.tsx` — no se mezcla con el wizard de import en sí. Las columnas de esa planilla las trae `GET /importaciones/templates/catalogo?modulo=` (se arman en el backend desde el modelo Prisma, no hay lista hardcodeada en el front): si se suma un campo a clientes/viajes/etc., aparece acá solo. Si se necesita tocar el flujo de import, **no crear un modal nuevo ni duplicar lógica por rol** — extender `ImportWizard.tsx`/`useImportWizard.ts`, que ya son agnósticos de rol (reciben `tenantId`/`tenantModules` por props).

### Orquestación (`hooks/useImportWizard.ts`)

El wizard recorre los módulos en orden fijo de dependencia (`MODULOS_SECUENCIA`: `clientes → transportistas → choferes → vehiculos → viajes`), llamando preview/confirm **una vez por módulo** contra `/api/importaciones/preview` y `/confirm` (ver `vialto-backend/CLAUDE.md`, sección `importaciones`). Después de Viajes hay dos etapas opcionales (`post-liquidaciones`/`post-facturas`) si el tenant tiene `integracion-arca`/`facturacion`.

**Etapas post-viajes ocultas (oct 2026).** "Liquidaciones a transportistas" y "Facturas a clientes" (generan un borrador por transportista/cliente con los viajes recién importados) **se ocultaron a pedido, pero la lógica sigue entera**. `ImportWizard.tsx` fija `postViajesElegido` con la constante `POST_VIAJES_ELEGIDO = { liquidaciones: false, facturas: false }`. Efectos:
- El stepper no muestra esas etapas.
- Las fases `post-liquidaciones`/`post-facturas` de `useImportWizard` se siguen recorriendo, pero se saltean solas (`AvanceSilencioso` → `saltearLiquidaciones`/`saltearFacturas`).
- Los endpoints del backend (`preview/confirmarLiquidaciones`, `preview/confirmarFacturasClientes` de `importaciones-post-viajes.service.ts`) no se tocaron.

**Para reactivarlas**: hay que volver a ofrecer los dos checks. La pantalla de selección donde vivían ya no existe (ver "Detección de hojas" abajo); el lugar natural es el panel de revisión del archivo (`RevisionArchivo`) o un paso propio antes de Viajes. Después, reemplazar la constante por un state. No borrar las fases, los componentes de preview ni los endpoints mientras esto siga en pausa.

- **Regla de correctitud async (no fire-and-forget entre pasos)**: `avanzarModulo()`, `saltearModuloActual()`, `reintentarPreview()` y `confirmarModuloActual()` encadenan con `await` de punta a punta. Bug real corregido ago 2026: `confirmarModuloActual()` liberaba `loading` (`finally { setLoading(false) }`) **antes** de que el `setLoading(true)` del preview del módulo siguiente llegara a "pegar", mostrando un flash de pantalla en blanco entre pasos. Si se agrega un paso nuevo al wizard, seguir el mismo patrón (todo el camino de transición entre pasos es una sola cadena `await`, nunca una llamada suelta sin awaitear).
- **Recomendación de ciudades apagable por empresa (oct 2026)**: `Tenant.recomendacionCiudadesHabilitada` (default `true`, switch en "Configuración por empresa" → pestaña Viajes, sección "Carga del viaje"). Con `false`: `CiudadCombobox` recibe `sugerencias={false}` y es texto libre (sin buscador ni "hay que elegir de la lista") en el alta/edición de Viajes — se pasa como `sugerenciasCiudad` por `ViajeCreatePage`/`ViajeEditModal` → `ViajeClientesFieldset` → `ViajeDestinosLista`; y `useImportWizard` (4º parámetro `validarCiudades`) no valida ciudades del Excel, así que no hay "Ciudades a confirmar". El filtro por ciudad de la grilla de Viajes sigue siempre con buscador.
- **Exclusión de filas y normalización de ciudad son 100% client-side** (`lib/importacionViajesCiudades.ts`): el backend no valida `origen`/`destino` contra ningún catálogo — el wizard lo hace contra un catálogo externo antes de mostrar el preview de Viajes, y solo manda `ciudadesNormalizadas`/`filasExcluidas` al confirmar. Si se corrige o elige una ciudad después de que el preview ya trajo el diff "antes/después" (`PreviewViaje.cambios`, ver abajo), hay que **resincronizar** las entradas "Origen"/"Destino" de `cambios` con el valor final (`sincronizarCambioCiudad` en el mismo archivo) — si no, el modal de cambios muestra el texto crudo del Excel en vez de la ciudad corregida. Bug real corregido ago 2026.

### Detección de hojas: el wizard arranca por el archivo (oct 2026)

No hay pantalla de checks para elegir módulos: el primer paso ("Archivo") es el dropzone. Al soltar el Excel, `useImportWizard.startFile` llama `POST /api/importaciones/detectar-hojas` (ver `vialto-backend/CLAUDE.md`, sección `importaciones`), que devuelve qué módulos trae el archivo y en qué hoja. La detección es primero por nombre de hoja y, si no, por encabezados (ej. "Hoja1" con columnas de Viajes).

- **Todo resuelto** (hojas detectadas sin columnas obligatorias faltantes, nada ambiguo): arranca directo con la secuencia de esas hojas, en el orden de `MODULOS_SECUENCIA`. Un Excel con solo Viajes va derecho a la vista previa de Viajes.
- **Algo para revisar**: se queda en "upload" mostrando `RevisionArchivo` (`wizard.revision`). Ahí se ve:
  - lo que se va a importar;
  - un select por cada hoja ambigua (encaja igual en varios módulos, ej. una hoja con solo "Nombre"), con la opción "No importar";
  - las hojas con columnas obligatorias faltantes (no se importan);
  - las que no se reconocieron.
  "Continuar →" llama `wizard.iniciarImportacion(asignaciones)`.
- **Hoja por módulo**: el hook guarda la hoja elegida (`hojaPorModuloRef`) y la manda como `&hoja=` al preview. Así se lee aunque no se llame como en la plantilla.
- **Secuencia en ref**: `secuencia` es state (para renderizar), pero el hook lee `secuenciaRef`, porque la primera vista previa se pide en el mismo ciclo en que se fija. Si se toca este flujo, no volver a leer `secuencia` dentro de `ejecutarPreviewModulo`/`avanzarModulo`.
- **No importar una hoja**:
  - en su paso, con el botón "No importar esta hoja" (`saltearModuloActual`), también disponible si su vista previa falló;
  - antes de llegar, tocando su paso pendiente en el stepper (`wizard.omitirModulo`), que se tacha y se puede volver a incluir.
  Los pasos salteados se muestran tachados, no con el check de "hecho".
- La planilla modelo ("Descargar planilla", en el paso Archivo) trae todos los módulos que la empresa puede importar.
- **Sin paso "Resumen" (oct 2026)**: al llegar a `terminado` sin errores en ninguna etapa, el wizard muestra un toast con creados/actualizados y redirige solo — a `viajesTo` (prop: `/viajes` en tenant, `/viajes?tenantId=` en superadmin) si se importaron viajes, si no a `backTo`. Con errores, o si no se importó nada, se queda en la pantalla de resumen (que ya no figura como paso del stepper) para ver el detalle.
- `GET /importaciones/tenant-tiene-datos` y el `pre-flight` del backend ya no los usa el wizard.

### Preview de Viajes: tabla "Viajes en este archivo" con diff antes/después

Desde oct 2026 la tabla va **directo en el paso**, debajo de las tarjetas, igual que "Clientes en este archivo" — ya no hay botón "Ver cambios →" ni modal "Detalle de filas" (se sacaron, junto con sus pestañas Facturas/Clientes/Transportistas y el aviso "Revisar actualizaciones"). Paginada de a 10 (`VIAJES_PAGE_SIZE`). Usa `ViajesCambiosList`:

- Badge verde **"Nuevo"** vs. ámbar **"Actualiza"** (o gris **"Sin cambios"**) por fila (`PreviewViaje.nuevo` / `cambios`).
- Tabla (oct 2026, antes eran tarjetas): una fila por viaje, con las columnas de `CAMPOS_VIAJE_MOSTRAR` que tienen dato en alguna fila de la página. Los avisos (cambios, datos perdidos al unificar, ciudad sin confirmar) van en una franja debajo de la fila (`colSpan`). Mismo estilo que la tabla de filas de Clientes/Transportes/Choferes/Vehículos (`FilasDetalleTabla`).
- Fila que actualiza → franja con cada campo que cambió: `Campo: valor anterior (tachado) → valor nuevo` (`PreviewViaje.cambios`, calculado server-side en `compararCamposViaje` — ver backend). Sin cambios reales → "Sin cambios."
- **Decisión por fila (oct 2026), igual en Viajes y en Clientes/Transportes/Choferes/Vehículos (`FilasDetalleTabla`)**: la fila que actualiza va en amarillo y la franja (alineada a la derecha) lleva **Ignorar fila / Actualizar fila** (default: actualizar). El estado vive en `ImportWizard` (`actualizacionesIgnoradas`, se resetea con `p?.sessionId`) y se manda como `filasExcluidas` en el confirm (`confirmarModuloActual(…, filasIgnoradas)`). El botón "Ignorar todas las actualizaciones" se sacó (oct 2026, a pedido): la decisión es solo fila por fila. Para Clientes/Transportes/etc. el detalle antes→después viene en `PreviewFilaEntidad.cambios` (backend `cambiosFilasExistentes`).
- **Viaje ya facturado/liquidado con cambios en el Excel = "Bloqueado"** (si la fila no cambia nada se muestra "Sin cambios", pero igual se excluye al confirmar porque el backend rechaza el `update`) (`PreviewViaje.bloqueadoPor`, misma regla que `motivoBloqueoReimportViaje` del backend, que igual rechaza el `update`): fila gris, sin botones, aviso "Ya está facturado…: editalo desde la ficha del viaje", y se agrega solo a `filasExcluidas` al confirmar para que no termine como error. No ofrecer "Actualizar fila" ahí: los montos del viaje tienen que seguir coincidiendo con el comprobante emitido.

Paginación: **no** usar el componente `ListadoPagination` completo (trae selector de tamaño de página y es más pesado de lo que hace falta acá). Usar el pager liviano de `lib/listadoPaginacion.ts` (`metaPaginacionCliente`/`slicePaginaCliente`/`paginasVisibles`), construido inline.

### Bloqueo de UI durante carga

Todo el contenido de un paso (excepto la fila de botones de acción) va envuelto en `<fieldset disabled={wizard.loading}>` — deshabilita nativamente todos los inputs/botones descendientes durante el preview/confirm, con `disabled:opacity-60` para feedback visual. No armar un overlay de loading aparte para esto.

### Conflicto de campo único (ID Fiscal/DNI) al importar Clientes/Transportistas/Choferes (sep 2026)

Cuando el preview detecta que una fila trae un ID Fiscal (Clientes/Transportistas) o DNI (Choferes) que ya pertenece a OTRO registro existente (`PreviewResult.advertenciasCampoUnicoDuplicado`, tipo `ImportCampoUnicoConflicto` en `types/api.ts` — ver `vialto-backend/CLAUDE.md`, sección `importaciones`), la resolución **no es un panel aparte** — va integrada directo en la fila de la tabla "... en este archivo" (`FilasDetalleTabla` en `ImportWizard.tsx`, antes eran tarjetas `FilaDetalleCard`): badge ámbar "‹campoLabel› duplicado" en la columna Estado en vez de "Nuevo"/"Actualiza", y en una franja debajo de la fila, dos botones **Ignorar fila** / **Actualizar ‹nombre existente›**. (Un panel separado que repetía la misma info de la fila se probó primero y se sacó por redundante — no reintroducirlo si se toca este flujo.)

El estado de las decisiones (`Record<fila, 'ignorar'|'actualizar'>`) vive en el componente `ImportWizard`, no en el hook — mismo criterio que `confirmarCamposFaltantes`/`confirmarFacturasDuplicadas`, se resetea en el mismo `useEffect` atado a `p?.sessionId`. `wizard.confirmarModuloActual()` manda `decisionesCampoUnicoDuplicado` al backend sin mirar qué módulo está activo (el mecanismo es genérico, no hardcodeado a Clientes — ver backend). El botón "Guardar y continuar" queda deshabilitado hasta que todas las filas en conflicto tengan una decisión elegida. El listado "... en este archivo" ya no tiene un `max-h`/`overflow-y-auto` propio (se sacó porque cortaba la vista de las tarjetas con conflicto) — crece libre, el scroll lo maneja la página.

---

## Navegación: breadcrumb global, no botones "Volver" por pantalla

**Regla global — ninguna pantalla interna arma su propio link/botón "← Volver".** La navegación hacia atrás la resuelve un breadcrumb único, montado una sola vez en `AppShell.tsx` (arriba del `<Outlet/>`, dentro de `<main>`), que muestra el trail completo de pantallas previas + la actual. Que una pantalla necesite "volver" no es motivo para agregar un link ahí — es motivo para agregarla al config central.

- **`src/lib/breadcrumbs.ts`**: tabla de rutas → trail. Cada entrada matchea un `pattern` (sintaxis de `react-router-dom`) contra `location.pathname` y arma el array de crumbs (`{ label, to? }`, el último sin `to` = pantalla actual). Lee `tenantId` de `location.search` para que los links intermedios preserven el contexto de superadmin sobre una empresa puntual (mismo criterio que ya usaban los `backTo` viejos: `?tab=<tab>&tenantId=<id>` hacia `/base-de-datos`, etc.). El "Inicio" del trail es "Panorama" para superadmin, "Inicio" para el resto — excepto stock-viewer, que no tiene acceso a `/` y usa `/stock/inventario` como su inicio real.
- **`src/components/shared/Breadcrumbs.tsx`**: presentacional, no se toca para agregar rutas nuevas — solo renderiza lo que devuelve `resolveBreadcrumbs`. No se muestra si el trail resuelto tiene 1 o menos crumbs (p. ej. el home).
- **Al agregar una ruta nueva en `App.tsx` que sea una pantalla real** (no un redirect legacy), sumar su entrada en `ENTRIES` de `breadcrumbs.ts` seleccionando como label el propio `<h1>`/título de esa pantalla, para que el crumb final coincida con lo que el usuario ve arriba.
- **Escape hatch — `useBreadcrumbOverride` (`src/hooks/useBreadcrumbOverride.tsx`)**: para las pocas pantallas cuyo trail depende de datos que no están en la URL (un fetch recién resuelto, o selección de tenant en estado local no sincronizado con `searchParams`) en vez de la ruta. Ejemplos reales: `MovimientoStockDetallePage.tsx` (el link/label del padre depende de `row.tipo`, que solo se conoce tras el fetch) y `DivisionesStockHistorialTenantPage.tsx` (el tenant elegido por el superadmin es estado local, no query param). Pasar `null` cuando no aplica override, para que se use el trail automático.
- **`CrudPageLayout.tsx`** (usado por las pantallas de alta/edición con patrón VER→modal→EDITAR) ya no acepta `backTo`/`backLabel` — el breadcrumb central los reemplazó. No reintroducir esas props.

---

## Fechas: mostrar con `fmtDateUtc`, "hoy" con `hoyArgentinaIso` (oct 2026)

**Regla global — nunca formatees una fecha de la API con `toLocaleDateString`/`Intl.DateTimeFormat` a mano (ni con ni sin `timeZone: "UTC"`), ni calcules "hoy" con `new Date().toISOString().slice(0, 10)`.** Las dos variantes fallan en algún caso:

| Valor que llega de la API | Ejemplo | Formateado en hora local | Formateado en UTC |
| --- | --- | --- | --- |
| Día sin hora (medianoche UTC o `YYYY-MM-DD`) | `2026-10-14T00:00:00.000Z` | ❌ 13/10 (UTC-3 = 21 h del día anterior) | ✅ 14/10 |
| Instante real con hora | `2026-10-15T01:30:00Z` (22:30 en AR) | ✅ 14/10 | ❌ 15/10 |

**Helpers únicos (usar siempre estos):**

- **Mostrar**: `fmtDateUtc(iso)` → `DD/MM/YYYY`, o `fechaDiaYmd(iso)` → `YYYY-MM-DD` si se necesita otro formato (`lib/fmtDateUtc.ts`). Si el valor es `YYYY-MM-DD` o medianoche UTC exacta lo toma literal; cualquier otro instante lo muestra en hora de Argentina. Sirve para ambos tipos de campo, incluso para campos que mezclan los dos (ej. `MovimientoCuentaCorriente.fecha`). Para un **timestamp con hora visible** (`createdAt` "registrado el … a las …") se sigue usando el formateo local.
- **"Hoy" / valor por defecto de un `<input type="date">`**: `hoyArgentinaIso()` (`lib/facturaFechaEmision.ts`). Acepta una fecha (`hoyArgentinaIso(d)`) para presets de rango ("últimos 7 días": restar días a `new Date()` y formatear con este helper). `toISOString()` da el día UTC: desde las 21 h de Argentina ya es mañana.
- **Poblar un `<input type="date">` desde un ISO del backend**: `fechaDiaYmd(iso)`, o `getUTCFullYear()/getUTCMonth()/getUTCDate()` si el campo es siempre medianoche UTC (ver `vehiculoVencimientoPolizaInputValue` en `lib/vehiculoForm.ts`). Nunca los getters locales.

**Cómo guarda el backend cada campo** (verificado contra prod, oct 2026 — ver `vialto-backend/CLAUDE.md`, "Fechas y zona horaria"): medianoche UTC para combustible, facturas (emisión/vto/CAE), cuenta corriente (vencimiento y, a veces, fecha), liquidaciones (período), vto. de permiso/póliza/licencia, mantenimiento; **string `YYYY-MM-DD` en JSON** para `pagosTransportista` y `otrosGastos` del viaje (`new Date("2026-10-14")` es medianoche UTC → mismo problema); **medianoche Argentina (03:00Z) o instante con hora** para Viajes (fecha de carga/descarga) y Stock.

Historia: sep 2026 — vencimiento de póliza un día antes (`VehiculoViewModal`/`vehiculoForm`). Oct 2026 — Bressan reportó una carga de combustible con 14/10 en el listado y 13/10 en el detalle; la auditoría encontró el mismo corrimiento en Cuenta corriente, pagos/gastos de viaje, período de liquidaciones, vto. de permiso/licencia, y el inverso (un día más) en listados de combustible y dashboards para instantes entre las 21 h y las 24 h. Todos pasaron a `fmtDateUtc`/`hoyArgentinaIso`. Al crear un `fmtDate` local en un `ViewModal` nuevo, usar `fmtDateUtc` en vez de duplicarlo.

---

## Cuenta corriente: de dónde salen los movimientos (oct 2026)

**La cuenta corriente depende solo de facturas y liquidaciones** (reglas completas en `vialto-backend/CLAUDE.md`, sección `cuenta-corriente`). Lo que importa de este lado (`components/cuenta-corriente/`):

- **Superadmin: solo lectura (nov 2026, a pedido).** `CuentaCorrientePage` manda al superadmin a `CuentaCorrienteSuperadminPage`: selector de empresa (`EmpresaFilterBar`) y `CuentaCorrienteTenantPage tenantId soloLectura modulosEmpresa`. Se ven saldos, movimientos, detalle, adjuntos (URL directa), orden de pago y exportar; **no** se carga, imputa, deshace ni elimina, y no se abren facturas/liquidaciones ni sus PDF de ARCA (van por rutas de la empresa propia). Las lecturas llevan `?tenantId=` vía `setTenantLecturaCc` (`lib/cuentaCorriente.ts`, se fija en el render de la página de superadmin y se limpia al salir); el backend lo acepta solo en sus GET y solo para superadmin. Una lectura nueva de `lib/cuentaCorriente.ts` tiene que pasar por `urlLectura`; una acción nueva de la grilla o del detalle, respetar `soloLectura`. Clientes/proveedores de la empresa elegida salen de `/api/platform/clientes` y `/api/platform/transportistas?tipo=todos`.

- **Viajes no generan movimientos**, salvo los **pagos al transportista** (nov 2026): cada pago cargado en el viaje crea su PAGO en Cuenta corriente (lo hace el backend, ver `vialto-backend/CLAUDE.md`). El front solo tiene que devolver `ccPagoId`/`ccImputacionId`/`comprobante` de cada pago al guardar el viaje (`pagoTransportistaDraftFromApi`/`ToApi`); no agregar nada más en Viajes que cree movimientos.
- **La pantalla arranca con un listado (`ListadoCuentasCc`)**: cada cliente o proveedor con su saldo por moneda (`GET cuenta-corriente/saldos`), sin sumar monedas, y su próximo vencimiento sin imputar (nov 2026: el más viejo de sus ventas/compras pendientes o parciales, en rojo si ya pasó). Por defecto ordena por ese vencimiento, del más viejo al más nuevo, con las cuentas sin vencimiento al final. Se filtra con el embudo de la columna (select con buscador, `SearchableSelect`), y click en la fila abre la cuenta. **Switch "Solo con saldo" (dic 2026, pedido de Elías)** junto al título (`SwitchFiltro`, `components/listado/`, en `filtrosRapidosSlot`): oculta las cuentas con saldo cero en todas las monedas (`tieneSaldoCc`, menos de medio centavo = cero). Filtra en el navegador; es una preferencia de vista, no un filtro: se recuerda en localStorage (`leerSoloConSaldoCc`/`guardarSoloConSaldoCc`, sirve para clientes y proveedores), arranca apagado y "Limpiar filtros" no lo toca. Pestaña y cuenta van en la URL (`?tipo=proveedor&id=...`, el mismo link del tablero del dashboard) y el nombre de la cuenta va en el breadcrumb (`useBreadcrumbOverride`), que es el camino de vuelta: no agregar un botón "Volver".
- **"Nueva venta" solo si la empresa no tiene Facturación** (`ventasNacenDeFacturas`, `lib/tenantModules.ts`). **"Nueva compra" siempre (dic 2026, pedido LSF)**: también a un transportista con Liquidaciones, para facturas extra de un viaje ya liquidado (ej. cambio de destino). En ese caso `MovimientoCcFormModal` muestra `avisoCompra` (el flete va por la liquidación; `CuentaContraparteView` lo arma con `proveedorTipo` + `comprasNacenDeLiquidaciones`).
- **Compra vinculada a viajes (nov 2026, opcional)**: "Nueva compra" y la edición de la compra (`MovimientoCcDetalleModal`) traen `ViajesCompraField` ("+ Vincular a viajes"): buscador de viajes + reparto del importe sin IVA (partes iguales hasta que se toca un importe; "Repartir en partes iguales" vuelve a eso). La suma tiene que dar el neto. El "Ver compra" lista los viajes. En el viaje, esas líneas aparecen en Otros gastos con `ccCompraId`, de solo lectura (`OtrosGastosFieldset` → `GastoDeCompraFila`) y `otroGastoDraftToApi` no las manda. En ese caso `MovimientoCcFormModal` recibe `permiteCargo={false}` y queda solo para cobros/pagos. El backend también lo rechaza. "Registrar cobro/pago" va siempre.
- **"Tipo" en pantalla = `concepto` de la API (oct 2026)**: la columna, el filtro y el Excel dicen "Tipo", y el filtro del front se llama `tipoFiltro`, pero el campo de la API y la base sigue siendo `concepto`. En los movimientos manuales **no se tipea**: `MovimientoCcFormModal` no lo manda y el backend (`defaultConcepto`) pone siempre VENTA/COMPRA/COBRO/PAGO. Facturas y liquidaciones arman el suyo. No confundir con `MovimientoCuentaCorriente.tipo` (`cargo`/`pago`/`credito`), que define Debe/Haber y no se renombró.
- **Debe / Haber**: `esDebeCc` (`lib/cuentaCorriente.ts`) — cargo en Debe; cobro/pago y crédito de anulación (`tipo: 'credito'`) en Haber. Una anulación nunca se muestra como negativo.
- **Estado**: siempre con `estadoMovimientoCc`/`estadoMovimientoCcLabel` (incluye "Anulación"), no leyendo `estadoDisponibilidad` a mano. La grilla de la cuenta (`CuentaContraparteView`) no muestra columna de estado (oct 2026, a pedido); el estado sigue en la exportación Excel. **Filtro por estado de imputación (nov 2026)**: embudo en la columna "Pendiente" (antes "Saldo", renombrada en dic 2026 para no confundirla con "Saldo acumulado") (y "Imputación" en el panel mobile) con Todos / Sin imputar / Imputado en parte / Imputado, vía `estadoImputacionComprobanteCc` (`lib/cuentaCorriente.ts`), que lo deriva solo de `pendiente` (importe − imputado, del backend). Aplica a ventas/compras y cobros/pagos; anulaciones y anulados quedan afuera al elegir un estado. Es solo de despliegue: no toca saldos ni saldo acumulado.
- **Sin tarjetas de saldo en la cuenta (nov 2026, a pedido)**: se sacaron las tarjetas "Saldo ARS / USD" de arriba de la grilla (clientes y proveedores), con su `saldosSlot`. El saldo de cada cuenta se ve en el listado (`ListadoCuentasCc`) y en la columna de saldo acumulado; para ver una sola moneda, el embudo de la columna Moneda. El saldo acumulado de la grilla se calcula **por moneda** (nunca suma pesos con dólares).
- **Registrar cobro/pago** (`MovimientoCcFormModal`): en vez de concepto libre, una lista de selección múltiple: "No imputar" (queda a cuenta) + las facturas/liquidaciones con saldo de la cuenta, de la más vieja a la más nueva, con su saldo. Elegir varias autocompleta el importe con la suma (editable) y fija la moneda; el backend reparte (`imputarACargoIds`).
- **Click en la fila**: con una sola acción la ejecuta directo; con varias abre `AccionesOpcionesSheet` con las mismas opciones del botón (`accionesDe`, única lista).
- **Cobros/pagos y anulaciones** llevan "Ver facturas asociadas" / "Ver liquidaciones asociadas" (ícono `FileSearch`): una sola asociada abre su detalle, varias abren `ImputacionesCobroModal`. Las facturas/liquidaciones mismas llevan "Ver factura"/"Ver liquidación" (ícono `Eye`).
- **"Ver factura" / "Ver liquidación"** en Acciones (`ComprobanteOrigenCcModal`): solo si la empresa tiene el módulo (`ventasNacenDeFacturas` / `comprasNacenDeLiquidaciones`, los mismos slugs que exige el `GET` del backend). Trae el registro y abre `FacturaViewModal`/`LiquidacionViewModal`, igual que los indicadores de Viajes. Una anulación no guarda `facturaId`/`liquidacionId`: el vínculo se toma del movimiento que compensa (`anulaMovimientoId`). Un cobro/pago imputado a **un solo** cargo (`cargosImputadosIds` del backend) muestra en Comprobante el número de ese cargo y abre su factura/liquidación (con una sola acción, el click en la fila la abre directo); imputado a varios, la columna muestra "…" con tooltip de todos los números y la acción "Ver facturas asociadas" (`ImputacionesCobroModal`, con `imputacionesPorCargo` del backend) lista cuánto fue a cada factura/liquidación y su saldo; tocar una abre su detalle. **Saldo acumulado** con `cuentaEnHistorialCc` (un anulado cuenta solo si tiene su crédito).
- **Imputar cobro/pago (`ImputarPagoModal`, oct 2026)**: un importe mayor a lo que falta de la venta/compra o a lo disponible del cobro/pago **no es error**: se manda `min(importe, pendiente de la venta, disponible del cobro)` y el aviso de éxito (toast) dice cuánto se imputó. Lo que sobra queda a cuenta / pendiente. El backend aplica el mismo tope. Pestañas Existente / Nuevo (estilo Mantenimiento); "Segundo cobro" solo si el primero no alcanza; selects con buscador (`SearchableEntitySelect`).
- **Importar desde AFIP (oct 2026)**: botón "Importar desde AFIP" en Nueva venta / Nueva compra (`MovimientoCcFormModal`) → `ImportarAfipModal`. `lib/afipMisComprobantes.ts` (`leerExcelMisComprobantes`) lee el Excel "Mis Comprobantes" de AFIP en el navegador: busca las columnas por nombre (no por posición), rechaza el archivo equivocado (Emitidos en compras / Recibidos en ventas, por el título), arma el número con tipo + punto de venta + número, una línea por alícuota con neto gravado + una al 0 % con no gravado/exento/otros tributos (si no discrimina IVA —Factura C— o no cierra con "Imp. Total", una sola línea con el total), y descarta notas de crédito, tipos que no son factura/débito y monedas que no sean $/DOL. Vista previa con `simular: true` del backend (cliente/proveedor por CUIT, ya cargados) y recién después importa. Si AFIP cambia el formato del Excel, se ajusta ahí.
- **Excel del estado de cuenta (`lib/cuentaCorrienteExcelExport.ts`)**: Fecha · Tipo · Comprobante · Debe · Haber · Saldo · Moneda · Estado, con anchos de columna fijos (Comprobante al largo del número más largo). Con varias monedas, "Saldo acumulado" se reemplaza por una columna "Saldo {moneda}" por moneda (nunca se suman entre sí), igual que el PDF del backend. El logo de la empresa en los PDF hoy sale de Configuración ARCA (o el de Vialto); está previsto un logo global de empresa que no dependa de ARCA — ver `vialto-backend/CLAUDE.md`, sección `cuenta-corriente`.
- **Deshacer una imputación (oct 2026)**: `DeshacerImputacionButton` (confirmación + `DELETE imputaciones/:id`, que también revierte el pago espejado en Facturación/Viajes) en cada renglón de imputación de `MovimientoCcDetalleModal` y de "Ver imputación" (`ImputacionesCargoModal`), y como acción de la fila ("Deshacer imputación", ícono `Undo2`) en ventas/compras/cobros/pagos imputados: con una sola imputación confirma ahí (`DeshacerImputacionDialog`); con varias abre "Ver …" para elegir cuál. Usa `imputacionesPorCargo[].imputacionId` del listado (una imputación por par cobro/venta). Al deshacer, cierra el modal y recarga la grilla.
- **"Ver venta / compra / cobro / pago" siempre primera acción (oct 2026)**: `MovimientoCcDetalleModal` muestra el detalle (franja de datos, líneas con IVA por alícuota, imputaciones clickeables que abren el asociado) y su botón Editar. Manual: se edita todo; con imputaciones, importe/líneas/moneda quedan bloqueados (el backend también lo exige). Factura/liquidación: Editar abre `ComprobanteCcModal` (número y vencimiento). **Eliminar** (pie izquierdo del modal, rojo, y acción de la fila con ícono `Trash2`, ambos con `EliminarMovimientoDialog`) en toda venta/compra/cobro/pago manual no anulado, **aunque esté imputado**: el backend deshace sus imputaciones antes de borrarlo y la confirmación avisa cuántas (`movimientoCcEliminable` / `cantidadImputacionesCc`). Facturas, liquidaciones y anulaciones no se eliminan desde acá. Ya no hay acción suelta "Editar comprobante". Montos de cobros en verde y de pagos en rojo: `claseMontoCobroPago` (`lib/cuentaCorriente.ts`).
- **Número de comprobante obligatorio** en toda venta/compra/cobro/pago manual (y en Nueva factura sin ARCA). Se puede tildar **"Comprobante interno"** (`NumeroComprobanteField`, `components/shared/`): muestra el próximo número interno (`INT-…`, vista previa con `URL_NUMERO_INTERNO` de `lib/numeroInterno.ts`) y manda `numeroAutomatico: true`; el número lo asigna el backend al guardar. Mismo campo en Nueva factura (sin ARCA, o factura manual con ARCA: reemplaza tipo + punto de venta + número; `FacturaDraft.numeroInterno`) y en Nueva liquidación sin Líquido Producto. El único indicio en pantalla es el prefijo `INT-` y la leyenda "Numeración interna". **Cobro/pago: "Número de recibo" (cobro) / "Número de orden de pago" (pago), sin archivo (nov 2026)**: decía "Número de comprobante" y llevaba adjunto, y se confundía con la factura que cancela. **Orden de pago automática (nov 2026)**: "Registrar pago" (a proveedor) no tiene campo de número ni "Comprobante interno": el backend asigna siempre el de la orden de pago al guardar. En la edición del pago el número se muestra pero no se edita. Al guardar se abre su PDF en una pestaña nueva (la pestaña se abre en el click, antes del `await`, y se le pasa a `abrirAdjuntoEnPestana` como `ventanaAbierta`); después, clip azul en la grilla y "Orden de pago → Ver PDF" en el detalle (`tieneOrdenPago`, `apiPathOrdenPago` de `lib/cuentaCorriente.ts`). **Adjunto en ventas/compras manuales de CC (nov 2026)**: Nueva venta/compra (`MovimientoCcFormModal`) y su edición (`MovimientoCcDetalleModal`) llevan `ComprobanteAdjuntoField` a la izquierda del número; el archivo se sube con `uploadComprobante(…, 'cuenta-corriente')` y queda en `MovimientoCc.comprobanteUrl` (clip en la columna Comprobante, "Ver archivo" en el detalle). **Autocompletar desde el adjunto (nov 2026)**: hook único `useAutocompletarNumeroComprobante` (`hooks/`), usado en Nueva factura, Nueva/Editar liquidación, `AdjuntarComprobanteModal` (grillas de Facturas y Liquidaciones), `ComprobanteCcModal` y alta/edición de movimientos de CC. Al adjuntar una factura de ARCA, `leerComprobanteArca` (`lib/leerComprobanteArca.ts`, en el navegador con `pdfjs-dist` + `jsqr`, cargados solo al usarse) lee tipo, punto de venta y número del texto del PDF o, si no hay texto, del QR de ARCA, y completa el número ("A 0003-00000094") o los campos por separado (factura manual / factura del monotributista, que también toma la fecha). **Fecha del comprobante (nov 2026)**: con `fechaActual`/`aplicarFecha` el hook también completa una fecha suelta, con la misma regla (vacía o completada por el sistema) y aunque el número sea interno. La usan Nueva/Editar liquidación sin ARCA y "Adjuntar comprobante" de Liquidaciones (prop `fechaComprobante`): "Fecha del comprobante", obligatoria, arranca vacía, y es la fecha de la liquidación en Cuenta corriente (ver backend, `cuenta-corriente`). **La grilla de la cuenta ordena por fecha del movimiento** (`compararPorFecha`; a igual día, orden de carga), no por carga. Solo si el campo está vacío o lo había completado el sistema; nunca pisa lo escrito ni un comprobante interno. Si no reconoce nada, no hace nada. La columna Comprobante de un cobro/pago muestra **su propio** número (recibo / orden de pago); a qué facturas se imputó va en el tooltip "Imputado a".
- **Columna Comprobante** para clientes y proveedores: el número nunca va en el concepto. Si el movimiento trae `comprobanteEditable` (factura de cliente sin ARCA, liquidación sin ARCA, venta/compra o cobro/pago manual), se edita desde "Ver" → Editar (`ComprobanteCcModal` en factura/liquidación). El mismo modal edita el **vencimiento** si viene `vencimientoEditable` (factura de cliente o compra de liquidación —también con ARCA, ahí la acción es "Editar vencimiento"— o venta/compra manual). En una factura, número y vencimiento se guardan en la factura (se ven igual en Facturas); el número es obligatorio. El vencimiento tiene **columna propia** en clientes y proveedores. En una liquidación el número se guarda en la liquidación (`numeroComprobanteProveedor`, también editable en `CrearLiquidacionManualModal`/`LiquidacionEditModal`), así que se ve igual en ambos lados.

---

## Buscador general arriba de la grilla (dic 2026)

**Regla para los listados principales** (QA para usuarios no digitales): una caja siempre a la vista, al lado del título, para encontrar un registro escribiendo cualquier dato de la fila, sin abrir el embudo de cada columna. Componente único `BuscadorListado` (`components/listado/BuscadorListado.tsx`): busca solo al dejar de escribir (400 ms), ✕ para borrar, borde naranja con texto. Cada palabra tiene que aparecer en algún campo ("agnone rosario"). Cuenta como filtro: entra en "Limpiar filtros" y en el Excel.

- **Grilla paginada en el servidor** → parámetro `q` en el backend, que arma un `OR` por palabra (Viajes: `buildViajesPaginatedWhere`, pasa por `extractViajesRemitoYCargaFiltros` así llega a tenant, plataforma y exportación; Facturas: `buildFacturasWhere`).
- **Lista en el navegador** → filtrar ahí antes de paginar (Liquidaciones, superadmin de Facturas).
- Hoy en todos los listados principales:
  - Viajes: `q` es una clave más de `FiltroRemitoCargaKey`, así se guarda al recargar.
  - Facturas y Liquidaciones.
  - Agenda: Clientes, Proveedores, Choferes y Vehículos. `q` en cada `/paginated`; el backend usa `whereBusquedaPalabras` (`shared/util/busqueda-palabras.util.ts`).
  - Combustible (Cargas): `q` sobre patente, chofer, estación y forma de pago, y queda en la URL.
  - Mantenimiento (Vencimientos): en el navegador, con `coincideBusqueda` sobre patente y nombre del plan; va en el slot de la línea del título junto a los filtros rápidos. Órdenes de trabajo: `q` en `/mantenimiento/ordenes` (patente, taller, n° de orden, descripción y detalle de costos).
  - Cuenta corriente: en el navegador, con `coincideBusqueda` (`lib/busquedaTexto.ts`, sin acentos). El listado busca por nombre y la cuenta por tipo, comprobante, viaje e importe. Lo dibuja el hijo en `buscadorSlot` con un portal.
- El buscador no enciende el embudo de ninguna columna: suma solo a "Limpiar filtros" y al mensaje de vacío.

## "Limpiar filtros": al lado del título, sutil (oct 2026)

**Regla global para toda tabla con filtros por columna.** Se usa siempre `LimpiarFiltrosButton` (`components/listado/LimpiarFiltrosButton.tsx`) con `soloDesktop` (en mobile se limpia desde `ListadoFiltrosSheet`), estilo sutil: `× Limpiar filtros` en texto gris chico, subrayado al hover; `cantidad` opcional muestra "(n)". **Dónde se ve (dic 2026)**: en la línea del título, donde la página lo pone, después del buscador (`BuscadorListado`). En nov 2026 se movía solo a la fila de badges de arriba de la grilla; se volvió atrás a pedido porque quedaba suelto en otra línea (el mecanismo `setSlotLimpiarFiltros` quedó sin uso). La página lo sigue declarando junto al título como siempre, con su handler, que limpia todos sus filtros (también los rápidos). No armar botones "Limpiar filtros" a mano.

- **Badges de filtros aplicados (nov 2026)**: arriba de toda grilla de `ListadoDatos` aparece un badge por filtro aplicado, con su ✕ para quitarlo. **Muestra el valor, no el nombre del filtro** ("Agnone Group", "Sin facturar", "01/10/2026 – 15/10/2026"; el nombre va en el tooltip). Es automático: cada `ViajesListadoHeaderFiltro` con `filterActive` + `onClear` se anota en `ListadoDatos` (`components/listado/filtrosActivos.ts` + `FiltrosActivosBarra.tsx`). El texto sale de `filterSignature` si es legible (texto buscado, códigos, rangos de fecha); **si la firma es un id o algo combinado, pasar `valor` al encabezado** con el nombre (ej. `valor={clientes.find((c) => c.id === clienteId)?.nombre}`; helpers `etiquetaDeOpcion`, `textoRangoFechas`, `textoCodigo`). Filtro nuevo por id sin `valor` = badge con el nombre de la columna, que no es lo pedido.
- Si los filtros viven en un componente hijo (pestañas: Mantenimiento, Asignación de vehículos de Combustible, `TenantsTable`), la página deja `<div ref={setSlot} className="empty:hidden" />` junto al título y le pasa el elemento al hijo, que usa `LimpiarFiltrosPortal`.
  Cuenta corriente hace lo mismo (`limpiarFiltrosSlot` de `CuentaContraparteView`).
- **Filas compactas en todas las tablas (oct 2026)**: `listadoTablaTdClass` = `h-8 px-3 py-1` y la celda de acciones usa `listadoTablaAccionesTdClass` (`py-0 align-middle`, sumar `text-right`), así una fila con botones de acción (h-8) mide lo mismo que una sin acciones. `ListadoDatos` ya lo usa por defecto; las filas armadas a mano (Viajes, Facturas) usan las mismas medidas. No volver a `py-2` en celdas de grilla.
- **"Ver comprobante" / adjuntos: fotos en el visor, documentos en pestaña nueva (oct 2026)**:
  - **Fotos/imágenes → `VisorFotos`** (`components/ui/VisorFotos.tsx`): pantalla completa sobre fondo oscuro, flechas/←→ y miniaturas para pasar entre fotos, zoom (rueda, +/−, doble click, pellizco) con arrastre, botón "abrir en pestaña nueva", Esc cierra **solo el visor** (escucha en `window` en fase de captura y corta la propagación, así no cierra el modal de atrás). Recibe `fotos: { url, titulo }[]` + `indiceInicial`. Si la pantalla tiene varias fotos juntas (tacómetro + ticket de Combustible, documentos del viaje, fotos de un ingreso de stock, adjuntos de una OT de Mantenimiento) se pasan todas para poder navegar.
  - **Documentos (PDF, desconocido) → pestaña nueva**, sin cambios: `abrirAdjuntoEnPestana` (`lib/abrirAdjunto.ts`) abre la pestaña en el click, muestra "Cargando…" y carga el archivo como blob (la URL directa de Cloudinary fuerza la descarga de los PDF). Remitos por `movimientoId` y PDFs que genera la API (`apiPath`) siempre van por acá.
  - **Cómo se decide**: `esImagenAdjunto({ url, file })` (`lib/abrirAdjunto.ts`, sobre `detectarTipoAdjunto`: extensión o `/image/upload/` de Cloudinary; `file.type` para archivos locales). Si el registro ya trae `mimeType` (ej. `ViajeAdjunto`), usar ese.
  - **Botón nuevo de "ver adjunto"**: usar `useAbrirAdjunto()` (`hooks/useAbrirAdjunto.tsx`) → `abrirAdjunto(origen, titulo)` decide visor o pestaña, y renderizar `{visorAdjunto}` en el JSX. No llamar `abrirAdjuntoEnPestana` directo con una URL que pueda ser foto. `AdjuntoPreviewModal` sigue como envoltorio para quien monta un componente al click: imagen → `VisorFotos`, documento → pestaña y se cierra solo.
- **Orden de columnas de Viajes por empresa (oct 2026)**: `Tenant.viajesColumnasOrden` (`String[]`, `[]` = orden estándar), editable desde superadmin ("Configuración por empresa" → pestaña Viajes, `ViajesColumnasOrdenConfig`) y por el admin de la empresa desde la grilla (ícono sutil junto a "Acciones" → `PATCH /tenants/:orgId/viajes-columnas-orden`, que solo toca ese campo). Los dos usan el mismo `ViajesColumnasOrdenModal` (`components/viajes/`), que recibe las columnas habilitadas y su propio `guardar`; el orden aplica a toda la empresa. `ViajesTenantPage` arma `viajesHeaderColumnas`/`celdas`/`camposMobile` como mapas por id y los recorre con `ordenColumnasViajes(tenantEfectivo)` (`lib/viajesColumnasOrden.ts`); la visibilidad de cada columna sigue siendo la suya. Selección en lote y Acciones quedan fijas. **Columna nueva en la grilla**: sumarla a `VIAJES_COLUMNAS` (front) y a `VIAJES_COLUMNAS_ORDENABLES` (backend, `update-tenant.dto.ts`); los órdenes guardados la reciben al final.
- **Ordenar Viajes con click en el título de la columna**: ver la sección global "Grillas: ordenar con click en el título de la columna". No confundir con el orden de columnas de arriba (qué columna va dónde).
- **Columna opcional Productos en Viajes (oct 2026)**: `Tenant.viajesColumnaProductosHabilitada` (switch en "Configuración por empresa" → pestaña Viajes) + campo `productoItems` visible. Muestra `nombresProductosViaje(v)` (`lib/productosViaje.ts`, viaje + clientes adicionales, sin repetir).
- **Label de "Producto" por empresa (oct 2026)**: `Tenant.productoLabel`/`productoLabelPlural` (superadmin, pestaña General; el plural lo genera la IA en el backend). Leer siempre con `useProductoLabels()` (`hooks/useProductoLabels.tsx`) — nunca escribir "Producto" fijo fuera de Stock. Las páginas que operan sobre un tenant elegido por superadmin montan `ProductoLabelsProvider` con el tenant efectivo (hoy `ViajesTenantPage`, `ViajeCreatePage`); sin provider se usa el tenant propio. **Stock queda afuera**: los componentes compartidos con Stock reciben el label por prop (`ProductoModal labels=…`) y con el default muestran los textos de siempre. "Líquido Producto" (ARCA) no se toca. Frases neutras en género ("Crear grano", "No hay mercaderías que…"), no "Nuevo {label}". Detalle backend en `vialto-backend/CLAUDE.md`, "Label de Producto por tenant".
- **Proveedores de todo tipo (nov 2026)**: Base de datos → **Proveedores** (antes "Transportistas"; rutas y archivos siguen como `/transportistas`, `Transportista*Page`) da de alta transportistas, talleres y otros (`Transportista.tipo`, `lib/proveedorTipo.ts`), con estado activo/inactivo y acción Desactivar. Reglas: `/api/transportistas` sin `tipo` trae solo transportistas (`useMaestroData` y todos los selectores de Viajes/Liquidaciones/Choferes/Vehículos no cambian); Base de datos y Cuenta corriente (`useProveedores`) piden `?tipo=todos`. Los talleres de Mantenimiento son proveedores tipo `taller` (se leen por `/mantenimiento/talleres`). En selectores para cargar un dato, `proveedoresActivos(lista, seleccionadoId)` (oculta los desactivados salvo el ya elegido); en filtros de grilla, todos (`TransportistaSearchSelect incluirInactivos`). El alta rápida de Cuenta corriente usa `TransportistaModal elegirTipo`. Detalle backend en `vialto-backend/CLAUDE.md`, "Proveedores".
- **Label del transportista por empresa (nov 2026)**: `Tenant.transportistaLabel`/`transportistaLabelPlural` (ej. "Fletero"/"Fleteros"; superadmin, pestaña General; el plural lo genera la IA en el backend, mismo servicio que el de Producto). Leer con `useTransportistaLabels(tenantId)` (`hooks/useTransportistaLabels.ts`) o `transportistaLabels(tenant)` (`lib/transportistaLabel.ts`). En el alta/edición de viaje reemplaza también a "Transporte / Porteador" (`labelTransporteViaje`). Hoy se aplica solo en: pestaña de Base de datos, alta/edición de viaje, detalle del viaje y Liquidaciones (grilla, filtro, nueva/editar liquidación y sus avisos); el resto del sistema sigue diciendo "Transportista". Al tocar otra pantalla que muestre "Transportista", pasarla a este label.
- **Columnas de ID: truncar por el principio** (se ven los últimos caracteres, "…01406"), con `TruncarInicio` (`components/ui/TruncarInicio.tsx`). Hoy: ID sistema, ID propio 1 y 2 de Viajes. Toda columna de ID nueva usa ese componente, no `truncate` a secas.
- Indicadores de pantalla tipo "Emisión electrónica vía ARCA" / "Ambiente de pruebas" no van junto al título sino en la línea del breadcrumb, a la derecha: `BreadcrumbExtras` (`hooks/useBreadcrumbOverride.tsx`), ver `ArcaEmisionIndicadores`.

---

## Grillas: ordenar con click en el título de la columna (oct 2026)

**Regla global para toda grilla actual y futura** (pedido NyM: "ordenar por fecha / alfabético / número sin filtrar uno por uno").

**Cómo se ve y se comporta** (`TituloOrdenable` y prop `orden` de `ViajesListadoHeaderFiltro`, en `components/viajes/ViajesListadoHeaderFiltro.tsx`):

- Click en el **título** ordena: 1er click A→Z / menor a mayor / más vieja a más nueva, 2do click al revés. El embudo sigue filtrando, son cosas separadas.
- Columna sin orden: las dos flechitas (↑↓) siempre visibles en gris muy tenue (`text-vialto-steel/25`). Columna activa: flecha naranja con la dirección + ✕ (la misma del filtro, `BotonQuitar`) que vuelve al orden por defecto de la grilla. Si el orden actual ya es el de por defecto, no hay ✕.
- Columnas sin filtro (montos, litros, productos) usan `<TituloOrdenable title=… orden=…/>` directo en el `<th>`. Acciones y selección en lote no se ordenan.
- Cambiar el orden vuelve a la página 1. El Excel exporta con el orden aplicado.

**Criterio de comparación — uno solo, no reinventar** (`lib/ordenListado.ts`, espejo de `vialto-backend/src/shared/util/orden-listado.util.ts`; si cambia, cambiar los dos):

- Texto sin mayúsculas ni acentos ("Álvarez" junto a "Alvarez"), números dentro del texto como números ("CP 2" < "CP 10"), números como números.
- Vacíos siempre al final, en los dos sentidos.
- `ordenarPorClaves(filas, claves, dir)`: varias claves (la 2da desempata la 1ra), y al final por id para que la paginación sea estable.
- **Lo que se ve en la celda es lo que ordena**: nombre del cliente (no el id), "Flota propia" si no hay transportista, el total a cobrar si eso muestra la columna Importe.
- **Estados/etapas en orden del circuito, no alfabético** (ej. pendiente → en curso → finalizado → cancelado; borrador → esperando AFIP → facturado → error → anulado).

**Dónde se ordena**:

- **Grilla paginada en el servidor** → mandar `sortBy`/`sortDir` y ordenar en el backend **sobre todos los registros filtrados**, nunca solo la página. Patrón backend: traer ids + claves con un `select` mínimo (acotado por `tenantId`), `ordenarPorClaves`, cortar la página y traer solo esos registros completos (ver `ViajesService.findAllPaginatedOrdenTexto`, `CombustibleService.findPaginaOrdenColumna`, `FacturacionService.ordenarFacturas`). Validar `sortBy` contra una lista de campos permitidos en el DTO/controller.
- **Lista completa en el navegador** → ordenar ahí antes de paginar, con `useOrdenColumna<Campo>()` + `ordenarPorClaves` (ver `LiquidacionesTenantPage`, y la vista superadmin de Facturas con `lib/facturasOrden.ts`).
- **Grilla que ya tiene menú "Ordenar por"** (Viajes, Combustible) → los campos de columna se suman al mismo `sortBy` del menú y comparten estado (el menú muestra la columna activa). Sin menú → `useOrdenColumna`, con `orden = null` = el orden de siempre.

**Estado por grilla**:

| Grilla | Estado | Dónde ordena |
| --- | --- | --- |
| Viajes | ✅ | backend (`VIAJES_SORT_FIELDS_TEXTO`, `lib/viajesOrdenamiento.ts`) |
| Facturas | ✅ | backend (`FACTURAS_SORT_FIELDS`); superadmin en el navegador |
| Liquidaciones | ✅ | navegador |
| Combustible — Cargas | ✅ | backend (`COMBUSTIBLE_SORT_FIELDS_COLUMNA`, `lib/combustibleOrdenamiento.ts`) |
| Cuenta corriente (`CuentaContraparteView`) | 🔲 pendiente | |
| Combustible — Asignación de vehículos (`AsignacionVehiculoSection`) | 🔲 pendiente | |
| Mantenimiento — Órdenes de trabajo, Vencimientos, Planes | 🔲 pendiente | |
| Base de datos — Clientes, Transportistas, Choferes, Vehículos, Destinatarios, Direcciones de entrega (tenant y superadmin) | 🔲 pendiente | |
| Stock — Panel, Movimientos, Ingresos, Egresos, Divisiones, Productos, Presentaciones, Depósitos | 🔲 pendiente | |
| Usuarios (tenant y superadmin), Empresas (`TenantsTable`) | 🔲 pendiente | |

Al implementar una pendiente, pasarla a ✅ en esta tabla. Toda grilla nueva nace con orden por columna.

**Tooltip según el tipo de columna**: dice lo que hace el próximo click — texto "(A a Z)"/"(Z a A)", número "(menor a mayor)"/"(mayor a menor)", fecha "(más antigua a más reciente)"/"(más reciente a más antigua)". Helper `etiquetaDirOrden` (`lib/ordenListado.ts`); el tipo va en `OrdenColumna.tipo` (default texto), con `useOrdenColumna(onCambio, tipos)` o `tipoOrdenViaje`/`tipoOrdenCombustible`. Columna nueva de número o fecha: pasarle el tipo.

**Viajes guarda filtros, orden y tamaño de página al recargar** (`lib/viajesListadoPersistido.ts`, `sessionStorage`, una clave por empresa; un `?etapa=` / `?facturacion=` / `?liquidacion=` / `?pagoTransportista=` en la URL —ej. desde una tarjeta del dashboard— arranca solo con ese filtro, sin los guardados, así la grilla coincide con el número de la tarjeta; `pagoTransportista` acepta `pagado` y `pendiente` = estado `sin_pago`, filtrado en cliente). Filtro nuevo en Viajes: sumarlo a `ViajesFiltrosAplicados`/`VIAJES_FILTROS_VACIOS`.

**Facturas acepta filtros por URL** (`FacturacionTenantPage`): `?estado=facturado|vencida|cobrado|anulado|borrador`, `?cobro=sin_cobrar|vencida`, `?desde=`/`?hasta=` (emisión, AAAA-MM-DD). Se leen al montar y se sacan de la URL (igual que `?factura=`).

Pendientes conocidos (no hechos a propósito): Facturas/Liquidaciones no guardan orden ni filtros al recargar (Combustible sí, por la URL); en mobile no hay encabezados y no se puede ordenar por columna.

---

## Permisos por rol: matriz única (nov 2026)

**Qué ve y qué hace cada rol sale de una sola tabla: `lib/permisosRol.ts`.** Rol (`admin`, `member`, `stock_viewer`, `stock_operator`) × módulo → `no` / `consultar` / `operar`. Copia los `@Roles(...)` del backend: el front nunca muestra algo que el servidor niega, ni esconde algo que permite. Documento funcional (lo validan el responsable funcional y Flor para lo contable): "Vialto — Matriz de roles y permisos".

- **Menú lateral** (`AppShell`) y **pantalla de inicio sin dashboard** (`primeraRutaModulo`, `lib/tenantHome.ts`): `puedeVerModulo(ctx, tenant.modules, modulo)` = el rol lo permite **y** la empresa lo tiene contratado. No volver a armar el menú con ramas por rol (`if (isOrgMember) …`): así el Miembro de LSF y NyM se quedó sin módulos.
- **Botones y acciones**: `usePermisosRol()` / `usePuedeOperar(modulo)` (`hooks/usePermisosRol.ts`). Los menús y modales compartidos se gatean solos (`ViajeAccionesMenu`, `FacturaAccionesMenu`, acciones de `LiquidacionesTenantPage`, `FacturaViewModal`, `LiquidacionViewModal`), así cubren todas las pantallas que los abren (Viajes, Inicio, Cuenta corriente). Cuenta corriente usa `soloLectura` (sin operar) y `otraEmpresa` (superadmin mirando otra empresa: tampoco abre facturas ni PDF).
- **Miembro hoy**: Viajes consultar + editar (`puedeEditarViajes`; el backend bloquea los valorizados, VTO-485), Facturas/Liquidaciones/Cuenta corriente consultar y exportar, Ingresos/Egresos de stock operar, Combustible y Mantenimiento consultar. Sin Base de datos, Usuarios ni Configuración.
- **Si cambia un `@Roles` del backend** o se suma un módulo: cambiar la matriz, `moduloContratado`, `RUTAS_MODULO` de `tenantHome.ts` (mismo orden que el menú) y el documento.

## Checklist para nuevas funcionalidades frontend

- **Toda acción que crea, modifica o anula se muestra solo si `usePuedeOperar(modulo)`**, y todo ítem nuevo del menú pasa por `puedeVerModulo` — ver "Permisos por rol: matriz única".

- Definir si la vista es `tenant`, `superadmin` o ambas.
- Crear tipos en `src/types` antes de consumir endpoints.
- Reutilizar `lib/api.ts` y `friendlyError.ts`.
- Extraer componentes y hooks para evitar páginas extensas.
- Verificar estados de carga, error y vacío. **La carga con `CargandoVialto` y un mensaje de qué se carga** — ver "Loader único: `CargandoVialto`".
- Mantener textos y UX consistentes con el resto del producto.
- **Aplicar el patrón VER → modal read-only → EDITAR** en la columna de acciones de toda grilla nueva.
- **Toda tabla nueva usa el formato de acciones de Viajes**: header "Acciones", 2–3 íconos + flecha con el resto (`AccionesFila`), "Ver …" primero, click en la fila = única acción o modal de acciones. Con `ListadoDatos`, `rowActions`; a mano, `CeldaAccionesFila` + `clickFilaAcciones` — ver "Columna de acciones de toda grilla: formato de Viajes".
- **Toda grilla nueva ordena con click en el título de cada columna** (flechitas tenues, flecha naranja + ✕ en la activa, criterio de `lib/ordenListado.ts`) — ver "Grillas: ordenar con click en el título de la columna".
- **Campos obligatorios con asterisco rojo; campos opcionales sin ningún indicador.**
- **Obligatorios vacíos al enviar: borde rojo (`conBordeError`) + "Falta completar" (`FaltaCampo`) + un solo aviso que zumba en el pie (`ErrorPieModal`)**, con la misma regla de obligatorios que el backend — ver "Campos obligatorios que faltan".
- **Si el modal carga datos**, usar `useConfirmarDescarte` (× / Cancelar / Escape piden confirmación, click afuera no cierra) — ver "Modales con formulario: confirmar antes de descartar".
- **Si el módulo suma algo al dashboard del tenant**, agregarlo como bloque del catálogo (`lib/dashboardBloques.ts` + backend) y dibujarlo en `DashboardBloque.tsx` — ver "Dashboard del tenant: bloques configurables desde superadmin".
- **Si la pantalla muestra estado de un comprobante o viaje (Facturas/Liquidaciones/Viajes)**, los ejes independientes (cobro, ambiente de prueba) van en badges aditivos, nunca reemplazando al badge de ciclo de vida — ver "Badges de estado: ejes aditivos, nunca se reemplazan".
- **Si se toca el flujo de importación masiva**, extender `ImportWizard.tsx`/`useImportWizard.ts` (compartidos entre tenant-admin y superadmin) en vez de crear un modal o una copia por rol — ver "Importación masiva desde Excel".
- **Si la pantalla abre una foto o un adjunto**, usar `useAbrirAdjunto` / `VisorFotos` (fotos en el visor, documentos en pestaña nueva) — ver "'Ver comprobante' / adjuntos: fotos en el visor, documentos en pestaña nueva".
- **Si la pantalla muestra o pide una fecha**, mostrarla con `fmtDateUtc` y calcular "hoy" con `hoyArgentinaIso` — ver "Fechas: mostrar con `fmtDateUtc`, "hoy" con `hoyArgentinaIso`".
- **Si un control puede volverse inválido según un módulo del tenant o el estado de un registro** (no según lo que el usuario está tipeando ahora), advertí en vez de ocultar — ver "Controles incompatibles con el estado del tenant/registro: advertir, no ocultar".

---

## Configuración: una sola sección con subsecciones (dic 2026)

Todo lo de configuración del menú lateral es una sola entrada "Configuración", armada igual que Agenda (`BaseDeDatosPage`): menú vertical a la izquierda, selector en celular, sección en `?tab=` (`ConfiguracionLayout` en `pages/ConfiguracionPage.tsx`).
- **Empresa** (`/configuracion`): Datos de facturación y Ambiente y certificados (ex pestañas de ARCA, `ArcaConfigTenantPage` con `seccion`, sin barra de pestañas) · Conceptos de liquidación (`ConceptosConfigTenantPage`; con ARCA solo si tiene Líquido producto, sin ARCA con cualquier facturación) · Notificaciones. Qué subsecciones ve: `seccionesConfiguracion(modules)` (`lib/configuracionSecciones.ts`), la misma función decide si el menú muestra la entrada. Solo admin (`ve("configuracion")`).
- **Superadmin** (`/superadmin/configuracion`): ARCA / AFIP y Notificaciones; al cambiar de subsección se conserva `?tenantId=`.
- **Rutas viejas redirigen** (links guardados y los mails de notificaciones, `/#/configuracion/notificaciones`): `/configuracion/arca[?tab=ambiente|conceptos]`, `/configuracion/conceptos`, `/configuracion/notificaciones`, `/superadmin/arca`, `/superadmin/notificaciones`. Links nuevos: `rutaConfiguracion(seccion)`.
- **Pantalla de configuración nueva**: sumarla como subsección acá, no como ítem suelto del menú.

Última actualización: octubre 2026 (fechas — helpers únicos `fmtDateUtc`/`fechaDiaYmd` para mostrar y `hoyArgentinaIso` para "hoy", tras auditar todo el front por corrimientos de día, ver "Fechas: mostrar con `fmtDateUtc`, "hoy" con `hoyArgentinaIso`"; y, de una pasada anterior, conflicto de campo único ID Fiscal/DNI al importar Clientes/Transportistas/Choferes — resolución "ignorar/actualizar" integrada en la card de cada fila, en vez de un panel aparte, ver "Conflicto de campo único (ID Fiscal/DNI) al importar Clientes/Transportistas/Choferes"; de la misma pasada, la excepción a "advertir, no ocultar" para botones que disparan una función en vez de guardar un valor — botón NOMINA/PAUT oculto cuando el tenant tiene oculto el campo `paut`, ver "Controles incompatibles con el estado del tenant/registro: advertir, no ocultar"; y el gotcha de `CrudInput`/`CrudSelect` sin `w-full` propio al anidarlos fuera de un grid directo, ver "`CrudInput`/`CrudSelect` no llevan `w-full` propio..."; y, de una pasada anterior, fechas sin hora — reforzada la regla de formatear/leer siempre en UTC tras un bug real en `VehiculoViewModal.tsx`/`vehiculoForm.ts` que mostraba el vencimiento de póliza un día antes del real, ver "Fechas sin hora (vencimientos, fechas de carga, etc.): formatear y leer siempre en UTC"; y, de la misma pasada, facturas por tramo: el listado y el cobro leen `importe` + `ivaMonto` persistidos, no rearman el IVA en cada pantalla — ver `vialto-backend/CLAUDE.md`, sección "Facturas por tramo (LSF / Uruguay)"; y, de una pasada anterior, nueva pantalla `ConfiguracionNotificacionesTenantPage.tsx` en `/configuracion/notificaciones` — toggle on/off por tipo de notificación de email, contra `GET/POST /api/notificaciones/config[/toggle]` del backend; mismo patrón de guardado inmediato al tocar el switch que `CamposEmpresaPage.tsx`/`ConceptosConfigTenantPage.tsx`, sin patrón nuevo que documentar acá — ver `vialto-backend/CLAUDE.md`, sección "`notificaciones` — alertas por email vía Resend"; y, de una pasada anterior, `Viaje.precioTransportistaIvaIncluidoPct` — reemplaza al boolean v1, ya no hace falta el patrón "advertir, no ocultar" para este campo puntual pero la regla general sigue documentada, ver "Controles incompatibles..."; y, de una pasada anterior, wizard de importación masiva unificado en `ImportWizard.tsx` — páginas en vez de modal, selector de módulos, diff "Ver cambios" y demás patrones — ver "Importación masiva desde Excel"; y, de una pasada anterior a esa, el patrón de badges de estado aditivos para Facturas/Liquidaciones/Viajes — ver "Badges de estado: ejes aditivos, nunca se reemplazan")

## Ayuda "?" en cada pantalla (dic 2026)

Igual que en Faktia, pero sin el tour. En las **páginas**, un "? ¿Cómo se usa?" sutil arriba, en la línea del breadcrumb (`AyudaPagina`, va por portal a `BreadcrumbAyuda`; también lo pone `CrudPageLayout ayuda`). En **modales** y bloques, un "?" muy sutil al lado del título (`AyudaTarjeta`, `ViewModalShell ayuda`). Al tocarlo, `RecorridoAyuda` (montado una vez en `AppShell`) marca una por una las partes y explica qué es y qué hace cada una. No se abre nunca solo.

- Los textos viven en `src/ayuda/guias/*.ts` (viajes, finanzas, stock, maestros), por id. El id que se pasa a `<AyudaPagina id>`, `<AyudaTarjeta id>`, a `ViewModalShell ayuda` o a `CrudPageLayout ayuda` tiene que existir ahí (lo chequea TypeScript).
- Cada paso apunta a su parte con localizadores por **texto visible** (`src/ayuda/localizar.ts`): título, etiqueta del campo, texto/tooltip del botón, placeholder. **Si cambiás un texto de la UI, cambialo también en su ayuda**; si no, ese paso se saltea solo (no rompe nada).
- Lo que no está a la vista (módulo apagado, rol, sin datos) se saltea solo: no hace falta condicionar por módulo. Para cambiar un texto según módulos, `pasos: ({ modulos }) => [...]`.
- "transportista" en los textos se reemplaza solo por el nombre que le da la empresa (`transportistaLabel`).
- `data-ayuda-fuera`: la ayuda no busca partes adentro (aviso de prueba gratis, breadcrumb). `data-ayuda-raiz`: marca el panel de un modal propio que no tiene `role="dialog"`.
- Textos: rioplatense con voseo, una o dos frases cortas, sin guiones largos.
