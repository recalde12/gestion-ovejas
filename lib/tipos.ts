// Tipos de las tablas de Supabase (según los datos reales de la BBDD).

export type EstadoMadre = "Activa" | "Inactiva";

export type Madre = {
  id: number;
  numero_crotal_adulto: string;
  raza: string | null;
  /** Crotal (texto) de su madre biológica, si nació en la explotación. */
  madre_id: string | null;
  fecha_nacimiento: string | null;
  fecha_alta: string | null;
  estado: EstadoMadre | string;
  /** Cría de la que procede (recría). Columna añadida en supabase/01_esquema_mejoras.sql */
  cria_origen_id?: number | null;
};

/** "Salida": ya no está en la finca y no se sabe qué fue de ella. */
export type Destino = "Venta" | "Recria" | "Regalo" | "Baja" | "Salida";

export type Cria = {
  id: number;
  crotal_nacimiento: string;
  crotal_madre: string | null;
  destino: Destino | null;
  numero_orden: string | null;
  sexo: "Hembra" | "Macho" | string;
  fecha_nacimiento: string;
  id_madre_vinculada: number;
  cliente_venta: string | null;
  precio_venta: number | null;
  fecha_venta: string | null;
};

export type Incidencia = {
  id: number;
  crotal_madre: string | null;
  tipo_incidencia: string;
  id_madre_vinculada: number | null;
  fecha_incidencia: string | null;
  comentarios: string | null;
};
