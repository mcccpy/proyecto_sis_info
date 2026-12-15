require('dotenv').config({quiet: true});
const { Client } = require('pg');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

async function migrar() {
  if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL primero');
  const cliente = new Client({ connectionString: process.env.DATABASE_URL });
  const baseEsperada = process.argv.find(a => a.startsWith('--base='))?.slice(7) || 'arreglaya_pruebas';
  await cliente.connect();
  try {
    const base = (await cliente.query('SELECT current_database() AS nombre')).rows[0].nombre;
    if (base !== baseEsperada) throw new Error('Base de datos distinta a la esperada: ' + base);
    await cliente.query('BEGIN');
    try {
      for (const archivo of ['20261127_reprogramacion_visita.sql', '20261213_cancelacion_visita.sql', '20261215_devolucion_pago.sql']) {
        await cliente.query(readFileSync(join(__dirname, '..', 'migrations', 'manual', archivo), 'utf8'));
      }
      await cliente.query('COMMIT');
      console.log('Migraciones de visitas y pagos aplicadas en ' + base);
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    }
  } finally {
    await cliente.end();
  }
}
migrar().catch(error => { console.error(error.message); process.exitCode = 1; });
