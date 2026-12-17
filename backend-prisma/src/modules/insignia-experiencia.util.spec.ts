import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calcularInsigniaExperiencia } from './insignia-experiencia.util';

describe('calcularInsigniaExperiencia', () => {
  it('asigna Principiante con 0 o 1 servicio completado', () => {
    assert.equal(calcularInsigniaExperiencia(0).nivel, 'PRINCIPIANTE');
    assert.equal(calcularInsigniaExperiencia(1).nivel, 'PRINCIPIANTE');
  });

  it('asigna Experimentado entre 2 y 4 servicios completados', () => {
    assert.equal(calcularInsigniaExperiencia(2).nivel, 'EXPERIMENTADO');
    assert.equal(calcularInsigniaExperiencia(4).nivel, 'EXPERIMENTADO');
  });

  it('asigna Experto con 5 o más servicios completados', () => {
    assert.equal(calcularInsigniaExperiencia(5).nivel, 'EXPERTO');
    assert.equal(calcularInsigniaExperiencia(8).nivel, 'EXPERTO');
  });

  it('maneja valores negativos o inválidos devolviendo Principiante con 0', () => {
    const resultado = calcularInsigniaExperiencia(-3);
    assert.equal(resultado.nivel, 'PRINCIPIANTE');
    assert.equal(resultado.servicios_completados, 0);
  });
});
