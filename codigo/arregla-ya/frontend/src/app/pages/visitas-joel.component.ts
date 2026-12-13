import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService, mensajeError } from '../core/api';
import {
  HorarioLibre, HistorialVisita, ServicioTecnico, VisitaTecnica, VisitasJoelApiService,
} from '../core/visitas-joel-api.service';

@Component({
  selector: 'app-visitas-joel',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './visitas-joel.component.html',
  styles: [`
    .visitas-panel { margin-top: 18px; padding: 20px; }
    .visita-card { border: 1px solid #d4d6e7; border-radius: 12px; padding: 18px;
      margin-top: 14px; background: white; color: #151936; }
    .visita-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px,1fr)); gap: 14px; }
    .visita-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px,1fr)); gap: 12px; }
    .visita-form label { display: flex; flex-direction: column; gap: 6px; }
    .visita-form input, .visita-form select, .visita-form textarea {
      min-width: 0; padding: 10px; border: 1px solid #c7cada; border-radius: 8px;
      background: white; color: #151936; font: inherit; }
    .visita-botones { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
    .visita-mensaje { padding: 12px; margin: 12px 0; border-radius: 8px; background: #f0f1ff; }
    .visita-error { background: #fff0f0; color: #9b1825; }
    .visita-exito { background: #eefbea; color: #245e23; }
    .historial-item { padding: 12px 0; border-bottom: 1px solid #ddd; }
    .muted { opacity: .75; }
    .agenda { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin-top: 14px; }
    .agenda-dia, .resumen-visita { border: 1px solid #d4d6e7; border-radius: 10px; padding: 12px; background: white; color: #151936; }
    .agenda-item { border-left: 4px solid #6941c6; margin-top: 8px; padding: 6px; background: #f4f2ff; overflow-wrap: anywhere; }
    .agenda-item.realizada { border-color: #26803b; }
    .agenda-item.cancelada { border-color: #b42939; }
    .resumen-visita strong { display: block; font-size: 1.5rem; }
    .cancelar-form { margin-top: 16px; border-top: 1px solid #ddd; padding-top: 12px; }
  `],
})
export class VisitasJoelComponent implements OnInit {
  auth = inject(AuthService);
  private api = inject(VisitasJoelApiService);

  // signal() hace que Angular actualice el HTML al cambiar los datos.
  servicios = signal<ServicioTecnico[]>([]);
  visitas = signal<VisitaTecnica[]>([]);
  historial = signal<HistorialVisita[]>([]);
  seleccionada = signal<number | null>(null);
  cargando = signal(false);
  ocupado = signal(false);
  error = signal('');
  exito = signal('');

  filtroEstado = signal('');
  filtroFecha = signal('');
  semanaInicio = signal(this.inicioSemana(this.fechaLocal(new Date().toISOString()).slice(0, 10)));
  resumen = computed(() => ({
    programadas: this.visitas().filter(v => v.estado === 'programada').length,
    realizadas: this.visitas().filter(v => v.estado === 'realizada').length,
    canceladas: this.visitas().filter(v => v.estado === 'cancelada').length,
  }));
  visitasFiltradas = computed(() => this.visitas().filter(v =>
    (!this.filtroEstado() || v.estado === this.filtroEstado()) &&
    (!this.filtroFecha() || this.fechaLocal(v.fecha_inicio).slice(0, 10) === this.filtroFecha())
  ));
  diasSemana = computed(() => ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((nombre, i) => {
    const fecha = this.sumarDias(this.semanaInicio(), i);
    const visitas = this.visitas().filter(v => this.fechaLocal(v.fecha_inicio).slice(0, 10) === fecha)
      .sort((a,b) => new Date(a.fecha_inicio).getTime() - new Date(b.fecha_inicio).getTime());
    return { nombre, fecha, visitas };
  }));

  fechaReprogramacion = '';
  horariosReprogramacion = signal<HorarioLibre[]>([]);
  buscandoReprogramacion = signal(false);
  reprogramacionConsultada = signal(false);
  private numeroReprogramacion = 0;
  private numeroHistorial = 0;
  motivoCancelacion = '';

