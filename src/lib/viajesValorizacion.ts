import type { Viaje } from "@/types/api";

export type NivelValorizacionViaje = "valorizado" | "parcial" | "no_valorizado";

export interface EstadoValorizacionViaje {
  estado: NivelValorizacionViaje;
  valorizado: boolean;
  faltaCliente: boolean;
  faltaTransportista: boolean;
  /** true si el viaje tiene transportista externo (entonces su monto también cuenta). */
  tieneTransportistaExterno: boolean;
  mensajePendiente: string | null;
}

function esMontoPositivo(n: number | null | undefined): boolean {
  return typeof n === "number" && Number.isFinite(n) && n > 0;
}

function tieneFacturaVigente(
  facturaId?: string | null,
  facturacionEstado?: string | null,
): boolean {
  const est = facturacionEstado?.trim().toLowerCase();
  if (est) {
    return est !== "sin_facturar" && est !== "anulado" && est !== "error_afip";
  }
  return Boolean(facturaId?.trim());
}

function tieneLiquidacionVigente(
  liquidacionEstado?: string | null,
  liquidacionesViaje?: Array<{
    liquidacionId?: string;
    liquidacion?: { estado?: string | null };
  }>,
): boolean {
  const est = liquidacionEstado?.trim().toLowerCase();
  if (est) {
    return est !== "sin_liquidar" && est !== "anulado" && est !== "error_afip";
  }
  if (Array.isArray(liquidacionesViaje) && liquidacionesViaje.length > 0) {
    return liquidacionesViaje.some((lv) => {
      const estadoLiq = lv.liquidacion?.estado?.trim().toLowerCase();
      return !estadoLiq || (estadoLiq !== "anulado" && estadoLiq !== "error");
    });
  }
  return false;
}

export function evaluarValorizacionViaje(
  viaje: Pick<
    Viaje,
    | "monto"
    | "cantidadFactura"
    | "precioUnitarioFactura"
    | "transportistaId"
    | "transportistaEfectivoId"
    | "precioTransportistaExterno"
    | "cantidadTransportista"
    | "precioUnitarioTransportista"
  > & {
    facturaId?: string | null;
    facturacionEstado?: string | null;
    liquidacionEstado?: string | null;
    liquidacionesViaje?: Array<{
      liquidacionId?: string;
      liquidacion?: { estado?: string | null };
    }>;
    clientesViaje?: Array<{
      monto?: number | null;
      cantidad?: number | null;
      precioUnitario?: number | null;
      facturaId?: string | null;
      facturacionEstado?: string | null;
    }>;
  },
): EstadoValorizacionViaje {
  const tieneMontoPrincipal =
    esMontoPositivo(viaje.monto) ||
    (esMontoPositivo(viaje.cantidadFactura) &&
      esMontoPositivo(viaje.precioUnitarioFactura));

  const principalCubierto =
    tieneMontoPrincipal ||
    tieneFacturaVigente(viaje.facturaId, viaje.facturacionEstado);

  const clientesExtra = Array.isArray(viaje.clientesViaje)
    ? viaje.clientesViaje
    : [];

  let todosClientesCubiertos = principalCubierto;
  let algunClienteCubierto = principalCubierto;

  for (const c of clientesExtra) {
    const tieneMonto =
      esMontoPositivo(c.monto) ||
      (esMontoPositivo(c.cantidad) && esMontoPositivo(c.precioUnitario));
    const cubierto =
      tieneMonto || tieneFacturaVigente(c.facturaId, c.facturacionEstado);
    if (cubierto) {
      algunClienteCubierto = true;
    } else {
      todosClientesCubiertos = false;
    }
  }

  const faltaCliente = !todosClientesCubiertos;

  const tieneTransportistaExterno = Boolean(
    viaje.transportistaId?.trim() || viaje.transportistaEfectivoId?.trim(),
  );

  const tieneMontoTransp =
    esMontoPositivo(viaje.precioTransportistaExterno) ||
    (esMontoPositivo(viaje.cantidadTransportista) &&
      esMontoPositivo(viaje.precioUnitarioTransportista));

  const transportistaCubierto =
    tieneTransportistaExterno &&
    (tieneMontoTransp ||
      tieneLiquidacionVigente(
        viaje.liquidacionEstado,
        viaje.liquidacionesViaje,
      ));

  const faltaTransportista =
    tieneTransportistaExterno && !transportistaCubierto;

  const valorizado = !faltaCliente && !faltaTransportista;

  let estado: NivelValorizacionViaje;
  if (valorizado) {
    estado = "valorizado";
  } else if (algunClienteCubierto || transportistaCubierto) {
    estado = "parcial";
  } else {
    estado = "no_valorizado";
  }

  let mensajePendiente: string | null = null;
  if (faltaCliente && faltaTransportista) {
    mensajePendiente =
      "Faltan cargar los montos del cliente y del transportista";
  } else if (faltaCliente) {
    mensajePendiente = "Falta cargar el monto del cliente";
  } else if (faltaTransportista) {
    mensajePendiente = "Falta cargar el monto del transportista";
  }

  return {
    estado,
    valorizado,
    faltaCliente,
    faltaTransportista,
    tieneTransportistaExterno,
    mensajePendiente,
  };
}
