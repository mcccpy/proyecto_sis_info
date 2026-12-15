import { Component, inject, OnInit, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService, mensajeError } from '../core/api';
import { ResumenDevolucionesPago } from '../core/models';

interface PagoVista { idPago:number; idServicio:number; monto:string; metodo:string; estado:string; titulo:string; idCliente:number; idReparador:number }
interface ServicioVista { id_servicio:number; titulo:string }
@Component({
  selector:'app-pagos', standalone:true, imports:[FormsModule],
  template: `
  <main class="page shell">
    <div class="page-top"><div><span class="kicker">GESTIÓN DE PAGOS</span><h1>Pagos y devoluciones parciales</h1><p class="subtle">Registro en PostgreSQL. No realiza transferencias de dinero.</p></div></div>
    @if (error()) {<div class="alert error">{{error()}}</div>}
    @if (exito()) {<div class="alert success">{{exito()}}</div>}
    @if (auth.usuario()?.rol === 'CLIENTE' || auth.usuario()?.rol === 'EMPRESA') {
      <section class="panel form-card">
        <h2>Declarar un pago</h2>
        <form (ngSubmit)="declarar()" class="form-grid">
          <label>Servicio<select name="servicio" [(ngModel)]="idServicio" required><option [ngValue]="0">Selecciona un servicio activo</option>@for (s of servicios(); track s.id_servicio) {<option [ngValue]="s.id_servicio">#{{s.id_servicio}} · {{s.titulo}}</option>}</select></label>
          <label>Monto (Bs)<input name="monto" type="number" min="0.01" step="0.01" required [(ngModel)]="monto"></label>
          <label>Método<select name="metodo" [(ngModel)]="metodo"><option value="efectivo">Efectivo</option><option value="qr">QR</option><option value="transferencia">Transferencia</option></select></label>
          <label>Referencia o URL del comprobante<input name="comprobante" required [(ngModel)]="comprobante"></label>
          <button class="btn btn-primary" [disabled]="ocupado()">Declarar pago</button>
        </form>
      </section>
    }
    <section class="panel" style="margin-top:20px">
      <div class="result-title"><h2>Pagos registrados</h2><button class="btn btn-outline btn-sm" (click)="cargar()" [disabled]="ocupado()">Actualizar</button></div>
      @for (p of pagos(); track p.idPago) {
        <article class="job-card" style="margin:12px 0">
          <h3>Pago #{{p.idPago}} · {{p.titulo}}</h3><p>Servicio #{{p.idServicio}} · Bs {{p.monto}} · {{p.metodo}} · Estado: {{p.estado}}</p>
          <div class="job-actions">
            @if (auth.usuario()?.rol==='TRABAJADOR' && auth.usuario()?.id===p.idReparador && p.estado==='declarado') {
              <button class="btn btn-primary btn-sm" (click)="confirmar(p)" [disabled]="ocupado()">Confirmar recepción</button>
            }
            @if (auth.usuario()?.rol==='ADMIN' && (p.estado==='declarado'||p.estado==='confirmado')) {
              <button class="btn btn-primary btn-sm" (click)="auditar(p,'aprobado')" [disabled]="ocupado()">Aprobar</button>
              <button class="btn btn-outline btn-sm" (click)="auditar(p,'rechazado')" [disabled]="ocupado()">Rechazar</button>
            }
            <button class="btn btn-outline btn-sm" (click)="verDevoluciones(p)" [disabled]="ocupado()">Ver devoluciones y saldo</button>
          </div>
          @if (seleccionado()===p.idPago) {
            @if (resumen(); as r) {
              <p>Pagado: Bs {{r.monto_pago}} · Devuelto: Bs {{r.total_devuelto}} · Saldo disponible: Bs {{r.saldo_disponible}}</p>
              @for (d of r.devoluciones; track d.idDevolucion) {<p>Devolución #{{d.idDevolucion}} · Bs {{d.monto}} · {{d.motivo}}</p>}
              @if (puedeDevolver(p) && r.saldo_disponible>0) {
                <form class="form-grid" (ngSubmit)="devolver(p)">
                  <label>Monto a devolver (Bs)<input name="devolucion" type="number" min="0.01" [max]="r.saldo_disponible" step="0.01" required [(ngModel)]="montoDevolucion"></label>
                  <label>Motivo<input name="motivo" minlength="5" required [(ngModel)]="motivo"></label>
                  <button class="btn btn-primary" [disabled]="ocupado()">Registrar devolución parcial</button>
                </form>
              }
            }
          }
        </article>
      } @empty {<p class="empty">No hay pagos registrados para tu cuenta.</p>}
    </section>
  </main>
  `
})
export class PagosComponent implements OnInit {
  auth=inject(AuthService); private http=inject(HttpClient);
  pagos=signal<PagoVista[]>([]); servicios=signal<ServicioVista[]>([]);
  error=signal(''); exito=signal(''); ocupado=signal(false);
  seleccionado=signal<number|null>(null); resumen=signal<ResumenDevolucionesPago|null>(null);
  idServicio=0; monto:number|null=null; metodo='efectivo'; comprobante='';
  montoDevolucion:number|null=null; motivo='';
  ngOnInit(){void this.cargar();}
  private async ejecutar(accion:()=>Promise<void>){
    this.ocupado.set(true); this.error.set(''); this.exito.set('');
    try{await accion();}catch(e){this.error.set(e instanceof Error && !(e instanceof HttpErrorResponse) ? e.message : mensajeError(e));}finally{this.ocupado.set(false);}
  }
  private async actualizar(){
    this.pagos.set(await firstValueFrom(this.http.get<PagoVista[]>('/api/pago')));
    if(this.auth.usuario()?.rol==='CLIENTE'||this.auth.usuario()?.rol==='EMPRESA'){
      this.servicios.set(await firstValueFrom(this.http.get<ServicioVista[]>('/api/reprogramaciones-visita/servicios')));
    }
  }
  cargar(){return this.ejecutar(()=>this.actualizar());}
  declarar(){return this.ejecutar(async()=>{
    if(!this.idServicio||!this.monto||!this.comprobante.trim()) throw new Error('Completa los datos del pago');
    await firstValueFrom(this.http.post('/api/pago/declarar',{id_cliente:this.auth.usuario()?.id,id_servicio:this.idServicio,monto:this.monto,metodo:this.metodo,comprobante_url:this.comprobante.trim()}));
    this.monto=null;this.comprobante=''; await this.actualizar();this.exito.set('Pago declarado. Espera confirmación.');
  });}
  confirmar(p:PagoVista){return this.ejecutar(async()=>{
    await firstValueFrom(this.http.patch('/api/pago/'+p.idPago+'/confirmar',{id_reparador:this.auth.usuario()?.id}));
    await this.actualizar();this.exito.set('Pago confirmado.');
  });}
  auditar(p:PagoVista,estado:'aprobado'|'rechazado'){return this.ejecutar(async()=>{
    await firstValueFrom(this.http.patch('/api/pago/'+p.idPago+'/auditar',{id_admin:this.auth.usuario()?.id,estado}));
    await this.actualizar();this.exito.set('Dictamen registrado.');
  });}
  verDevoluciones(p:PagoVista){return this.ejecutar(async()=>{
    this.seleccionado.set(p.idPago);this.resumen.set(null);this.montoDevolucion=null;this.motivo='';
    this.resumen.set(await firstValueFrom(this.http.get<ResumenDevolucionesPago>('/api/pago/'+p.idPago+'/devoluciones')));
  });}
  puedeDevolver(p:PagoVista){
    const u=this.auth.usuario();
    return ['confirmado','aprobado'].includes(p.estado) && (u?.rol==='ADMIN'||(u?.rol==='TRABAJADOR'&&u.id===p.idReparador));
  }
  devolver(p:PagoVista){return this.ejecutar(async()=>{
    if(!this.montoDevolucion||this.motivo.trim().length<5)throw new Error('Monto y motivo válidos son obligatorios');
    this.resumen.set(await firstValueFrom(this.http.post<ResumenDevolucionesPago>('/api/pago/'+p.idPago+'/devoluciones',{monto:this.montoDevolucion,motivo:this.motivo.trim()})));
    this.montoDevolucion=null;this.motivo='';this.exito.set('Devolución registrada.');
  });}
}