  private sumarDias(fecha: string, dias: number): string {
    const valor = new Date(fecha + 'T00:00:00Z');
    valor.setUTCDate(valor.getUTCDate() + dias);
    return valor.toISOString().slice(0, 10);
  }

  private inicioSemana(fecha: string): string {
    const dia = new Date(fecha + 'T00:00:00Z').getUTCDay();
    return this.sumarDias(fecha, -((dia + 6) % 7));
  }

  moverSemana(direccion: number) {
    this.semanaInicio.update(fecha => this.sumarDias(fecha, direccion * 7));
  }

  semanaActual() {
    this.semanaInicio.set(this.inicioSemana(this.fechaLocal(new Date().toISOString()).slice(0, 10)));
  }

  // Campos del formulario para crear una primera visita.
  horarios = signal<HorarioLibre[]>([]);
  consultandoHorarios = signal(false);
  consultaRealizada = signal(false);
  fechaConsulta = '';
  private numeroConsulta = 0;

  idServicio = 0;
  inicioInicial = '';
  finInicial = '';

  // Campos del formulario de reprogramacion.
  nuevoInicio = '';
  nuevoFin = '';
  motivo = '';

  async ngOnInit() {
    if (this.puedeEntrar()) await this.cargarDatos();
  }

  puedeEntrar() {
    const rol = this.auth.usuario()?.rol;
    return rol === 'CLIENTE' || rol === 'TRABAJADOR';
  }

