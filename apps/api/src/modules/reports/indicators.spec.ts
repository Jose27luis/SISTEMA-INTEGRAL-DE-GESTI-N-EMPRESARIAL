import { describe, expect, it } from 'vitest';
import { calcularConteo, distribucionAbiertas, granularidadActividad, serieActividad, type TareaIndicador } from './indicators';

describe('serieActividad', () => {
  const base = (cambios: Partial<TareaIndicador>): TareaIndicador => ({
    responsableId: 'u1',
    estado: 'EN_PROCESO',
    fechaLimite: '2026-11-25',
    creadaEl: '2026-11-02',
    completadaEl: null,
    ...cambios,
  });

  it('elige día, semana o mes según el largo del periodo', () => {
    expect(granularidadActividad({ desde: '2026-11-01', hasta: '2026-11-30' })).toBe('DIA');
    expect(granularidadActividad({ desde: '2026-09-01', hasta: '2026-11-30' })).toBe('SEMANA');
    expect(granularidadActividad({ desde: '2026-01-01', hasta: '2026-11-30' })).toBe('MES');
  });

  it('agrupa por semanas de lunes a domingo y recorta los extremos al periodo', () => {
    const serie = serieActividad(
      [base({ creadaEl: '2026-09-02', completadaEl: '2026-09-08' }), base({ creadaEl: '2026-09-07' }), base({ creadaEl: '2026-08-30' })],
      { desde: '2026-09-02', hasta: '2026-11-30' },
    );
    expect(serie[0]).toEqual({ desde: '2026-09-02', hasta: '2026-09-06', asignadas: 1, terminadas: 0 });
    expect(serie[1]).toEqual({ desde: '2026-09-07', hasta: '2026-09-13', asignadas: 1, terminadas: 1 });
    expect(serie.at(-1)?.hasta).toBe('2026-11-30');
    expect(serie.reduce((suma, punto) => suma + punto.asignadas, 0)).toBe(2);
  });

  it('agrupa por meses en periodos largos', () => {
    const serie = serieActividad([base({ creadaEl: '2026-02-28' })], { desde: '2026-01-15', hasta: '2026-11-30' });
    expect(serie[0]).toEqual({ desde: '2026-01-15', hasta: '2026-01-31', asignadas: 0, terminadas: 0 });
    expect(serie[1]).toEqual({ desde: '2026-02-01', hasta: '2026-02-28', asignadas: 1, terminadas: 0 });
    expect(serie).toHaveLength(11);
  });
});

describe('distribucionAbiertas', () => {
  it('reparte las abiertas por plazo y por estado, sin contar cerradas', () => {
    const tareas: TareaIndicador[] = [
      { responsableId: 'u', estado: 'EN_PROCESO', fechaLimite: '2026-11-19', creadaEl: '2026-11-01', completadaEl: null },
      { responsableId: 'u', estado: 'PENDIENTE', fechaLimite: '2026-11-22', creadaEl: '2026-11-01', completadaEl: null },
      { responsableId: 'u', estado: 'EN_PROCESO', fechaLimite: '2026-12-10', creadaEl: '2026-11-01', completadaEl: null },
      { responsableId: 'u', estado: 'FINALIZADA', fechaLimite: '2026-11-10', creadaEl: '2026-11-01', completadaEl: '2026-11-09' },
    ];
    expect(distribucionAbiertas(tareas, '2026-11-20')).toEqual({
      aTiempo: 1,
      porVencer: 1,
      vencidas: 1,
      porEstado: [
        { estado: 'PENDIENTE', cantidad: 1 },
        { estado: 'EN_PROCESO', cantidad: 2 },
      ],
    });
  });
});

const periodo = { desde: '2026-11-01', hasta: '2026-11-30' };
const hoy = '2026-11-20';

function tarea(cambios: Partial<TareaIndicador>): TareaIndicador {
  return {
    responsableId: 'u1',
    estado: 'EN_PROCESO',
    fechaLimite: '2026-11-25',
    creadaEl: '2026-11-02',
    completadaEl: null,
    ...cambios,
  };
}

describe('calcularConteo', () => {
  it('cuenta asignadas, terminadas, abiertas y atrasadas del periodo', () => {
    const conteo = calcularConteo(
      [
        tarea({}),
        tarea({ fechaLimite: '2026-11-10' }),
        tarea({ estado: 'FINALIZADA', completadaEl: '2026-11-05', fechaLimite: '2026-11-06' }),
        tarea({ estado: 'APROBADA', creadaEl: '2026-10-20', completadaEl: '2026-11-03', fechaLimite: '2026-10-31' }),
      ],
      [],
      [],
      periodo,
      hoy,
    );

    expect(conteo.asignadas).toBe(3);
    expect(conteo.terminadas).toBe(2);
    expect(conteo.abiertas).toBe(2);
    expect(conteo.atrasadas).toBe(1);
  });

  it('calcula el cumplimiento solo con tareas que vencen en el periodo y ya pueden evaluarse', () => {
    const conteo = calcularConteo(
      [
        tarea({ estado: 'FINALIZADA', completadaEl: '2026-11-05', fechaLimite: '2026-11-06' }),
        tarea({ estado: 'FINALIZADA', completadaEl: '2026-11-09', fechaLimite: '2026-11-08' }),
        tarea({ fechaLimite: '2026-11-10' }),
        tarea({ fechaLimite: '2026-11-28' }),
        tarea({ estado: 'CANCELADA', fechaLimite: '2026-11-04' }),
      ],
      [],
      [],
      periodo,
      hoy,
    );

    expect(conteo.cumplimiento).toBe(33);
  });

  it('deja el cumplimiento vacío si no hay nada que evaluar', () => {
    expect(calcularConteo([tarea({ fechaLimite: '2026-11-28' })], [], [], periodo, hoy).cumplimiento).toBeNull();
  });

  it('suma rondas de revisión y minutos', () => {
    const conteo = calcularConteo(
      [],
      [
        { responsableId: 'u1', decision: 'APROBADA', fecha: '2026-11-03' },
        { responsableId: 'u1', decision: 'OBSERVADA', fecha: '2026-11-02' },
        { responsableId: 'u1', decision: 'OBSERVADA', fecha: '2026-11-04' },
      ],
      [
        { autorId: 'u1', minutos: 30 },
        { autorId: 'u1', minutos: 45 },
      ],
      periodo,
      hoy,
    );

    expect(conteo.aprobadas).toBe(1);
    expect(conteo.observadas).toBe(2);
    expect(conteo.minutos).toBe(75);
  });
});
