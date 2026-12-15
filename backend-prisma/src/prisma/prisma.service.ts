import { Injectable } from '@nestjs/common';
import { db } from './db';

export type PrismaQueryContext = Pick<typeof db, 'orm'>;

/** Expone el cliente de base de datos mediante la inyeccion de dependencias de Nest. */
@Injectable()
export class PrismaService {
  readonly db = db;
}