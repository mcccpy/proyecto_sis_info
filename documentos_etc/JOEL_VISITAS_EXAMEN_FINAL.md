# ARREGLA YA — Aporte individual de Joel Torrico
Sistemas de Información I · Examen final · Gestión 2-2026

**Estado:** Código implementado, 27/27 pruebas automatizadas aprobadas y compilación exitosa de Angular y NestJS. Pendiente verificación visual e integración grupal.

## 1. Objetivo y alcance
Gestionar visitas técnicas de servicios con propuesta aceptada, desde la programación hasta la reprogramación y cancelación. Actores: cliente y trabajador asignado. No cambia pagos, devoluciones ni estados generales de los servicios. El estado realizada se lee del sistema existente; este módulo no añade una operación de finalización.

## 2. Requerimientos, criterios de aceptación y trazabilidad
| ID | Requerimiento | Criterio de aceptación | Implementación/prueba |
|---|---|---|---|
| VIS-01 | Programar visita | Fecha futura, horario laboral, servicio activo, sin choque | programarVisita; disponibilidad.test.cjs |
| VIS-02 | Reprogramar | La otra parte aprueba o rechaza; al aprobar revalida y guarda historial | solicitarCambio/responderCambio; gestion-visitas.test.cjs |
| VIS-03 | Consultar horarios libres | Solo horas futuras en disponibilidad, sin reservas activas | horariosLibres/horariosReprogramacion; horarios-libres.test.cjs |
| VIS-04 | Cancelar visita | Participante, estado programada, motivo de 5–500 caracteres; registrar fecha y autor | cancelarVisita; gestion-visitas.test.cjs |
| VIS-05 | Liberar horario | La cancelada deja de bloquear; las activas siguen bloqueando | consultarHorariosTrabajador/verificarChoque; gestion-visitas.test.cjs |
| VIS-06 | Calendario | Lunes a domingo, navegar semanas, mostrar fecha/hora/estado | Angular diasSemana; prueba manual |
| VIS-07 | Filtrar visitas | Estado y fecha combinables; limpiar restaura listado | Angular visitasFiltradas; prueba manual |
| VIS-08 | Estadísticas | Contar programadas, realizadas y canceladas del usuario sin aplicar filtros | Angular resumen; prueba manual |

Prioridad: alta VIS-01–05; media VIS-06–08. RNF: seguridad mediante sesión firmada y pertenencia; consistencia mediante transacciones y bloqueo de trabajador en operaciones de este módulo; SQL parametrizado; mensajes de error; fechas en hora de Bolivia. Los horarios sugeridos duran una hora y se generan cada 30 minutos. El usuario conserva el formulario manual, validado por el backend. Las visitas deben caber en un único intervalo laboral del mismo día. Las reservas de módulos externos solo quedan protegidas frente a concurrencia si usan el mismo bloqueo.

## 3. Historias de usuario
- Como cliente o trabajador asignado, quiero consultar los horarios libres y reservar uno sin conflictos (VIS-01/03).
- Como participante, quiero proponer una nueva fecha y que la otra parte decida, conservando el historial (VIS-02).
- Como participante, quiero cancelar con motivo y liberar el intervalo para otras visitas (VIS-04/05).
- Como participante, quiero revisar mi semana, filtrar visitas y consultar sus totales (VIS-06–08).

## 4. Procesos y casos de uso
Ver `JOEL_VISITAS_DIAGRAMAS.drawio`: procesos de programación, reprogramación y cancelación, casos de uso, arquitectura y relaciones de datos. Los procesos muestran el flujo funcional a integrar en el BPMN grupal; son diagramas editables, no XML BPMN ejecutable.