  async cargarDatos() {
    this.cargando.set(true);
    this.error.set('');
    try {
      // Ambos listados vienen de PostgreSQL, no de arrays de prueba.
      this.servicios.set(await this.api.servicios());
      this.visitas.set(await this.api.visitas());
      const id = this.seleccionada();
      if (id !== null) {
        const numero = ++this.numeroHistorial;
        const historial = await this.api.historial(id);
        if (numero === this.numeroHistorial) this.historial.set(historial);
      }
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  // Los formularios y la agenda usan siempre la hora de Bolivia (UTC-4).
  private aIso(valor: string): string {
    const fecha = new Date(valor + '-04:00');
    if (!valor || !Number.isFinite(fecha.getTime())) {
      throw new Error('Debes seleccionar fecha y hora validas');
    }
    return fecha.toISOString();
  }

  private mensaje(error: unknown): string {
    if (error instanceof HttpErrorResponse) return mensajeError(error);
    if (error instanceof Error) return error.message;
    return mensajeError(error);
  }


  limpiarHorarios() {
    this.numeroConsulta++;
    this.horarios.set([]);
    this.consultaRealizada.set(false);
    this.consultandoHorarios.set(false);
    this.inicioInicial = '';
    this.finInicial = '';
  }

  async consultarHorarios() {
    this.limpiarHorarios();
    this.error.set('');

    if (!this.idServicio || !this.fechaConsulta) {
      this.error.set('Selecciona un servicio y una fecha');
      return;
    }

    const numero = this.numeroConsulta;
    this.consultandoHorarios.set(true);

    try {
      const horarios = await this.api.horariosLibres(
        this.idServicio, this.fechaConsulta
      );

      if (numero === this.numeroConsulta) {
        this.horarios.set(horarios);
        this.consultaRealizada.set(true);
      }
    } catch (error) {
      if (numero === this.numeroConsulta) {
        this.error.set(this.mensaje(error));
      }
    } finally {
      if (numero === this.numeroConsulta) {
        this.consultandoHorarios.set(false);
      }
    }
  }

  private fechaLocal(valor: string): string {
    const fecha = new Date(valor);
    const local = new Date(
      fecha.getTime() - 4 * 60 * 60 * 1000
    );

    return local.toISOString().slice(0, 16);
  }

  elegirHorario(horario: HorarioLibre) {
    this.inicioInicial = this.fechaLocal(horario.inicio);
    this.finInicial = this.fechaLocal(horario.fin);
  }

  async programar() {
    this.error.set(''); this.exito.set('');
    this.ocupado.set(true);
    try {
      if (this.idServicio <= 0) throw new Error('Elige un servicio primero');
      await this.api.programar(this.idServicio,
        this.aIso(this.inicioInicial), this.aIso(this.finInicial));
      this.exito.set('Visita inicial programada correctamente.');
      this.limpiarHorarios();
      await this.cargarDatos();
    } catch (error) {
      this.error.set(this.mensaje(error));
    } finally {
      this.ocupado.set(false);
    }
  }

  limpiarReprogramacion() {
    this.numeroReprogramacion++;
    this.horariosReprogramacion.set([]);
    this.reprogramacionConsultada.set(false);
    this.buscandoReprogramacion.set(false);
    this.nuevoInicio = ''; this.nuevoFin = '';
  }

  async consultarReprogramacion(idVisita: number) {
    this.limpiarReprogramacion();
    this.error.set('');
    if (!this.fechaReprogramacion) {
      this.error.set('Selecciona una fecha para reprogramar');
      return;
    }
    const numero = this.numeroReprogramacion;
    this.buscandoReprogramacion.set(true);
    try {
      const horarios = await this.api.horariosReprogramacion(idVisita, this.fechaReprogramacion);
      if (numero === this.numeroReprogramacion && this.seleccionada() === idVisita) {
        this.horariosReprogramacion.set(horarios);
        this.reprogramacionConsultada.set(true);
      }
    } catch (error) {
      if (numero === this.numeroReprogramacion) this.error.set(this.mensaje(error));
    } finally {
      if (numero === this.numeroReprogramacion) this.buscandoReprogramacion.set(false);
    }
  }

  elegirReprogramacion(h: HorarioLibre) {
    this.nuevoInicio = this.fechaLocal(h.inicio);
    this.nuevoFin = this.fechaLocal(h.fin);
  }

  async cancelarVisita(idVisita: number) {
    this.error.set(''); this.exito.set('');
    const motivo = this.motivoCancelacion.trim();
    if (motivo.length < 5 || motivo.length > 500) {
      this.error.set('Escribe un motivo de 5 a 500 caracteres');
      return;
    }
    this.ocupado.set(true);
    try {
      await this.api.cancelar(idVisita, motivo);
      this.motivoCancelacion = '';
      this.limpiarHorarios(); this.limpiarReprogramacion();
      await this.cargarDatos();
      this.exito.set('Visita cancelada. Su horario queda libre si no existe otra reserva.');
    } catch (error) {
      this.error.set(this.mensaje(error));
    } finally {
      this.ocupado.set(false);
    }
  }

  // Abrimos el historial de una visita. Contiene tambien las solicitudes pendientes.
  async abrirHistorial(idVisita: number) {
    this.error.set(''); this.exito.set('');
    const numero = ++this.numeroHistorial;
    this.limpiarReprogramacion();
    this.fechaReprogramacion = ''; this.motivo = ''; this.motivoCancelacion = '';
    this.historial.set([]);
    if (this.seleccionada() === idVisita) {
      this.seleccionada.set(null);
      return;
    }
    this.seleccionada.set(idVisita);
    try {
      const historial = await this.api.historial(idVisita);
      if (numero === this.numeroHistorial) this.historial.set(historial);
    } catch (error) {
      if (numero === this.numeroHistorial) this.error.set(mensajeError(error));
    }
  }

  async solicitar(idVisita: number) {
    this.error.set(''); this.exito.set('');
    this.ocupado.set(true);
    try {
      await this.api.solicitar(idVisita,
        this.aIso(this.nuevoInicio), this.aIso(this.nuevoFin), this.motivo.trim());
      this.exito.set('Solicitud enviada. La otra persona debe responder.');
      this.limpiarReprogramacion(); this.motivo = '';
      this.historial.set(await this.api.historial(idVisita));
    } catch (error) {
      this.error.set(this.mensaje(error));
    } finally {
      this.ocupado.set(false);
    }
  }

  async responder(idSolicitud: number, decision: 'aprobar' | 'rechazar') {
    this.error.set(''); this.exito.set('');
    this.ocupado.set(true);
    try {
      await this.api.responder(idSolicitud, decision);
      this.exito.set(decision === 'aprobar' ? 'Horario actualizado.' : 'Solicitud rechazada.');
      this.limpiarHorarios(); this.limpiarReprogramacion();
      await this.cargarDatos();
    } catch (error) {
      this.error.set(this.mensaje(error));
    } finally {
      this.ocupado.set(false);
    }
  }
}
