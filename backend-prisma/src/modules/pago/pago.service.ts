import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ServicioRepository } from '../servicio/servicio.repository';
import { UsuarioRepository } from '../usuario/usuario.repository';
import { ConfirmarPagoDto } from './dto/confirmar-pago.dto';
import { CrearDevolucionParcialDto } from './dto/crear-devolucion-parcial.dto';
import { DeclararPagoDto } from './dto/declarar-pago.dto';
import { DictamenPagoAdminDto } from './dto/dictamen-pago-admin.dto';
import { PagoRepository } from './pago.repository';

/** Coordina la declaracion del pago por el cliente, su validacion y las devoluciones parciales. */
@Injectable()
export class PagoService {
  constructor(
    private readonly pagoRepository: PagoRepository,
    private readonly servicioRepository: ServicioRepository,
    private readonly usuarioRepository: UsuarioRepository,
  ) {}

  private redondearDosDecimales(valor: number): number {
    return Math.round(valor * 100) / 100;
  }

  private async calcularResumenDevoluciones(
    id_pago: number,
    monto_pago_raw: unknown,
  ) {
    const montoPago = this.redondearDosDecimales(Number(monto_pago_raw));
    const devoluciones =
      await this.pagoRepository.findDevolucionesByPagoId(id_pago);

    const devolucionesOrdenadas = [...devoluciones].sort(
      (a, b) =>
        new Date(String(b.creadoEn)).getTime() -
        new Date(String(a.creadoEn)).getTime(),
    );

    const totalDevuelto = this.redondearDosDecimales(
      devolucionesOrdenadas.reduce(
        (acc, item) => acc + Number(item.monto),
        0,
      ),
    );
    const saldoDisponible = this.redondearDosDecimales(
      Math.max(0, montoPago - totalDevuelto),
    );

    return {
      id_pago,
      monto_pago: montoPago,
      total_devuelto: totalDevuelto,
      saldo_disponible: saldoDisponible,
      devoluciones: devolucionesOrdenadas,
    };
  }

  /** Permite que el cliente registre un pago de un servicio vigente. */
  async declararPago(datos_pago: DeclararPagoDto) {
    const servicio =
      await this.servicioRepository.findByIdWithPropuestaAndTrabajo(
        datos_pago.id_servicio,
      );

    if (!servicio) {
      throw new NotFoundException('Servicio no encontrado');
    }

    if (!servicio.propuesta) {
      throw new NotFoundException(
        'No se encontro la propuesta asociada al servicio',
      );
    }

    if (servicio.propuesta.trabajo.idCliente !== datos_pago.id_cliente) {
      throw new ForbiddenException(
        'Solo el cliente del trabajo puede declarar un pago',
      );
    }

    if (servicio.estado === 'cancelado' || servicio.estado === 'completado') {
      throw new BadRequestException(
        'No se puede declarar un pago para un servicio cancelado o completado',
      );
    }

    return this.pagoRepository.crearPago({
      idServicio: datos_pago.id_servicio,
      monto: datos_pago.monto.toFixed(2),
      metodo: datos_pago.metodo,
      comprobanteUrl: datos_pago.comprobante_url,
    });
  }

  /** Confirma un pago declarado unicamente si lo valida el reparador asignado. */
  async confirmarPago(id_pago: number, datos_confirmacion: ConfirmarPagoDto) {
    const pago =
      await this.pagoRepository.findByIdWithServicioAndPropuesta(id_pago);

    if (!pago) {
      throw new NotFoundException('Pago no encontrado');
    }

    if (!pago.servicio?.propuesta) {
      throw new NotFoundException('No se encontro el servicio del pago');
    }

    if (
      pago.servicio.propuesta.idReparador !==
      datos_confirmacion.id_reparador
    ) {
      throw new ForbiddenException(
        'Solo el reparador asignado puede confirmar la recepcion del pago',
      );
    }

    if (pago.estado !== 'declarado') {
      throw new BadRequestException(
        'Solo se pueden confirmar pagos que esten declarados',
      );
    }

    const pago_confirmado = await this.pagoRepository.confirmarPago(
      id_pago,
      new Date(),
    );

    if (!pago_confirmado) {
      throw new BadRequestException(
        'El pago ya no esta disponible para confirmarse',
      );
    }

    return pago_confirmado;
  }