Flujo: participante inicia sesión → selecciona servicio activo → consulta fecha → verifica disponibilidad y reservas → elige horario → backend revalida y registra. Reprogramar: seleccionar visita → proponer fecha y motivo → guardar pendiente → otra parte responde → aceptar (revalidar, actualizar visita e historial) o rechazar (conservar fecha, cerrar solicitud). Cancelar: seleccionar visita programada → indicar motivo → verificar pertenencia y estado → transacción (cancelar, cerrar solicitudes pendientes) → horario deja de bloquear.

Casos de uso: ambos actores pueden listar servicios/visitas, consultar calendario, programar, consultar historial, solicitar cambio, responder solicitudes de la otra parte y cancelar. Todas las rutas requieren sesión y pertenencia al servicio.

## 5. Arquitectura
Angular (visitas-joel.component.ts/html y visitas-joel-api.service.ts) → HTTP → NestJS Controller (rutas y sesión) → Service (validaciones) → Repository (SQL parametrizado mediante pg) → PostgreSQL. El proyecto usa Prisma en otros módulos; este módulo usa pg y DATABASE_URL común. Agenda, filtros y contadores se calculan a partir de la lista real obtenida del backend, sin datos simulados.

## 6. Base de datos y diccionario
Relaciones: usuario 1:N trabajo; perfil_trabajador 1:N propuesta; trabajo 1:N propuesta; propuesta 1:0..1 servicio; servicio 1:N visita; visita 1:N reprogramacion_visita; perfil_trabajador 1:N disponibilidad; usuario 1:N cancelaciones.
| Tabla/campo | Tipo | Significado |
|---|---|---|
| visita.id_visita | integer PK | Identificador |
| visita.id_servicio | integer FK | Servicio asociado |
| visita.fecha_inicio / fecha_fin | timestamptz | Intervalo reservado |
| visita.estado | enum | programada, realizada, cancelada |
| visita.motivo_cancelacion | varchar(500), nullable | Motivo |
| visita.fecha_cancelacion | timestamptz, nullable | Fecha de cancelación |
| visita.id_cancelado_por | integer FK usuario, nullable | Autor |
| disponibilidad.id_reparador | integer FK | Trabajador |
| disponibilidad.dia_semana | smallint | 1 lunes a 7 domingo |
| disponibilidad.hora_inicio / hora_fin | time | Intervalo laboral |
| reprogramacion_visita.id_reprogramacion | integer PK | Solicitud |
| reprogramacion_visita.id_visita | integer FK | Visita |
| reprogramacion_visita.id_solicitante / id_revisor | integer FK usuario | Solicitante y revisor |
| reprogramacion_visita.fecha_anterior_inicio/fin, fecha_nueva_inicio/fin | timestamptz | Fechas antes y después |
| reprogramacion_visita.motivo | varchar(500) | Justificación |
| reprogramacion_visita.estado | varchar(12) | pendiente, aprobada, rechazada, cancelada |
| reprogramacion_visita.fecha_solicitud / fecha_respuesta | timestamptz | Auditoría |

Migraciones: 20261127_reprogramacion_visita.sql y 20261213_cancelacion_visita.sql. Las columnas de cancelación son opcionales para visitas antiguas u otros módulos. El índice parcial existente permite solo una solicitud pendiente por visita. La nueva migración añade el estado cancelada al historial y no modifica pagos.

## 7. API REST
Base del backend: `/reprogramaciones-visita` (desde Angular `/api/reprogramaciones-visita`, mediante proxy). Todas las rutas requieren `Authorization: Bearer <token>`; el usuario se deriva de la sesión.
| Método y ruta relativa | Entrada | Resultado esperado |
|---|---|---|
| GET /servicios | — | 200 servicios activos propios |
| GET /visitas | — | 200 visitas propias y datos de cancelación |
| GET /servicios/:id/horarios-libres | fecha YYYY-MM-DD | 200 arreglo inicio/fin ISO |
| GET /visitas/:id/horarios-libres | fecha YYYY-MM-DD | 200 horarios para reprogramar; excluye la reserva propia y el intervalo idéntico |
| GET /visitas/:id/historial | id de visita | 200 historial |
| POST /visitas | id_servicio, fecha_inicio, fecha_fin | 201 visita |
| POST /visitas/:id/solicitudes | fecha_inicio, fecha_fin, motivo | 201 solicitud pendiente |
| PATCH /solicitudes/:id/responder | decision: aprobar/rechazar | 200 solicitud actualizada |
| PATCH /visitas/:id/cancelar | motivo | 200 visita cancelada |

