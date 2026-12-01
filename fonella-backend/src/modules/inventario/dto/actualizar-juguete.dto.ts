import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  Min,
} from "class-validator";

export class ActualizarJugueteDto {
  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsString()
  descripcionTerapeutica?: string;

  @IsOptional()
  @IsString()
  areaEstimulacion?: string;

  @IsOptional()
  @IsString()
  edadSugerida?: string;

  @IsOptional()
  @IsString()
  @MaxLength(14_000_000, {
    message: "La imagen del juguete supera el tamaño máximo permitido.",
  })
  @Matches(/^(|https?:\/\/\S+|\/\S+|data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+)$/i, {
    message: "La imagen debe ser una URL HTTP/HTTPS o imagen PNG/JPG/WEBP válida.",
  })
  imagenUrl?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  stockDisponible?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  stockMinimoAlerta?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  costoUnitario?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  precioVenta?: number;

  @IsOptional()
  @IsBoolean()
  publicadoCatalogo?: boolean;
}
