import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { SesionService } from './sesion.service';
import { UnauthorizedException } from '@nestjs/common';

test('JWT valido, token alterado, ausencia de token y vencimiento', () => {
  const anterior=process.env['SESSION_SECRET'];
  process.env['SESSION_SECRET']='secreto-solo-prueba-local-2026-no-produccion';
  try {
    const s=new SesionService(), t=s.crear(7);
    assert.equal(t.split('.').length,3);
    assert.equal(s.verificar('Bearer '+t),7);
    assert.throws(()=>s.verificar(undefined),UnauthorizedException);
    const [h,d,f]=t.split('.');
    const alterado=(f[0]==='a'?'b':'a')+f.slice(1);
    assert.throws(()=>s.verificar('Bearer '+h+'.'+d+'.'+alterado),UnauthorizedException);
    const viejo=Buffer.from(JSON.stringify({sub:7,exp:1})).toString('base64url');
    const firma=createHmac('sha256',process.env['SESSION_SECRET']!).update(h+'.'+viejo).digest('base64url');
    assert.throws(()=>s.verificar('Bearer '+h+'.'+viejo+'.'+firma),UnauthorizedException);
  } finally { if(anterior===undefined) delete process.env['SESSION_SECRET']; else process.env['SESSION_SECRET']=anterior; }
});