Errores: 400 formato, fecha, motivo o regla laboral inválida; 401 sesión no válida; 403 usuario ajeno o autoaprobación; 404 registro inexistente; 409 choque, estado incompatible o solicitud respondida.

## 8. Pruebas y evidencias
Desde backend-prisma, con PostgreSQL de pruebas activo y .env configurado:
```bash
node scripts/migrar-visitas.cjs
npm run build
node tests/disponibilidad.test.cjs
node tests/horarios-libres.test.cjs
node tests/gestion-visitas.test.cjs
```
Desde codigo/arregla-ya/frontend: `npm run build`.

| Conjunto | Casos | Estado previo a instalación |
|---|---:|---|
| Disponibilidad laboral | 7 | 7/7 confirmadas el 7 de diciembre |
| Horarios libres | 10 | 10/10 aprobadas el 13 de diciembre |
| Gestión de visitas | 10 | 10/10 aprobadas el 13 de diciembre |

Las pruebas usan tablas temporales y una sesión de PostgreSQL. No comprueban HTTP ni concurrencia real; gestión-visitas sustituye el envoltorio transaccional por la sesión de pruebas. No se modifican registros permanentes de las pruebas. Casos de gestión: selección excluye la reserva propia; permisos; aprobación por la otra parte; motivo inválido; usuario ajeno; persistencia de cancelación; cierre de solicitud pendiente; liberación y nueva reserva; estados incompatibles; listado autorizado.

Pruebas manuales pendientes: abrir /visitas como cliente con servicio activo, elegir lunes laboral; consultar horas, programar y revisar agenda/filtros; solicitar cambio y entrar como trabajador para aprobar; cancelar con motivo, verificar historial y disponibilidad; comprobar totales y acceso con otra cuenta. Adjuntar capturas de pantalla y terminal reales. No usar imágenes de prototipo como evidencia.

## 9. Instalación y contribuciones
Usar el README grupal, las dependencias del repositorio, PostgreSQL y variables DATABASE_URL y SESSION_SECRET sin publicar secretos. Aplicar migraciones con el script; por defecto exige la BD arreglaya_pruebas. Para otra BD del equipo autorizada, usar `node scripts/migrar-visitas.cjs --base=NOMBRE_CONFIRMADO` previa copia de seguridad. Backend: npm run start:dev. Frontend: npm start. En Codespaces, reenviar 4200; backend 3000 y base local 5433 según configuración anterior.

Rama: https://github.com/mcccpy/proyecto_sis_info/tree/joel-torrico

PR: https://github.com/mcccpy/proyecto_sis_info/pull/5

Aportes previos: https://github.com/mcccpy/proyecto_sis_info/commit/6ab5ecf y https://github.com/mcccpy/proyecto_sis_info/commit/d5c9d9e. Añadir el enlace al nuevo commit después de verificar y subir. Se utilizó IA como apoyo; el estudiante debe revisar, probar y comprender los cambios.

## 10. Limitaciones, conclusiones y siguientes pasos
La gestión unifica la agenda y el control de disponibilidad, preservando historial y evitando tocar pagos. Falta validar la integración con las ramas del equipo y la base definitiva, confirmar la disponibilidad semanal real (el módulo de perfil existente puede guardar solo el lunes al crear desde texto libre), adjuntar evidencias y llevar los diagramas/documentación al PDF grupal. No se cambian perfiles ni autenticación general. Los estados realizados y cancelados por otros módulos deben ser coherentes con el flujo grupal.
