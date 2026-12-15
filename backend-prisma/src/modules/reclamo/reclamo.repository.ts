import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface CrearReclamoData {
  idServicio: number;
  idUsuario: number;
  motivo: string;
}

export interface CrearAccionReclamoData {
  idReclamo: number;
  idSoporte: number;
  descripcion: string;
}

/** Ejecuta consultas y transacciones relacionadas con reclamos y sus acciones. */
@Injectable()
export class ReclamoRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Lista reclamos con historial, reclamante y servicio asociado. */
  findAll() {
    return this.prisma.db.orm.public.Reclamo.include('reclamoAccions')
      .include('usuario')
      .orderBy((reclamo) => reclamo.fechaCreacion.desc())
      .all();
  }

  /** Lista los reclamos de un servicio junto a su historial administrativo. */
  findByServicio(id_servicio: number) {
    return this.prisma.db.orm.public.Reclamo.where({
      idTrabajo: id_servicio,
    })
      .include('reclamoAccions')
      .orderBy((reclamo) => reclamo.fechaCreacion.desc())
      .all();
  }

  /** Lista la bandeja priorizando reclamos activos y luego los ya resueltos. */
  async findBandejaAdmin(
    estado?: 'abierto' | 'en_revision' | 'resuelto' | 'rechazado',
  ) {
    const query = estado
      ? this.prisma.db.orm.public.Reclamo.where({ estado })
      : this.prisma.db.orm.public.Reclamo;

    return query
      .include('reclamoAccions', (acciones) =>
        acciones.select('idReclamo', 'idSoporte', 'descripcion', 'fechaAccion'),
      )
      .include('usuario', (usuario_reclamante) =>
        usuario_reclamante.select('idUsuario', 'nombre', 'email'),
      )
      .include('trabajo', (trabajo) =>
        trabajo.select('idTrabajo', 'titulo'),
      )
      .orderBy((reclamo) => reclamo.fechaCreacion.desc())
      .all();
  }

  /** Crea un nuevo reclamo asociado a un trabajo y usuario. */
  crearReclamo(datos: {
    idTrabajo: number;
    idUsuario: number;
    motivo: string;
  }) {
    return this.prisma.db.orm.public.Reclamo.create({
      idTrabajo: datos.idTrabajo,
      idUsuario: datos.idUsuario,
      motivo: datos.motivo,
      estado: 'abierto',
    });
  }

  /** Busca un reclamo por ID junto a sus acciones administrativas. */
  findByIdWithAcciones(id_reclamo: number) {
    return this.prisma.db.orm.public.Reclamo.include('reclamoAccions')
      .include('usuario')
      .include('trabajo')
      .where({ idReclamo: id_reclamo })
      .first();
  }

  /** Registra una acción de soporte y actualiza el estado del reclamo. */
  async gestionarReclamo(
    id_reclamo: number,
    accion: {
      idReclamo: number;
      idSoporte: number;
      descripcion: string;
    },
    nuevo_estado: 'abierto' | 'en_revision' | 'resuelto' | 'rechazado',
  ) {
    await this.prisma.db.orm.public.ReclamoAccion.create({
      idReclamo: accion.idReclamo,
      idSoporte: accion.idSoporte,
      descripcion: accion.descripcion,
    });

    await this.prisma.db.orm.public.Reclamo.where({ idReclamo: id_reclamo })
      .update({ estado: nuevo_estado });

    return this.findByIdWithAcciones(id_reclamo);
  }
}