  /** Aprueba o rechaza un pago declarado despues de validar al administrador. */
  async aprobarORechazarPagoAdmin(
    id_pago: number,
    datos_dictamen: DictamenPagoAdminDto,
  ) {
    const es_administrador = await this.usuarioRepository.esAdministrador(
      datos_dictamen.id_admin,
    );

    if (!es_administrador) {
      throw new ForbiddenException(
        'Solo un administrador puede dictaminar un pago',
      );
    }

    const pago = await this.pagoRepository.findById(id_pago);

    if (!pago) {
      throw new NotFoundException('Pago no encontrado');
    }

    if (pago.estado === 'aprobado' || pago.estado === 'rechazado') {
      throw new BadRequestException(
        'El pago ya fue dictaminado por un administrador',
      );
    }

    const estadoDestino: 'aprobado' | 'rechazado' = datos_dictamen.estado;

    const pago_actualizado = await this.pagoRepository.auditarPago(
      id_pago,
      estadoDestino,
    );

    if (!pago_actualizado) {
      throw new BadRequestException(
        'El pago ya no esta disponible para dictaminarse',
      );
    }

    return pago_actualizado;
  }

  /** Consulta el historial de devoluciones parciales y el saldo disponible de un pago. */
  async listarDevolucionesPorPago(id_pago: number) {
    const pago = await this.pagoRepository.findById(id_pago);

    if (!pago) {
      throw new NotFoundException('Pago no encontrado');
    }

    return this.calcularResumenDevoluciones(id_pago, pago.monto);
  }

  /** Registra una devolucion parcial validando estado del pago y saldo disponible. */
  async registrarDevolucionParcial(
    id_pago: number,
    datos_devolucion: CrearDevolucionParcialDto,
  ) {
    const pago = await this.pagoRepository.findById(id_pago);

    if (!pago) {
      throw new NotFoundException('Pago no encontrado');
    }

    if (!['confirmado', 'aprobado'].includes(pago.estado)) {
      throw new BadRequestException(
        `No se puede registrar una devolucion parcial para un pago en estado "${pago.estado}"`,
      );
    }

    const motivoLimpio = datos_devolucion.motivo.trim();
    if (motivoLimpio.length < 5) {
      throw new BadRequestException(
        'El motivo debe tener al menos 5 caracteres utiles',
      );
    }

    const montoDevolucion = this.redondearDosDecimales(datos_devolucion.monto);
    if (!Number.isFinite(montoDevolucion) || montoDevolucion <= 0) {
      throw new BadRequestException(
        'El monto de la devolucion debe ser mayor a 0',
      );
    }

    const resumenActual = await this.calcularResumenDevoluciones(
      id_pago,
      pago.monto,
    );

    if (resumenActual.saldo_disponible <= 0) {
      throw new BadRequestException(
        'El pago ya no tiene saldo disponible para devoluciones',
      );
    }

    if (montoDevolucion > resumenActual.saldo_disponible) {
      throw new BadRequestException(
        `El monto (${montoDevolucion.toFixed(2)}) supera el saldo disponible (${resumenActual.saldo_disponible.toFixed(2)})`,
      );
    }

    const devolucionCreada = await this.pagoRepository.crearDevolucionParcial({
      idPago: id_pago,
      monto: montoDevolucion.toFixed(2),
      motivo: motivoLimpio,
    });

    const resumenActualizado = await this.calcularResumenDevoluciones(
      id_pago,
      pago.monto,
    );

    return { devolucion: devolucionCreada, ...resumenActualizado };
  }

  /** Consulta pagos propios; administración puede ver todos. */
  async listarPagosUsuario(idUsuario: number) {
    return this.pagoRepository.listarPagosUsuario(idUsuario, await this.usuarioRepository.esAdministrador(idUsuario));
  }

  /** Solo participantes leen; el reparador asignado o un administrador registra devoluciones. */
  async verificarAccesoPago(idPago: number, idUsuario: number, escritura = false) {
    const participantes = await this.pagoRepository.participantesPago(idPago);
    if (!participantes) throw new NotFoundException('Pago no encontrado');
    const admin = await this.usuarioRepository.esAdministrador(idUsuario);
    const autorizado = admin || participantes.idReparador === idUsuario || (!escritura && participantes.idCliente === idUsuario);
    if (!autorizado) throw new ForbiddenException('No tienes permiso para esta operacion de pago');
  }

  /** Lista pagos junto a los servicios relacionados. */
  listarTodos() {
    return this.pagoRepository.findAll();
  }

  /** Busca un pago y notifica cuando el identificador no existe. */
  async obtenerPorId(id_pago: number) {
    const pago = await this.pagoRepository.findById(id_pago);

    if (!pago) {
      throw new NotFoundException('Pago no encontrado');
    }

    return pago;
  }
}