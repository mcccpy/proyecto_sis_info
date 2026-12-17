export type Rol = 'CLIENTE' | 'EMPRESA' | 'TRABAJADOR' | 'ADMIN';

export type NivelInsignia = 'PRINCIPIANTE' | 'EXPERIMENTADO' | 'EXPERTO';
export type EtiquetaInsignia = 'Principiante' | 'Experimentado' | 'Experto';

export interface InsigniaExperiencia {
    nivel: NivelInsignia;
    etiqueta: EtiquetaInsignia;
    servicios_completados: number;
    rango: string;
}

// Datos de un usuario
export interface Usuario {
    id: number;
    nombre: string;
    email: string;
    rol: Rol;
}

// Categorías de servicios
export interface Categoria {
    id: number;
    nombre: string;
}

// Datos de un trabajador
export interface Trabajador {
    id: number;
    nombre: string;
    categoria: string;
    zona: string;
    disponibilidad: string;
    experiencia: string;
    servicios_completados?: number;
    insignia_experiencia?: InsigniaExperiencia | null;
}

// Datos de una solicitud
export interface Solicitud {
    id: number;
    titulo: string;
    descripcion: string;
    direccion?: string;
    zona: string;
    disponibilidad: string;
    fotoUrl?: string | null;
    estado: string;
    creadaEn: string;
    categoria: Categoria | string;
}

// Datos de una propuesta
export interface Propuesta {
    id: number;
    trabajador?: {
        id: number;
        nombre: string;
        servicios_completados?: number;
        insignia_experiencia?: InsigniaExperiencia | null;
    };
    solicitud?: string;
    precio: string;
    costoVisita?: string;
    materialesIncluidos?: boolean;
    detalleMateriales?: string;
    estado: string;
}

// Perfil profesional de un trabajador
export interface PerfilTrabajador {
    id: number;
    aprobado: boolean;
    experiencia: string;
    zona: string;
    disponibilidad: string;
    categoria?: Categoria | null;
    servicios_completados?: number;
    insignia_experiencia?: InsigniaExperiencia | null;
}

export interface DevolucionPago {
    idDevolucion: number;
    idPago: number;
    monto: string | number;
    motivo: string;
    creadoEn: string;
}

export interface ResumenDevolucionesPago {
    id_pago: number;
    monto_pago?: number;
    total_devuelto: number;
    saldo_disponible: number;
    devoluciones: DevolucionPago[];
    devolucion?: DevolucionPago;
}