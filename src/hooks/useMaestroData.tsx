import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAuth, useOrganization } from '@clerk/clerk-react';
import { apiJson } from '@/lib/api';
import { useCurrentTenant } from '@/hooks/useCurrentTenant';
import { QUERY_PROVEEDORES_FLETE } from '@/lib/proveedorTipo';
import type {
  Cliente,
  Chofer,
  Destinatario,
  DireccionEntrega,
  Transportista,
  Vehiculo,
  Tenant,
} from '@/types/api';

type MaestroDataContextValue = {
  clientes: Cliente[];
  choferes: Chofer[];
  destinatarios: Destinatario[];
  /** Solo proveedores de tipo `transportista` (Choferes, Vehículos, empresas con ARCA). */
  transportistas: Transportista[];
  /** Proveedores habilitados para asignar viajes y liquidar (`transportista` + `intermediario`). */
  proveedoresFlete: Transportista[];
  vehiculos: Vehiculo[];
  direccionesEntrega: DireccionEntrega[];
  loading: boolean;
  tenant: Tenant | null;
  tenantLoading: boolean;
  refreshClientes: () => Promise<Cliente[]>;
  refreshChoferes: () => Promise<Chofer[]>;
  refreshDestinatarios: () => Promise<Destinatario[]>;
  refreshTransportistas: () => Promise<Transportista[]>;
  refreshVehiculos: () => Promise<Vehiculo[]>;
  refreshDireccionesEntrega: () => Promise<DireccionEntrega[]>;
};

const MaestroDataContext = createContext<MaestroDataContextValue | null>(null);

export function MaestroDataProvider({ children }: { children: React.ReactNode }) {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { organization } = useOrganization();
  const orgId = organization?.id;
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const { tenant, loading: tenantLoading } = useCurrentTenant();

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [choferes, setChoferes] = useState<Chofer[]>([]);
  const [destinatarios, setDestinatarios] = useState<Destinatario[]>([]);
  const [proveedoresFlete, setProveedoresFlete] = useState<Transportista[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [direccionesEntrega, setDireccionesEntrega] = useState<DireccionEntrega[]>([]);
  const [loading, setLoading] = useState(false);
  const transportistas = useMemo(
    () => proveedoresFlete.filter((t) => (t.tipo ?? 'transportista') === 'transportista'),
    [proveedoresFlete],
  );

  /** Evita un frame con listas vacías y `loading: false` antes del fetch. */
  useLayoutEffect(() => {
    if (!isLoaded || !isSignedIn || !orgId) return;
    setLoading(true);
  }, [isLoaded, isSignedIn, orgId]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      setLoading(false);
      return;
    }
    if (!orgId) {
      setLoading(false);
      setClientes([]);
      setChoferes([]);
      setDestinatarios([]);
      setProveedoresFlete([]);
      setVehiculos([]);
      setDireccionesEntrega([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [c, ch, d, t, v, de] = await Promise.all([
          apiJson<Cliente[]>('/api/clientes', () => getTokenRef.current()),
          apiJson<Chofer[]>('/api/choferes', () => getTokenRef.current()),
          apiJson<Destinatario[]>('/api/destinatarios', () => getTokenRef.current()),
          apiJson<Transportista[]>(`/api/transportistas?${QUERY_PROVEEDORES_FLETE}`, () => getTokenRef.current()),
          apiJson<Vehiculo[]>('/api/vehiculos', () => getTokenRef.current()),
          apiJson<DireccionEntrega[]>('/api/direcciones-entrega', () => getTokenRef.current()),
        ]);
        if (!cancelled) {
          setClientes(c);
          setChoferes(ch);
          setDestinatarios(d);
          setProveedoresFlete(t);
          setVehiculos(v);
          setDireccionesEntrega(de);
        }
      } catch { /* silencioso — las páginas muestran listas vacías */ }
      finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, orgId]);

  const refreshClientes = async (): Promise<Cliente[]> => {
    const data = await apiJson<Cliente[]>('/api/clientes', () => getTokenRef.current());
    setClientes(data);
    return data;
  };

  const refreshChoferes = async (): Promise<Chofer[]> => {
    const data = await apiJson<Chofer[]>('/api/choferes', () => getTokenRef.current());
    setChoferes(data);
    return data;
  };

  const refreshDestinatarios = async (): Promise<Destinatario[]> => {
    const data = await apiJson<Destinatario[]>('/api/destinatarios', () => getTokenRef.current());
    setDestinatarios(data);
    return data;
  };

  const refreshTransportistas = async (): Promise<Transportista[]> => {
    const data = await apiJson<Transportista[]>(`/api/transportistas?${QUERY_PROVEEDORES_FLETE}`, () => getTokenRef.current());
    setProveedoresFlete(data);
    return data;
  };

  const refreshVehiculos = async (): Promise<Vehiculo[]> => {
    const data = await apiJson<Vehiculo[]>('/api/vehiculos', () => getTokenRef.current());
    setVehiculos(data);
    return data;
  };

  const refreshDireccionesEntrega = async (): Promise<DireccionEntrega[]> => {
    const data = await apiJson<DireccionEntrega[]>('/api/direcciones-entrega', () => getTokenRef.current());
    setDireccionesEntrega(data);
    return data;
  };

  return (
    <MaestroDataContext.Provider
      value={{
        clientes,
        choferes,
        destinatarios,
        transportistas,
        proveedoresFlete,
        vehiculos,
        direccionesEntrega,
        loading,
        tenant,
        tenantLoading,
        refreshClientes,
        refreshChoferes,
        refreshDestinatarios,
        refreshTransportistas,
        refreshVehiculos,
        refreshDireccionesEntrega,
      }}
    >
      {children}
    </MaestroDataContext.Provider>
  );
}

export function useMaestroData(): MaestroDataContextValue {
  const ctx = useContext(MaestroDataContext);
  if (!ctx) throw new Error('useMaestroData debe usarse dentro de MaestroDataProvider');
  return ctx;
}
