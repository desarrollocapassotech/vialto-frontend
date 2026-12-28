import { SearchableEntitySelect } from '@/components/forms/SearchableEntitySelect';
import { formatIdFiscal } from '@/lib/ciudades/paises';
import { labelTipoVehiculo } from '@/lib/vehiculoTipos';
import { proveedoresActivos, proveedorTipoLabel } from '@/lib/proveedorTipo';
import { useTransportistaLabels } from '@/hooks/useTransportistaLabels';
import {
  filtrarChoferes,
  filtrarClientesPorQuery,
  filtrarDestinatarios,
  filtrarDireccionesEntrega,
  filtrarTransportistas,
  filtrarVehiculos,
} from '@/components/forms/maestroSearchFilters';
import type {
  Chofer,
  Cliente,
  Destinatario,
  DireccionEntrega,
  Transportista,
  Vehiculo,
} from '@/types/api';

const INPUT = 'h-9 w-full border border-black/15 bg-white px-2 text-sm';

type BaseProps = {
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  id?: string;
  'aria-label'?: string;
};

export function ClienteSearchSelect({
  clientes,
  value,
  onChange,
  disabled,
  loading = false,
  className,
  inputClassName = INPUT,
  placeholderCerrado = 'Elegí un cliente…',
  placeholderBuscar = 'Buscar cliente…',
  allowEmptyValue = false,
  emptyListChoiceLabel = 'Sin selección',
  id,
  'aria-label': ariaLabel,
  onNuevo,
}: BaseProps & {
  clientes: Cliente[];
  value: string;
  onChange: (id: string) => void;
  placeholderCerrado?: string;
  placeholderBuscar?: string;
  /** Permite dejar sin cliente (`value === ''`), con fila para vaciar en el panel. */
  allowEmptyValue?: boolean;
  emptyListChoiceLabel?: string;
  /** Mientras carga el listado de clientes (evita mostrar «sin clientes»). */
  loading?: boolean;
  onNuevo?: () => void;
}) {
  return (
    <SearchableEntitySelect<Cliente>
      items={clientes}
      value={value}
      onChange={onChange}
      disabled={disabled}
      loading={loading}
      className={className}
      inputClassName={inputClassName}
      filterItems={filtrarClientesPorQuery}
      getPrimaryLabel={(c) => c.nombre}
      getSecondaryLabel={(c) => (c.idFiscal ? formatIdFiscal(c.idFiscal) : c.idFiscal)}
      placeholderCerrado={placeholderCerrado}
      placeholderBuscar={placeholderBuscar}
      allowEmptyValue={allowEmptyValue}
      emptyListChoiceLabel={emptyListChoiceLabel}
      searchAriaLabel="Filtrar clientes"
      noItemsSlot={
        !onNuevo ? (
          <div className={`${inputClassName} flex items-center text-vialto-steel`} aria-label={ariaLabel}>
            Sin clientes cargados
          </div>
        ) : undefined
      }
      id={id}
      aria-label={ariaLabel}
      onNuevo={onNuevo}
      onNuevoLabel="Nuevo cliente"
    />
  );
}

export function ChoferSearchSelect({
  choferes,
  value,
  onChange,
  disabled,
  className,
  inputClassName = INPUT,
  id,
  'aria-label': ariaLabel,
  onNuevo,
  allowEmptyValue = false,
  emptyListChoiceLabel = 'Sin conductor',
  loading = false,
  placeholderCerrado = 'Elegí un chofer…',
}: BaseProps & {
  choferes: Chofer[];
  value: string;
  onChange: (id: string) => void;
  onNuevo?: () => void;
  allowEmptyValue?: boolean;
  emptyListChoiceLabel?: string;
  loading?: boolean;
  placeholderCerrado?: string;
}) {
  return (
    <SearchableEntitySelect<Chofer>
      items={choferes}
      value={value}
      onChange={onChange}
      disabled={disabled || (choferes.length === 0 && !onNuevo && !allowEmptyValue)}
      loading={loading}
      className={className}
      inputClassName={inputClassName}
      filterItems={filtrarChoferes}
      getPrimaryLabel={(c) => c.nombre}
      getSecondaryLabel={(c) => (c.dni ? `DNI ${c.dni}` : c.telefono) ?? null}
      placeholderCerrado={placeholderCerrado}
      placeholderBuscar="Buscar chofer…"
      allowEmptyValue={allowEmptyValue}
      emptyListChoiceLabel={emptyListChoiceLabel}
      searchAriaLabel="Filtrar choferes"
      noItemsSlot={
        !onNuevo ? (
          <div className={`${inputClassName} flex items-center text-vialto-steel`} aria-label={ariaLabel}>
            Sin choferes cargados
          </div>
        ) : undefined
      }
      id={id}
      aria-label={ariaLabel}
      onNuevo={onNuevo}
      onNuevoLabel="+ Nuevo chofer"
    />
  );
}

