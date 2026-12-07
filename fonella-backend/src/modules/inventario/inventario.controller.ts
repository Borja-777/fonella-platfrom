import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { RolUsuario } from "@prisma/client";
import { InventarioService } from "./inventario.service";
import { CrearJugueteDto } from "./dto/crear-juguete.dto";
import { ActualizarJugueteDto } from "./dto/actualizar-juguete.dto";
import { RegistrarVentaDto } from "./dto/registrar-venta.dto";
import { CrearConsultaJugueteDto } from "./dto/crear-consulta-juguete.dto";
import { ConvertirConsultaVentaDto } from "./dto/convertir-consulta-venta.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";

@Controller("inventario")
export class InventarioController {
  constructor(private readonly inventarioService: InventarioService) {}

  /**
   * Catálogo público para la vitrina web (solo juguetes activos y publicados)
   * Ruta: GET /api/v1/inventario/publico
   */
  @Get("publico")
  listarCatalogoPublico() {
    return this.inventarioService.listarCatalogoPublico();
  }

  /**
   * Registrar consulta web pública sobre un juguete didáctico
   * Ruta: POST /api/v1/inventario/publico/consultas
   */
  @Post("publico/consultas")
  @HttpCode(HttpStatus.CREATED)
  crearConsultaPublica(@Body() dto: CrearConsultaJugueteDto) {
    return this.inventarioService.crearConsultaPublica(dto);
  }

  /**
   * Listar consultas web de juguetes en el dashboard clínico
   * Ruta: GET /api/v1/inventario/consultas
   * Acceso: FONOAUDIOLOGA y ASISTENTE
   */
  @Get("consultas")
  @UseGuards(JwtAuthGuard, RolesGuard)
  listarConsultas() {
    return this.inventarioService.listarConsultas();
  }

  /**
   * Marcar consulta web como atendida
   * Ruta: PATCH /api/v1/inventario/consultas/:id/atender
   */
  @Patch("consultas/:id/atender")
  @UseGuards(JwtAuthGuard, RolesGuard)
  marcarConsultaAtendida(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Req() req: any,
  ) {
    return this.inventarioService.marcarConsultaAtendida(id, req.usuario.id);
  }

  /**
   * Convertir consulta web en venta directa con descuento automático de stock
   * Ruta: POST /api/v1/inventario/consultas/:id/convertir-venta
   */
  @Post("consultas/:id/convertir-venta")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @HttpCode(HttpStatus.OK)
  convertirConsultaEnVenta(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body() dto: ConvertirConsultaVentaDto,
    @Req() req: any,
  ) {
    return this.inventarioService.convertirConsultaEnVenta(
      id,
      dto,
      req.usuario.id,
    );
  }

  /**
   * Endpoint para listar inventario de juguetes
   * Ruta: GET /api/v1/inventario/juguetes
   * Acceso: FONOAUDIOLOGA y ASISTENTE (con filtrado RBAC de columnas financieras)
   */
  @Get("juguetes")
  @UseGuards(JwtAuthGuard, RolesGuard)
  listarJuguetes(@Req() req: any) {
    const rolUsuario: RolUsuario = req.usuario.rol;
    return this.inventarioService.listarJuguetes(rolUsuario);
  }

  /**
   * Endpoint para listar historial de ventas de juguetes
   * Ruta: GET /api/v1/inventario/ventas
   * Acceso: FONOAUDIOLOGA y ASISTENTE
   */
  @Get("ventas")
  @UseGuards(JwtAuthGuard, RolesGuard)
  listarVentas(@Req() req: any) {
    const rolUsuario: RolUsuario = req.usuario.rol;
    return this.inventarioService.listarVentas(rolUsuario);
  }

  /**
   * Endpoint para registrar nuevo juguete didáctico con cálculo de margen
   * Ruta: POST /api/v1/inventario/juguetes
   * Acceso: Exclusivo FONOAUDIOLOGA
   */
  @Post("juguetes")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  @HttpCode(HttpStatus.CREATED)
  crearJuguete(@Body() dto: CrearJugueteDto, @Req() req: any) {
    return this.inventarioService.crearJuguete(dto, req.usuario.id);
  }

  /**
   * Endpoint para registrar venta directa de un juguete
   * Ruta: POST /api/v1/inventario/juguetes/:id/venta
   * Acceso: FONOAUDIOLOGA y ASISTENTE
   */
  @Post("juguetes/:id/venta")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @HttpCode(HttpStatus.OK)
  registrarVenta(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body() dto: RegistrarVentaDto,
    @Req() req: any,
  ) {
    return this.inventarioService.registrarVenta(id, dto, req.usuario.id);
  }

  /**
   * Endpoint para actualizar datos o precios de un juguete
   * Ruta: PATCH /api/v1/inventario/juguetes/:id
   * Acceso: Exclusivo FONOAUDIOLOGA
   */
  @Patch("juguetes/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  actualizarJuguete(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body() dto: ActualizarJugueteDto,
  ) {
    return this.inventarioService.actualizarJuguete(id, dto);
  }

  /**
   * Endpoint para eliminar un juguete (Soft Delete)
   * Ruta: DELETE /api/v1/inventario/juguetes/:id
   * Acceso: Exclusivo FONOAUDIOLOGA
   */
  @Delete("juguetes/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  eliminarJuguete(@Param("id", new ParseUUIDPipe({ version: "4" })) id: string) {
    return this.inventarioService.eliminarJuguete(id);
  }
}
