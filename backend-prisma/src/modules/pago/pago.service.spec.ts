import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PagoService } from './pago.service';

function crearMocks() {
  const pagoRepository = {
    findAll: mock.fn(async () => []),
    findById: mock.fn(async () => null),
    findByIdWithServicioAndPropuesta: mock.fn(async () => null),
    crearPago: mock.fn(async (data: unknown) => data),
    confirmarPago: mock.fn(async () => null),
    auditarPago: mock.fn(async () => null),
    findDevolucionesByPagoId: mock.fn(async () => []),
    crearDevolucionParcial: mock.fn(async (data: unknown) => data),
  };

  const servicioRepository = {
    findByIdWithPropuestaAndTrabajo: mock.fn(async () => null),
  };

  const usuarioRepository = {
    esAdministrador: mock.fn(async () => false),
  };

  const service = new PagoService(
    pagoRepository as any,
    servicioRepository as any,
    usuarioRepository as any,
  );

  return { service, pagoRepository, servicioRepository, usuarioRepository };
}

describe('PagoService', () => {
  it('declara un pago si el servicio existe, pertenece al cliente y no esta cerrado', async () => {
    const { service, pagoRepository, servicioRepository } = crearMocks();

    servicioRepository.findByIdWithPropuestaAndTrabajo.mock.mockImplementation(
      async () =>
        ({
          idServicio: 10,
          estado: 'en_progreso',
          propuesta: { idReparador: 5, trabajo: { idCliente: 2 } },
        }) as any,
    );

    pagoRepository.crearPago.mock.mockImplementation(
      async () =>
        ({
          idPago: 1,
          estado: 'declarado',
          monto: '150.00',
        }) as any,
    );

    const res: any = await service.declararPago({
      id_cliente: 2,
      id_servicio: 10,
      monto: 150,
      metodo: 'qr',
      comprobante_url: 'https://ejemplo.com/comp.png',
    } as any);

    assert.equal(res.estado, 'declarado');
    assert.equal(pagoRepository.crearPago.mock.callCount(), 1);
    assert.deepEqual(pagoRepository.crearPago.mock.calls[0].arguments[0], {
      idServicio: 10,
      monto: '150.00',
      metodo: 'qr',
      comprobanteUrl: 'https://ejemplo.com/comp.png',
    });
  });

  it('rechaza declarar pago si no es el cliente del trabajo', async () => {
    const { service, servicioRepository } = crearMocks();

    servicioRepository.findByIdWithPropuestaAndTrabajo.mock.mockImplementation(
      async () =>
        ({
          idServicio: 10,
          estado: 'en_progreso',
          propuesta: { idReparador: 5, trabajo: { idCliente: 99 } },
        }) as any,
    );

    await assert.rejects(
      () =>
        service.declararPago({
          id_cliente: 2,
          id_servicio: 10,
          monto: 100,
          metodo: 'efectivo',
          comprobante_url: 'https://ejemplo.com/comp.png',
        } as any),
      ForbiddenException,
    );
  });

  it('rechaza declarar pago si el servicio no existe', async () => {
    const { service, servicioRepository } = crearMocks();
    servicioRepository.findByIdWithPropuestaAndTrabajo.mock.mockImplementation(
      async () => null,
    );

    await assert.rejects(
      () =>
        service.declararPago({
          id_cliente: 2,
          id_servicio: 999,
          monto: 100,
          metodo: 'qr',
          comprobante_url: 'https://ejemplo.com/comp.png',
        } as any),
      NotFoundException,
    );
  });

  it('registra devolucion parcial y actualiza saldo disponible', async () => {
    const { service, pagoRepository } = crearMocks();

    pagoRepository.findById.mock.mockImplementation(
      async () =>
        ({
          idPago: 1,
          monto: '200.00',
          estado: 'confirmado',
        }) as any,
    );

    let callCount = 0;
    pagoRepository.findDevolucionesByPagoId.mock.mockImplementation(async () => {
      callCount += 1;
      if (callCount === 1) {
        return [
          {
            idDevolucion: 1,
            monto: '50.00',
            motivo: 'Material no usado',
            creadoEn: '2026-12-14T10:00:00.000Z',
          },
        ] as any;
      }
      return [
        {
          idDevolucion: 2,
          monto: '30.00',
          motivo: 'Ajuste de visita',
          creadoEn: '2026-12-14T12:00:00.000Z',
        },
        {
          idDevolucion: 1,
          monto: '50.00',
          motivo: 'Material no usado',
          creadoEn: '2026-12-14T10:00:00.000Z',
        },
      ] as any;
    });

    pagoRepository.crearDevolucionParcial.mock.mockImplementation(
      async () =>
        ({
          idDevolucion: 2,
          monto: '30.00',
          motivo: 'Ajuste de visita',
        }) as any,
    );

    const res: any = await service.registrarDevolucionParcial(1, {
      monto: 30,
      motivo: 'Ajuste de visita',
    } as any);

    assert.equal(res.total_devuelto, 80);
    assert.equal(res.saldo_disponible, 120);
  });

  it('rechaza devolucion parcial si el pago no esta confirmado o supera el saldo disponible', async () => {
    const { service, pagoRepository } = crearMocks();

    pagoRepository.findById.mock.mockImplementationOnce(
      async () =>
        ({
          idPago: 1,
          monto: '100.00',
          estado: 'declarado',
        }) as any,
    );

    await assert.rejects(
      () =>
        service.registrarDevolucionParcial(1, {
          monto: 20,
          motivo: 'Motivo valido',
        } as any),
      BadRequestException,
    );

    pagoRepository.findById.mock.mockImplementationOnce(
      async () =>
        ({
          idPago: 1,
          monto: '100.00',
          estado: 'confirmado',
        }) as any,
    );

    pagoRepository.findDevolucionesByPagoId.mock.mockImplementationOnce(
      async () =>
        [
          {
            idDevolucion: 1,
            monto: '80.00',
            motivo: 'Primera devolucion',
            creadoEn: '2026-12-14T10:00:00.000Z',
          },
        ] as any,
    );

    await assert.rejects(
      () =>
        service.registrarDevolucionParcial(1, {
          monto: 25,
          motivo: 'Segunda devolucion',
        } as any),
      BadRequestException,
    );
  });
});
