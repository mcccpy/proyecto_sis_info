import { Body, Controller, ForbiddenException, Get, Headers, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { SesionService } from '../../auth/sesion.service';
import { PagoService } from './pago.service';
import { DeclararPagoDto } from './dto/declarar-pago.dto';
import { ConfirmarPagoDto } from './dto/confirmar-pago.dto';
import { DictamenPagoAdminDto } from './dto/dictamen-pago-admin.dto';
import { CrearDevolucionParcialDto } from './dto/crear-devolucion-parcial.dto';

@Controller('pago')
export class PagoController {
  constructor(private readonly pagoService: PagoService, private readonly sesiones: SesionService) {}
  private actor(token: string | undefined, declarado?: number) {
    const id = this.sesiones.verificar(token);
    if (declarado !== undefined && declarado !== id) throw new ForbiddenException('El usuario indicado no coincide con la sesion');
    return id;
  }
  @Post('declarar')
  declararPago(@Body() datos: DeclararPagoDto, @Headers('authorization') token?: string) {
    this.actor(token, datos.id_cliente);
    return this.pagoService.declararPago(datos);
  }
  @Patch(':id_pago/confirmar')
  confirmarPago(@Param('id_pago', ParseIntPipe) id: number, @Body() datos: ConfirmarPagoDto, @Headers('authorization') token?: string) {
    this.actor(token, datos.id_reparador);
    return this.pagoService.confirmarPago(id, datos);
  }
  @Patch(':id_pago/auditar')
  auditar(@Param('id_pago', ParseIntPipe) id: number, @Body() datos: DictamenPagoAdminDto, @Headers('authorization') token?: string) {
    this.actor(token, datos.id_admin);
    return this.pagoService.aprobarORechazarPagoAdmin(id, datos);
  }
  @Get(':id_pago/devoluciones')
  async listarDevoluciones(@Param('id_pago', ParseIntPipe) id: number, @Headers('authorization') token?: string) {
    await this.pagoService.verificarAccesoPago(id, this.actor(token));
    return this.pagoService.listarDevolucionesPorPago(id);
  }
  @Post(':id_pago/devoluciones')
  async registrarDevolucion(@Param('id_pago', ParseIntPipe) id: number, @Body() datos: CrearDevolucionParcialDto, @Headers('authorization') token?: string) {
    await this.pagoService.verificarAccesoPago(id, this.actor(token), true);
    return this.pagoService.registrarDevolucionParcial(id, datos);
  }
  @Get()
  listar(@Headers('authorization') token?: string) {
    return this.pagoService.listarPagosUsuario(this.actor(token));
  }
  @Get(':id')
  async obtener(@Param('id', ParseIntPipe) id: number, @Headers('authorization') token?: string) {
    await this.pagoService.verificarAccesoPago(id, this.actor(token));
    return this.pagoService.obtenerPorId(id);
  }
}
