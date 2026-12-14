import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const isProduction = process.env.NODE_ENV === 'production';
  const jwtSecret = process.env.JWT_SECRET?.trim();

  if (!jwtSecret || jwtSecret.length < 32 || /^CAMBIAR/i.test(jwtSecret)) {
    throw new Error('Configura JWT_SECRET con 32 caracteres aleatorios o más en backend/.env');
  }

  if (isProduction) {
    const required = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'CORS_ORIGIN'];
    const missing = required.filter(key => !process.env[key]?.trim());

    if (missing.length) {
      throw new Error(`Faltan variables obligatorias de producción: ${missing.join(', ')}`);
    }
  }

  const app = await NestFactory.create(AppModule);
  const origins = (process.env.CORS_ORIGIN || 'http://localhost:4200')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

  if (isProduction && origins.includes('*')) {
    throw new Error('CORS_ORIGIN no puede usar * en producción');
  }

  app.enableCors({
    origin: origins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
  });

  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true
  }));

  app.enableShutdownHooks();

  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT debe ser un puerto válido entre 1 y 65535');
  }

  await app.listen(port);
  console.log(`ARREGLA YA API disponible en el puerto ${port}`);
}

bootstrap().catch(error => {
  console.error('No se pudo iniciar ARREGLA YA:', error);
  process.exit(1);
});
