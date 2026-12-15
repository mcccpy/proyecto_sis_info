import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
const CABECERA = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
/** JWT HS256 compatible con los consumidores actuales de SesionService. */
@Injectable()
export class SesionService {
  private obtenerClave(): string {
    const clave = process.env['SESSION_SECRET'];
    if (!clave || clave.length < 32 || /^CAMBIAR/i.test(clave)) throw new Error('Configura SESSION_SECRET (minimo 32 caracteres aleatorios) en backend-prisma/.env');
    return clave;
  }
  crear(idUsuario: number): string {
    if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) throw new UnauthorizedException('Identificador de usuario invalido');
    const ahora = Math.floor(Date.now()/1000);
    const datos = Buffer.from(JSON.stringify({ sub: idUsuario, iat: ahora, exp: ahora + 8*60*60 })).toString('base64url');
    const mensaje = CABECERA + '.' + datos;
    return mensaje + '.' + createHmac('sha256', this.obtenerClave()).update(mensaje).digest('base64url');
  }
  verificar(cabecera: string | undefined): number {
    if (!cabecera?.startsWith('Bearer ')) throw new UnauthorizedException('Debes iniciar sesion');
    const partes = cabecera.slice(7).trim().split('.');
    if (partes.length !== 3 || partes[0] !== CABECERA || !partes.every(p => /^[A-Za-z0-9_-]+$/.test(p))) throw new UnauthorizedException('Sesion invalida');
    const esperada = createHmac('sha256', this.obtenerClave()).update(partes[0]+'.'+partes[1]).digest();
    const recibida = Buffer.from(partes[2], 'base64url');
    if (recibida.toString('base64url') !== partes[2] || recibida.length !== esperada.length || !timingSafeEqual(recibida,esperada)) throw new UnauthorizedException('Sesion invalida');
    try {
      const p = JSON.parse(Buffer.from(partes[1],'base64url').toString('utf8')) as {sub?:unknown; exp?:unknown};
      if (typeof p.sub !== 'number' || !Number.isSafeInteger(p.sub) || p.sub <= 0 || typeof p.exp !== 'number' || !Number.isSafeInteger(p.exp) || p.exp <= Math.floor(Date.now()/1000)) throw new Error('invalido');
      return p.sub;
    } catch { throw new UnauthorizedException('Sesion invalida o vencida'); }
  }
}