export function DestinatarioSearchSelect({
  destinatarios,
  value,
  onChange,
  disabled,
  className,
  inputClassName = INPUT,
  id,
  'aria-label': ariaLabel,
  onNuevo,
  allowEmptyValue = false,
  emptyListChoiceLabel = 'Sin destinatario',
  loading = false,
  placeholderCerrado = 'Elegí un destinatario…',
}: BaseProps & {
  destinatarios: Destinatario[];
  value: string;
  onChange: (id: string) => void;
  onNuevo?: () => void;
  allowEmptyValue?: boolean;
  emptyListChoiceLabel?: string;
  loading?: boolean;
  placeholderCerrado?: string;
}) {
  return (
    <SearchableEntitySelect<Destinatario>
      items={destinatarios}
      value={value}
      onChange={onChange}
      disabled={disabled || (destinatarios.length === 0 && !onNuevo && !allowEmptyValue)}
      loading={loading}
      className={className}
      inputClassName={inputClassName}
      filterItems={filtrarDestinatarios}
      getPrimaryLabel={(d) => d.nombre}
      getSecondaryLabel={() => null}
      placeholderCerrado={placeholderCerrado}
      placeholderBuscar="Buscar destinatario…"
      allowEmptyValue={allowEmptyValue}
      emptyListChoiceLabel={emptyListChoiceLabel}
      searchAriaLabel="Filtrar destinatarios"
      noItemsSlot={
        !onNuevo ? (
          <div className={`${inputClassName} flex items-center text-vialto-steel`} aria-label={ariaLabel}>
            Sin destinatarios cargados
          </div>
        ) : undefined
      }
      id={id}
      aria-label={ariaLabel}
      onNuevo={onNuevo}
      onNuevoLabel="+ Nuevo destinatario"
    />
  );
}

export function DireccionEntregaSearchSelect({
  direcciones,
  value,
  onChange,
  disabled,
  className,
  inputClassName = INPUT,
  id,
  'aria-label': ariaLabel,
  onNuevo,
  allowEmptyValue = false,
  emptyListChoiceLabel = 'Sin dirección',
  loading = false,
  placeholderCerrado = 'Elegí una dirección…',
}: BaseProps & {
  direcciones: DireccionEntrega[];
  value: string;
  onChange: (id: string) => void;
  onNuevo?: () => void;
  allowEmptyValue?: boolean;
  emptyListChoiceLabel?: string;
  loading?: boolean;
  placeholderCerrado?: string;
}) {
  return (
    <SearchableEntitySelect<DireccionEntrega>
      items={direcciones}
      value={value}
      onChange={onChange}
      disabled={disabled || (direcciones.length === 0 && !onNuevo && !allowEmptyValue)}
      loading={loading}
      className={className}
      inputClassName={inputClassName}
      filterItems={filtrarDireccionesEntrega}
      getPrimaryLabel={(d) => d.direccion}
      getSecondaryLabel={() => null}
      placeholderCerrado={placeholderCerrado}
      placeholderBuscar="Buscar dirección o ruta…"
      allowEmptyValue={allowEmptyValue}
      emptyListChoiceLabel={emptyListChoiceLabel}
      searchAriaLabel="Filtrar direcciones de entrega"
      noItemsSlot={
        !onNuevo ? (
          <div className={`${inputClassName} flex items-center text-vialto-steel`} aria-label={ariaLabel}>
            Sin direcciones cargadas
          </div>
        ) : undefined
      }
      id={id}
      aria-label={ariaLabel}
      onNuevo={onNuevo}
      onNuevoLabel="+ Nueva dirección"
    />
  );
}

