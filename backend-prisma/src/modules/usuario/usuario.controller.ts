import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  ForbiddenException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AgregarRolDto } from './dto/agregar-rol.dto';
import { AsignarRevocarRolDto } from './dto/asignar-revocar-rol.dto';
import { CambiarModoRolDto } from './dto/cambiar-modo-rol.dto';
import { CrearRolAdminDto } from './dto/crear-rol-admin.dto';
import {
  DictamenDocumentoDto,
  DictamenReparadorDto,
} from './dto/dictamen-admin.dto';
import {
  ConsultaAdminDto,
  FiltroDocumentosClientesDto,
  FiltroModeracionReparadoresDto,
} from './dto/filtros-admin.dto';
import { RegistroUsuarioDto } from './dto/registro-usuario.dto';
import { SesionService } from '../../auth/sesion.service';
import { UsuarioService } from './usuario.service';

/** Expone las rutas de cuenta y delega las reglas al servicio de usuarios. */
@Controller('usuario')
export class UsuarioController {
  constructor(
    private readonly usuarioService: UsuarioService,
    private readonly sesiones: SesionService,
  ) {}

  /** Obtiene la identidad exclusivamente desde el token firmado. */
  private obtenerIdAutenticado(autorizacion?: string): number {
    return this.sesiones.verificar(autorizacion);
  }

  /** Impide que una cuenta opere sobre el perfil de otra persona. */
  private verificarPropietario(idSolicitado: number, idAutenticado: number): void {
    if (idSolicitado !== idAutenticado) {
      throw new ForbiddenException('No puedes modificar la cuenta de otro usuario');
    }
  }

  /** Registra una cuenta con el rol elegido durante el alta. */
  @Post('registro')
  registrar(@Body() datosRegistro: RegistroUsuarioDto) {
    return this.usuarioService.registrarUsuario(datosRegistro);
  }

  /** Lista solicitudes de inscripción priorizando las que esperan revisión. */
  @Get('admin/reparadores')
  listarSolicitudesReparadores(
    @Headers('authorization') autorizacion: string | undefined,
    @Query() filtros: FiltroModeracionReparadoresDto,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.listarSolicitudesReparadores(
      id_admin,
      { ...filtros, id_admin },
    );
  }

  /** Devuelve el detalle administrativo de un perfil reparador. */
  @Get('admin/reparadores/:id_reparador')
  obtenerDetalleReparadorAdmin(
    @Param('id_reparador', ParseIntPipe) id_reparador: number,
    @Headers('authorization') autorizacion: string | undefined,
    @Query() _consulta_admin: ConsultaAdminDto,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.obtenerDetalleReparadorAdmin(
      id_admin,
      id_reparador,
    );
  }

  /** Aprueba o rechaza el perfil profesional de un reparador. */
  @Patch('admin/reparadores/:id_reparador/estado')
  dictaminarPerfilReparador(
    @Param('id_reparador', ParseIntPipe) id_reparador: number,
    @Headers('authorization') autorizacion: string | undefined,
    @Body() dictamen: DictamenReparadorDto,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.dictaminarPerfilReparador(
      id_reparador,
      { ...dictamen, id_admin },
    );
  }

  /** Lista documentos asociados a usuarios que tienen el rol cliente. */
  @Get('admin/documentos-clientes')
  listarDocumentosClientes(
    @Headers('authorization') autorizacion: string | undefined,
    @Query() filtros: FiltroDocumentosClientesDto,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.listarDocumentosClientes(
      id_admin,
      { ...filtros, id_admin },
    );
  }

  /** Aprueba o rechaza un documento de usuario. */
  @Patch('admin/documentos-usuario/:id_documento/estado')
  revisarDocumentoUsuario(
    @Param('id_documento', ParseIntPipe) id_documento: number,
    @Headers('authorization') autorizacion: string | undefined,
    @Body() dictamen: DictamenDocumentoDto,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.revisarDocumentoUsuario(
      id_documento,
      { ...dictamen, id_admin },
    );
  }

  /** Lista los roles existentes después de validar la cuenta administradora. */
  @Get('admin/roles')
  listarRolesAdmin(
    @Headers('authorization') autorizacion: string | undefined,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.listarRolesAdmin(id_admin);
  }

  /** Crea un rol personalizado desde el panel administrativo. */
  @Post('admin/roles')
  crearRolAdmin(
    @Headers('authorization') autorizacion: string | undefined,
    @Body() datos_rol: CrearRolAdminDto,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.crearRolAdmin({ ...datos_rol, id_admin });
  }

  /** Elimina un rol personalizado y conserva protegidos los roles base. */
  @Delete('admin/roles/:id_rol')
  eliminarRolAdmin(
    @Param('id_rol', ParseIntPipe) id_rol: number,
    @Headers('authorization') autorizacion: string | undefined,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.eliminarRolAdmin(id_admin, id_rol);
  }

  /** Asigna un rol existente a una cuenta indicada por el administrador. */
  @Post('admin/usuario-rol')
  asignarRolManualAdmin(
    @Headers('authorization') autorizacion: string | undefined,
    @Body() datos_asignacion: AsignarRevocarRolDto,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.asignarRolManualAdmin({
      ...datos_asignacion,
      id_admin,
    });
  }

  /** Revoca un rol asignado a una cuenta indicada por el administrador. */
  @Delete('admin/usuario-rol')
  revocarRolManualAdmin(
    @Headers('authorization') autorizacion: string | undefined,
    @Body() datos_asignacion: AsignarRevocarRolDto,
  ) {
    const id_admin = this.obtenerIdAutenticado(autorizacion);
    return this.usuarioService.revocarRolManualAdmin({
      ...datos_asignacion,
      id_admin,
    });
  }

  /** Obtiene la cuenta, sus roles, documentos y el perfil profesional asociado. */
  @Get(':id')
  obtenerPorId(@Param('id', ParseIntPipe) idUsuario: number) {
    return this.usuarioService.obtenerUsuario(idUsuario);
  }

  /** Agrega un rol sin quitar los roles que ya tiene la cuenta. */
  @Post(':id/agregar-rol')
  agregarRol(
    @Param('id', ParseIntPipe) idUsuario: number,
    @Headers('authorization') autorizacion: string | undefined,
    @Body() datosNuevoRol: AgregarRolDto,
  ) {
    const idAutenticado = this.obtenerIdAutenticado(autorizacion);
    this.verificarPropietario(idUsuario, idAutenticado);
    return this.usuarioService.agregarRol(idAutenticado, datosNuevoRol);
  }

  /** Selecciona un rol existente para la sesion actual; no lo persiste en la cuenta. */
  @Patch(':id/cambiar-rol')
  cambiarModoRol(
    @Param('id', ParseIntPipe) idUsuario: number,
    @Headers('authorization') autorizacion: string | undefined,
    @Body() datosCambioRol: CambiarModoRolDto,
  ) {
    const idAutenticado = this.obtenerIdAutenticado(autorizacion);
    this.verificarPropietario(idUsuario, idAutenticado);
    return this.usuarioService.cambiarModoRol(idAutenticado, datosCambioRol);
  }
}
