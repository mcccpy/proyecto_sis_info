require('dotenv').config({quiet: true});

const assert = require('node:assert/strict');
const { Client } = require('pg');

const { ReprogramacionRepository } = require(
  '../dist/modules/reprogramacion-visita/reprogramacion.repository'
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
      CREATE TEMP TABLE disponibilidad
      (LIKE public.disponibilidad INCLUDING ALL)
      ON COMMIT DROP
    `);

    await cliente.query(`
      INSERT INTO disponibilidad
      (id_reparador, dia_semana, hora_inicio, hora_fin)
      VALUES (2, 1, '08:00', '18:00')
    `);

    const repo = Object.create(
      ReprogramacionRepository.prototype
    );

    const casos = [
      ['Horario permitido', 2,
        '2030-01-07T10:00:00-04:00',
        '2030-01-07T11:00:00-04:00', true],

      ['Fuera del horario', 2,
        '2030-01-07T19:00:00-04:00',
        '2030-01-07T20:00:00-04:00', false],

      ['Dia no laboral', 2,
        '2030-01-06T10:00:00-04:00',
        '2030-01-06T11:00:00-04:00', false],

      ['Fin fuera del horario', 2,
        '2030-01-07T17:00:00-04:00',
        '2030-01-07T19:00:00-04:00', false],

      ['Limites exactos', 2,
        '2030-01-07T08:00:00-04:00',
        '2030-01-07T18:00:00-04:00', true],

      ['Sin disponibilidad configurada', 999,
        '2030-01-07T10:00:00-04:00',
        '2030-01-07T11:00:00-04:00', false],

      ['Visita de varios dias', 2,
        '2030-01-07T10:00:00-04:00',
        '2030-01-08T11:00:00-04:00', false]
    ];

    for (const [nombre, trabajador, inicio, fin, esperado] of casos) {
      const ejecutar = () => repo.verificarDisponibilidad(
        cliente, trabajador, new Date(inicio), new Date(fin)
      );

      if (esperado) {
        await ejecutar();
      } else {
        await assert.rejects(ejecutar, error => error.getStatus?.() === 400);
      }

      console.log('APROBADO | ' + nombre);
    }

    console.log('RESULTADO: 7/7');

  } finally {
    await cliente.query('ROLLBACK');
    await cliente.end();
  }
}

pruebas().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