export function TransportistaSearchSelect({
  transportistas,
  value,
  onChange,
  disabled,
  className,
  inputClassName = INPUT,
  placeholderCerrado = 'Elegí un transportista…',
  placeholderBuscar = 'Buscar transportista…',
  emptyListChoiceLabel = 'Elegí un transportista…',
  id,
  'aria-label': ariaLabel,
  onNuevo,
  incluirInactivos = false,
  mostrarTipo = false,
  tenantId,
}: BaseProps & {
  transportistas: Transportista[];
  value: string;
  onChange: (id: string) => void;
  placeholderCerrado?: string;
  placeholderBuscar?: string;
  emptyListChoiceLabel?: string;
  onNuevo?: () => void;
  /** Filtros de grilla: también los desactivados (tienen historial). Al cargar un dato, no. */
  incluirInactivos?: boolean;
  /** Muestra el tipo de proveedor en la línea secundaria de cada opción (Viajes/Liquidaciones). */
  mostrarTipo?: boolean;
  tenantId?: string;
}) {
  const labels = useTransportistaLabels(tenantId);
  return (
    <SearchableEntitySelect<Transportista>
      items={incluirInactivos ? transportistas : proveedoresActivos(transportistas, value)}
      value={value}
      onChange={onChange}
      disabled={disabled}
      className={className}
      inputClassName={inputClassName}
      filterItems={filtrarTransportistas}
      getPrimaryLabel={(t) => t.nombre}
      getSecondaryLabel={(t) => {
        const idFiscal = t.idFiscal ? formatIdFiscal(t.idFiscal) : t.idFiscal;
        if (!mostrarTipo) return idFiscal;
        const tipoLabel = proveedorTipoLabel(t.tipo ?? 'transportista', labels);
        return [tipoLabel, idFiscal].filter(Boolean).join(' · ');
      }}
      placeholderCerrado={placeholderCerrado}
      placeholderBuscar={placeholderBuscar}
      searchAriaLabel="Filtrar transportistas"
      allowEmptyValue
      emptyListChoiceLabel={emptyListChoiceLabel}
      id={id}
      aria-label={ariaLabel}
      onNuevo={onNuevo}
      onNuevoLabel="+ Nuevo transportista"
    />
  );
}

export function VehiculoPatenteSearchSelect({
  vehiculos,
  value,
  onChange,
  disabled,
  sinOpciones,
  className,
  inputClassName = INPUT,
  placeholderCerrado = 'Elegí patente…',
  id,
  'aria-label': ariaLabel,
  onNuevo,
}: BaseProps & {
  vehiculos: Vehiculo[];
  value: string;
  onChange: (id: string) => void;
  /** Sin candidatos para el tipo elegido */
  sinOpciones: boolean;
  placeholderCerrado?: string;
  onNuevo?: () => void;
}) {
  if (sinOpciones && !onNuevo) {
    return (
      <div className={className}>
        <div
          className={`${inputClassName} flex items-center text-vialto-steel`}
          aria-label={ariaLabel}
        >
          Sin vehículos cargados…
        </div>
      </div>
    );
  }

  return (
    <SearchableEntitySelect<Vehiculo>
      items={vehiculos}
      value={value}
      onChange={onChange}
      disabled={disabled}
      className={className}
      inputClassName={inputClassName}
      filterItems={filtrarVehiculos}
      getPrimaryLabel={(v) => v.patente}
      getSecondaryLabel={(v) =>
        [v.tipo ? labelTipoVehiculo(v.tipo) : null, v.marca, v.modelo]
          .filter(Boolean)
          .join(' · ') || null
      }
      placeholderCerrado={placeholderCerrado}
      placeholderBuscar="Buscar patente o marca…"
      searchAriaLabel="Filtrar vehículos"
      allowEmptyValue
      emptyListChoiceLabel="Elegí patente…"
      id={id}
      aria-label={ariaLabel}
      onNuevo={onNuevo}
      onNuevoLabel="+ Nuevo vehículo"
    />
  );
}
