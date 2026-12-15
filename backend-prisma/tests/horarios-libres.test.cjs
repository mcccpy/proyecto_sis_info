require('dotenv').config({quiet: true});

const assert = require('node:assert/strict');
const { Client } = require('pg');

const { ReprogramacionRepository } = require(
  '../dist/modules/reprogramacion-visita/reprogramacion.repository'
);

const { ReprogramacionService } = require(
  '../dist/modules/reprogramacion-visita/reprogramacion.service'
);

async function pruebas() {
  const cliente = new Client({
    connectionString: process.env.DATABASE_URL
  });

  await cliente.connect();

  try {
    const db = await cliente.query('SELECT current_database() AS nombre');
    assert.equal(db.rows[0].nombre, 'arreglaya_pruebas');

    await cliente.query('BEGIN');

    await cliente.query(`
      CREATE TEMP TABLE trabajo (
        id_trabajo integer,
        id_cliente integer
      );

      CREATE TEMP TABLE propuesta (
        id_propuesta integer,
        id_trabajo integer,
        id_reparador integer
      );

      CREATE TEMP TABLE servicio (
        id_servicio integer,
        id_propuesta integer,
        estado text
      );

      CREATE TEMP TABLE disponibilidad (
        id_reparador integer,
        dia_semana integer,
        hora_inicio time,
        hora_fin time
      );

      CREATE TEMP TABLE visita (
        id_visita integer,
        id_servicio integer,
        fecha_inicio timestamptz,
        fecha_fin timestamptz,
        estado text
      );

      INSERT INTO trabajo VALUES (1, 10);

      INSERT INTO propuesta VALUES
        (1, 1, 20);

      INSERT INTO servicio VALUES
        (1, 1, 'programado'),
        (2, 1, 'cancelado');

      INSERT INTO disponibilidad VALUES
        (20, 1, '08:00', '18:00');

      INSERT INTO visita VALUES
        (1, 1, '2030-01-07 10:00:00-04',
               '2030-01-07 11:00:00-04', 'programada'),
        (2, 1, '2030-01-07 12:00:00-04',
               '2030-01-07 13:00:00-04', 'cancelada');
    `);

    const repo = Object.create(
      ReprogramacionRepository.prototype
    );

    repo.conexion = cliente;

    const servicio = new ReprogramacionService(repo);

    const horarios = await servicio.horariosLibres(
      1, 10, '2030-01-07'
    );

    assert.equal(horarios.length, 16);
    console.log('APROBADO | Cantidad de horarios libres');

    const contiene = hora => horarios.some(
      h => new Date(h.inicio).toISOString() === hora
    );

    assert.equal(contiene('2030-01-07T14:00:00.000Z'), false);
    console.log('APROBADO | Excluir horarios ocupados');

    assert.equal(contiene('2030-01-07T13:30:00.000Z'), false);
    console.log('APROBADO | Excluir horarios superpuestos');

    assert.equal(contiene('2030-01-07T16:00:00.000Z'), true);
    console.log('APROBADO | Horario de visita cancelada disponible');

    assert.equal(contiene('2030-01-07T12:00:00.000Z'), true);
    console.log('APROBADO | Respetar inicio del horario laboral');

    assert.equal(contiene('2030-01-07T21:00:00.000Z'), true);
    assert.equal(contiene('2030-01-07T21:30:00.000Z'), false);
    console.log('APROBADO | Respetar fin del horario laboral');

    const domingo = await servicio.horariosLibres(
      1, 10, '2030-01-06'
    );

    assert.equal(domingo.length, 0);
    console.log('APROBADO | Dia no laboral');

    await assert.rejects(
      () => servicio.horariosLibres(1, 99, '2030-01-07'),
      e => e.getStatus?.() === 403
    );

    console.log('APROBADO | Usuario sin permiso');

    await assert.rejects(
      () => servicio.horariosLibres(2, 10, '2030-01-07'),
      e => e.getStatus?.() === 400
    );

    console.log('APROBADO | Servicio cancelado');

    assert.throws(
      () => servicio.horariosLibres(1, 10, '2030-02-30'),
      e => e.getStatus?.() === 400
    );

    console.log('APROBADO | Fecha invalida');

    console.log('RESULTADO: 10/10');

  } finally {
    await cliente.query('ROLLBACK');
    await cliente.end();
  }
}

pruebas().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
