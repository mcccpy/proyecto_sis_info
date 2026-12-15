import { BadRequestException, Injectable, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { PrismaService } from '../../prisma/prisma.service';

export interface CrearPagoData {
  idServicio: number;
  monto: string;
  metodo: 'efectivo' | 'qr' | 'transferencia';
  comprobanteUrl: string;
}

/** Ejecuta las consultas y cambios de estado de los pagos. */
@Injectable()
export class PagoRepository implements OnModuleDestroy {
  private readonly conexion = new Pool({ connectionString: process.env['DATABASE_URL'] });
  async onModuleDestroy() { await this.conexion.end(); }
  constructor(private readonly prisma: PrismaService) {}

  /** Lista pagos con la información del servicio al que corresponden. */
  findAll() {
    return this.prisma.db.orm.public.Pago.include('servicio').all();
  }

  /** Busca un pago junto al servicio relacionado. */
  findById(id_pago: number) {
    return this.prisma.db.orm.public.Pago.include('servicio')
      .where({ idPago: id_pago })
      .first();
  }

  /** Obtiene un pago junto al servicio y la propuesta del reparador asignado. */
  findByIdWithServicioAndPropuesta(id_pago: number) {
    return this.prisma.db.orm.public.Pago.include('servicio', (servicio) =>
      servicio.include('propuesta'),
    )
      .where({ idPago: id_pago })
      .first();
  }

  /** Registra un pago declarado por el cliente. */
  crearPago(datos_pago: CrearPagoData) {
    return this.prisma.db.orm.public.Pago.create({
      ...datos_pago,
      estado: 'declarado',
    });
  }

  /** Confirma únicamente pagos que todavía están declarados. */
  confirmarPago(id_pago: number, fecha_confirmacion: Date) {
    return this.prisma.db.orm.public.Pago.where({
      idPago: id_pago,
      estado: 'declarado',
    }).update({
      estado: 'confirmado',
      fechaConfirmacion: fecha_confirmacion,
    });
  }

  /** Actualiza el dictamen administrativo de un pago existente. */
  auditarPago(
    id_pago: number,
    estado: 'aprobado' | 'rechazado',
  ) {
    return this.prisma.db.orm.public.Pago.where({
      idPago: id_pago,
    }).where((pago) => pago.estado.in(['declarado', 'confirmado'])).update({ estado });
  }

  async participantesPago(idPago: number): Promise<{ idCliente: number; idReparador: number } | undefined> {
    const { rows } = await this.conexion.query(
      'SELECT t.id_cliente AS "idCliente", pr.id_reparador AS "idReparador" FROM public.pago p JOIN public.servicio s ON s.id_servicio=p.id_servicio JOIN public.propuesta pr ON pr.id_propuesta=s.id_propuesta JOIN public.trabajo t ON t.id_trabajo=pr.id_trabajo WHERE p.id_pago=$1', [idPago]);
    return rows[0];
  }
  async listarPagosUsuario(idUsuario: number, admin: boolean) {
    const { rows } = await this.conexion.query(
      'SELECT p.id_pago AS "idPago", p.id_servicio AS "idServicio", p.monto, p.metodo, p.estado, t.titulo, t.id_cliente AS "idCliente", pr.id_reparador AS "idReparador" FROM public.pago p JOIN public.servicio s ON s.id_servicio=p.id_servicio JOIN public.propuesta pr ON pr.id_propuesta=s.id_propuesta JOIN public.trabajo t ON t.id_trabajo=pr.id_trabajo WHERE ($2::boolean OR t.id_cliente=$1 OR pr.id_reparador=$1) ORDER BY p.id_pago DESC', [idUsuario, admin]);
    return rows;
  }
  async findDevolucionesByPagoId(idPago: number) {
    const { rows } = await this.conexion.query<{ idDevolucion: number; idPago: number; monto: string; motivo: string; creadoEn: Date }>(
      'SELECT id_devolucion AS "idDevolucion", id_pago AS "idPago", monto, motivo, creado_en AS "creadoEn" FROM public.devolucion_pago WHERE id_pago=$1 ORDER BY creado_en DESC, id_devolucion DESC', [idPago]);
    return rows;
  }
  /** Serializa las devoluciones simultáneas del mismo pago. */
  async crearDevolucionParcial(datos: { idPago: number; monto: string; motivo: string }) {
    const cliente = await this.conexion.connect();
    try {
      await cliente.query('BEGIN');
      const pago = (await cliente.query('SELECT monto::text AS monto, estado::text AS estado FROM public.pago WHERE id_pago=$1 FOR UPDATE', [datos.idPago])).rows[0];
      if (!pago) throw new NotFoundException('Pago no encontrado');
      if (!['confirmado', 'aprobado'].includes(pago.estado)) throw new BadRequestException('El pago no esta confirmado ni aprobado');
      const saldo = (await cliente.query('SELECT ($1::numeric > 0 AND $1::numeric <= $2::numeric - COALESCE(SUM(monto),0)) AS permitido FROM public.devolucion_pago WHERE id_pago=$3', [datos.monto, pago.monto, datos.idPago])).rows[0];
      if (!saldo.permitido) throw new BadRequestException('El monto supera el saldo disponible');
      const resultado = await cliente.query('INSERT INTO public.devolucion_pago (id_pago,monto,motivo) VALUES ($1,$2,$3) RETURNING id_devolucion AS "idDevolucion", id_pago AS "idPago", monto, motivo, creado_en AS "creadoEn"', [datos.idPago,datos.monto,datos.motivo]);
      await cliente.query('COMMIT');
      return resultado.rows[0];
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally { cliente.release(); }
  }
}
