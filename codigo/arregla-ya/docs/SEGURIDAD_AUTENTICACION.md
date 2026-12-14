# Seguridad, autenticación y autorización

## Alcance de esta implementación

Esta mejora refuerza el módulo de autenticación y autorización de ARREGLA YA en el frontend Angular y el backend NestJS.

### Frontend

- `core/auth.guard.ts` incorpora `authGuard` para rutas que requieren sesión y `roleGuard` para rutas que requieren uno o varios roles.
- `app.routes.ts` protege las áreas privadas:
  - `/cliente`: `CLIENTE` y `EMPRESA`.
  - `/trabajador`: `TRABAJADOR`.
  - `/administrador`: `ADMIN`.
- `AuthService.comprobar()` ahora devuelve `Promise<boolean>`, valida la sesión consultando `/api/auth/perfil` y comparte una comprobación que ya esté en curso.
- Se agrega un contador de versión de sesión para impedir que una respuesta HTTP antigua restaure una sesión después de cerrar sesión o iniciar otra.
- `main.ts` conserva el registro existente de `authInterceptor`; el interceptor adjunta el JWT en las peticiones HTTP.

Los guards del frontend mejoran la navegación y la experiencia de usuario, pero no sustituyen la autorización del backend.

### Backend

- `JwtAuthGuard` verifica la firma y vigencia del JWT.
- Después de verificar el token, consulta el usuario actual en PostgreSQL y construye `request.user` con el rol actual de la base de datos. Así, un rol antiguo dentro de un JWT no mantiene permisos si el rol del usuario cambia o la cuenta deja de existir.
- `RolesGuard` conserva la validación de los roles declarados mediante `@Roles(...)`.
- Los DTO de registro e inicio de sesión establecen límites explícitos para correo y contraseña.
- El registro público continúa rechazando el rol `ADMIN`.
- Las contraseñas continúan almacenándose mediante bcrypt con factor de costo 12.
- `ValidationPipe` global conserva `whitelist`, `forbidNonWhitelisted` y `transform`.
- TypeORM deja de sincronizar automáticamente el esquema cuando `NODE_ENV=production`.
- En producción se exigen variables explícitas de base de datos y CORS; también se rechaza un secreto JWT ausente, corto o de ejemplo.

## Configuración

### Desarrollo local

Se conserva la configuración local basada en `backend/.env.example`. Copiar ese archivo como `backend/.env` y reemplazar el secreto JWT por un valor aleatorio de al menos 32 caracteres. No subir `.env` al repositorio.

### Producción

Definir `NODE_ENV=production` y proporcionar explícitamente:

- `DB_HOST`
- `DB_PORT`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `JWT_SECRET` (al menos 32 caracteres aleatorios)
- `CORS_ORIGIN` (uno o varios orígenes separados por comas)

En producción, `synchronize` queda desactivado. El esquema de PostgreSQL debe estar actualizado mediante el procedimiento de migración que use el equipo; esta mejora no crea migraciones de base de datos.

## Pruebas manuales recomendadas

1. Sin sesión, abrir `/cliente`, `/trabajador` y `/administrador`: debe redirigir a `/ingresar`.
2. Iniciar sesión como `CLIENTE`: `/cliente` permite acceso; `/trabajador` y `/administrador` redirigen a `/`.
3. Iniciar sesión como `EMPRESA`: `/cliente` permite acceso; las otras dos áreas se deniegan.
4. Iniciar sesión como `TRABAJADOR`: `/trabajador` permite acceso; `/cliente` y `/administrador` se deniegan.
5. Iniciar sesión como `ADMIN`: `/administrador` permite acceso; las otras áreas se deniegan.
6. Cerrar sesión y volver a abrir una ruta privada: debe solicitar inicio de sesión.
7. Enviar una petición protegida sin token o con token alterado: el backend debe responder `401`.
8. Enviar una petición con sesión válida pero rol no autorizado: el backend debe responder `403`.
9. Cambiar el rol de un usuario en la base de datos y repetir una petición con su JWT anterior: el backend debe aplicar el rol actual consultado en PostgreSQL.
10. Intentar registrar públicamente un usuario con rol `ADMIN`: debe responder `403`.

## Verificación técnica realizada sobre el ZIP de trabajo

- Backend: compilación TypeScript con `tsc -p tsconfig.build.json` completada sin errores.
- Frontend: comprobación TypeScript con `tsc --noEmit -p tsconfig.app.json` completada sin errores.
- No se pudo completar `ng build` en el entorno de revisión porque el ZIP contiene Angular CLI 22, que requiere Node.js 22.22.3 o superior de la rama 22; el entorno de revisión dispone de Node.js 22.16.0.
- Las pruebas manuales anteriores quedan pendientes de ejecutarse contra una instancia activa de PostgreSQL y NestJS.

## Limitaciones conocidas

- No se incorporó limitación de intentos de inicio de sesión (rate limiting), porque el proyecto no tiene actualmente un módulo de throttling configurado.
- No se incorporó refresh token ni revocación individual de JWT. Los tokens mantienen su expiración configurada de 8 horas; las cuentas eliminadas y los cambios de rol sí se reflejan en las peticiones protegidas porque el guard consulta PostgreSQL.
- La protección de rutas Angular no es una barrera de seguridad para la API. Cada endpoint protegido debe conservar sus guards de backend.
