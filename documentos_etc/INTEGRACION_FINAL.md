# Candidata de integración: Joel, Ian y Mauricio

Base main: 826c150. Aportes originales: Joel 91e2739, Ian 162ae3c, Mauricio 63f0b6c.
No se incorpora la rama examen_mateo_quinteros ni el PR #6 anterior; se conserva lo que ya estaba en main.

## Decisiones
- Se conserva backend-prisma, el esquema visita.id_servicio y las migraciones y pruebas de Joel. No se reemplaza el contrato generado con un esquema incompatible.
- Se conserva el DTO de devolución, la lógica y cinco pruebas de Mauricio, adaptadas al esquema activo. Las devoluciones se registran mediante SQL parametrizado y una transacción que bloquea el pago. No se ejecutan transferencias de dinero.
- Se conserva la corrección de estado de propuestas sin usar categorías estáticas ni coordenadas inventadas. Se añade /pagos con declaración, confirmación, dictamen y devoluciones conectados a API real.
- Se integra el guard de Ian y se adapta su comprobación de sesión al backend principal. Se usa JWT HS256 con SESSION_SECRET; se conservan los hashes scrypt existentes y datos de usuarios. Las mejoras de TypeORM de Ian no se copian literalmente al backend Prisma.
- El cliente declara y consulta sus pagos; el reparador asignado confirma y registra devoluciones, y el administrador puede dictaminar y registrar devoluciones. Es una decisión de integración para evitar devoluciones autoautorizadas.
- La autorización de otros endpoints históricos requiere revisión; no se certifica la seguridad integral.
- **Estado: candidata, no verificada en ejecución.** No fusionar a main hasta compilar y comprobar.

## Verificación
Con PostgreSQL de pruebas iniciado y backend-prisma/.env configurado (DATABASE_URL y SESSION_SECRET aleatorio de 32 caracteres o más), desde la raíz:

```bash
cd backend-prisma
npm ci
node scripts/migrar-integracion.cjs --base=arreglaya_pruebas
npm run build
node tests/disponibilidad.test.cjs && node tests/horarios-libres.test.cjs && node tests/gestion-visitas.test.cjs
npx tsx --test src/modules/pago/pago.service.spec.ts src/auth/sesion.service.spec.ts
npm run start:dev
```

En otra terminal desde la raíz:

```bash
cd codigo/arregla-ya/frontend
npm ci
npm run build
npm start -- --proxy-config proxy.conf.json
```

Abrir puerto 4200. Cerrar sesión antigua y volver a iniciar sesión. Probar cliente → propuesta aceptada → visita → cambio/cancelación → declarar pago → trabajador confirma → devolución parcial → cliente consulta saldo. Comprobar 401 sin token y 403 de usuario ajeno, y acceso administrativo con cliente. No utilizar una base de producción.
