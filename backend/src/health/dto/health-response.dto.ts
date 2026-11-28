import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({ example: 'ok', description: 'Estado general del servicio' })
  status!: string;

  @ApiProperty({ example: 'template-backend', description: 'Nombre del servicio' })
  service!: string;

  @ApiProperty({ example: 'json', description: 'Driver de persistencia activo' })
  dbDriver!: string;

  @ApiProperty({
    example: '2026-11-20T18:15:00.000Z',
    description: 'Timestamp ISO de la verificación',
  })
  timestamp!: string;
}
