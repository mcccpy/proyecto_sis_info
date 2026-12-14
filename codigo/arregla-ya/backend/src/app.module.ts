
import { Module, Controller, Get } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';

import {
  Usuario,
  PerfilTrabajador,
  Solicitud,
  Propuesta,
  Categoria,
  Calificacion
} from './entities';

import {
  AuthController,
  AuthService,
  JwtAuthGuard,
  RolesGuard
} from './auth/auth';

import {
  CatalogoController,
  CatalogoService
} from './catalogo/catalogo';

import {
  TrabajadoresController,
  TrabajadoresService
} from './trabajadores/trabajadores';

import {
  SolicitudesController,
  SolicitudesService
} from './solicitudes/solicitudes';

import {
  PropuestasController,
  PropuestasService
} from './propuestas/propuestas';

import {
  CalificacionesController,
  CalificacionesService
} from './calificaciones/calificaciones';

@Controller('health')
class HealthController {
  @Get()
  check() {
    return {
      ok: true,
      proyecto: 'ARREGLA YA',
      version: '0.1.0'
    };
  }
}

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 5432),
      username: process.env.DB_USER || 'arreglaya',
      password: process.env.DB_PASSWORD || 'arreglaya_local',
      database: process.env.DB_NAME || 'arreglaya',

      entities: [
        Usuario,
        PerfilTrabajador,
        Solicitud,
        Propuesta,
        Categoria,
        Calificacion
      ],

      // Nunca modificar automáticamente el esquema de una base de producción.
      synchronize: process.env.NODE_ENV !== 'production',
      retryAttempts: 3,
      retryDelay: 1000
    }),

    TypeOrmModule.forFeature([
      Usuario,
      PerfilTrabajador,
      Solicitud,
      Propuesta,
      Categoria,
      Calificacion
    ]),

    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: '8h' }
    })
  ],

  controllers: [
    HealthController,
    AuthController,
    CatalogoController,
    TrabajadoresController,
    SolicitudesController,
    PropuestasController,
    CalificacionesController
  ],

  providers: [
    AuthService,
    JwtAuthGuard,
    RolesGuard,
    CatalogoService,
    TrabajadoresService,
    SolicitudesService,
    PropuestasService,
    CalificacionesService
  ]
})
export class AppModule {}
