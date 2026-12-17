export type NivelInsignia = 'PRINCIPIANTE' | 'EXPERIMENTADO' | 'EXPERTO';
export type EtiquetaInsignia = 'Principiante' | 'Experimentado' | 'Experto';

export interface InsigniaExperiencia {
  nivel: NivelInsignia;
  etiqueta: EtiquetaInsignia;
  servicios_completados: number;
  rango: string;
}

export function calcularInsigniaExperiencia(totalCompletados: number): InsigniaExperiencia {
  const completados =
    Number.isFinite(totalCompletados) && totalCompletados > 0
      ? Math.floor(totalCompletados)
      : 0;

  if (completados >= 5) {
    return {
      nivel: 'EXPERTO',
      etiqueta: 'Experto',
      servicios_completados: completados,
      rango: '5+ servicios',
    };
  }

  if (completados >= 2) {
    return {
      nivel: 'EXPERIMENTADO',
      etiqueta: 'Experimentado',
      servicios_completados: completados,
      rango: '2-4 servicios',
    };
  }

  return {
    nivel: 'PRINCIPIANTE',
    etiqueta: 'Principiante',
    servicios_completados: completados,
    rango: '0-1 servicios',
  };
}
