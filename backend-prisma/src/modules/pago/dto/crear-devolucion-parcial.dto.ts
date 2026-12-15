import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  MinLength,
} from 'class-validator';

/** Datos requeridos para registrar una devolucion parcial sobre un pago. */
export class CrearDevolucionParcialDto {
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    {
      message:
        'El monto debe ser un numero valido con hasta 2 decimales',
    },
  )
  @IsPositive({
    message: 'El monto de la devolucion debe ser mayor a 0',
  })
  monto!: number;

  @IsString({ message: 'El motivo debe ser texto' })
  @IsNotEmpty({ message: 'El motivo es obligatorio' })
  @MinLength(5, { message: 'El motivo debe tener al menos 5 caracteres' })
  motivo!: string;
}
