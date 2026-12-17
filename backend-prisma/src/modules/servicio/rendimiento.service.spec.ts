import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { ServicioService } from './servicio.service';
import type { ServicioRepository } from './servicio.repository';
import type { UsuarioRepository } from '../usuario/usuario.repository';

function preparar(estados: string[], autorizado = true) {
  const repositorio = {
    obtenerEstadosRendimiento: async (id: number) => {
      assert.equal(id, 3);
      return estados.map(estado => ({ estado }));
    }
  };

  const usuarios = {
    findRolByNombre: async () => ({ idRol: 2 }),
    findUsuarioRol: async () => autorizado ? {} : null
  };

  return new ServicioService(
    repositorio as unknown as ServicioRepository,
    usuarios as unknown as UsuarioRepository
  );
}

test('Trabajador sin servicios: todos los porcentajes son cero', async () => {
  const r = await preparar([]).obtenerRendimiento(3);

  assert.equal(r.total, 0);
  assert.equal(r.porcentajeCompletados, 0);
  assert.equal(r.porcentajeCancelados, 0);
  assert.equal(r.porcentajePendientes, 0);
});

test('Tres servicios con diferentes estados', async () => {
  const r = await preparar([
    'completado', 'cancelado', 'programado'
  ]).obtenerRendimiento(3);

  assert.equal(r.total, 3);
  assert.equal(r.completados, 1);
  assert.equal(r.cancelados, 1);
  assert.equal(r.pendientes, 1);
  assert.equal(r.porcentajeCompletados, 33.33);
  assert.equal(r.porcentajeCancelados, 33.33);
  assert.equal(r.porcentajePendientes, 33.33);
});

test('Todos los servicios completados: 100%', async () => {
  const r = await preparar([
    'completado', 'completado'
  ]).obtenerRendimiento(3);

  assert.equal(r.porcentajeCompletados, 100);
  assert.equal(r.porcentajeCancelados, 0);
  assert.equal(r.porcentajePendientes, 0);
});

test('Todos los servicios cancelados: 100%', async () => {
  const r = await preparar([
    'cancelado', 'cancelado'
  ]).obtenerRendimiento(3);

  assert.equal(r.porcentajeCancelados, 100);
});

test('Programados y en progreso cuentan como pendientes', async () => {
  const r = await preparar([
    'programado', 'en_progreso'
  ]).obtenerRendimiento(3);

  assert.equal(r.pendientes, 2);
  assert.equal(r.porcentajePendientes, 100);
});

test('Distribucion de porcentajes 50, 25 y 25', async () => {
  const r = await preparar([
    'completado', 'completado',
    'cancelado', 'en_progreso'
  ]).obtenerRendimiento(3);

  assert.equal(r.porcentajeCompletados, 50);
  assert.equal(r.porcentajeCancelados, 25);
  assert.equal(r.porcentajePendientes, 25);
});

test('Usuario sin rol trabajador: acceso rechazado', async () => {
  await assert.rejects(
    () => preparar([], false).obtenerRendimiento(3),
    ForbiddenException
  );
});
