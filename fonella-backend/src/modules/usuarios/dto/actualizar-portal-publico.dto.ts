import { Type } from "class-transformer";
import {
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
  ArrayMaxSize,
  ArrayMinSize,
} from "class-validator";

export class FotoCarruselPortalDto {
  @IsString()
  src: string;

  @IsString()
  @MaxLength(120)
  titulo: string;

  @IsString()
  @MaxLength(280)
  descripcion: string;
}

export class ActualizarPortalPublicoDto {
  @IsOptional()
  @IsString()
  fotoPresentacionUrl?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => FotoCarruselPortalDto)
  carruselImagenes?: FotoCarruselPortalDto[] | null;
}
