import { describe, expect, it } from 'vitest';
import { errorDeValorConfirmacion, esquemaConfirmacionRequerida, esquemaListaConfirmaciones } from './task-confirmations';

describe('confirmaciones requeridas', () => {
  it('exige nombrar el dato y deja opcional la etiqueta del resto', () => {
    expect(esquemaConfirmacionRequerida.safeParse({ tipo: 'DATO', etiqueta: '' }).success).toBe(false);
    expect(esquemaConfirmacionRequerida.parse({ tipo: 'DATO', etiqueta: ' N° de constancia ' })).toEqual({
      tipo: 'DATO',
      etiqueta: 'N° de constancia',
    });
    expect(esquemaConfirmacionRequerida.parse({ tipo: 'ARCHIVO', etiqueta: '' })).toEqual({ tipo: 'ARCHIVO', etiqueta: null });
  });

  it('una tarea sin confirmaciones es «solo confirmar»', () => {
    expect(esquemaListaConfirmaciones.parse(undefined)).toEqual([]);
    expect(esquemaListaConfirmaciones.safeParse(Array.from({ length: 9 }, () => ({ tipo: 'NOTA' }))).success).toBe(false);
  });
});

describe('errorDeValorConfirmacion', () => {
  it('valida nota, dato y enlace', () => {
    expect(errorDeValorConfirmacion('NOTA', null)).toBe('Escriba la nota.');
    expect(errorDeValorConfirmacion('NOTA', 'ok')).toContain('al menos 5');
    expect(errorDeValorConfirmacion('NOTA', 'Presentado sin observaciones')).toBeNull();
    expect(errorDeValorConfirmacion('DATO', '0012345')).toBeNull();
    expect(errorDeValorConfirmacion('ENLACE', 'drive.google.com/x')).toContain('http');
    expect(errorDeValorConfirmacion('ENLACE', 'javascript:alert(1)')).toContain('http');
    expect(errorDeValorConfirmacion('ENLACE', 'https://drive.google.com/drive/folders/abc')).toBeNull();
  });

  it('los tipos con archivo no validan texto', () => {
    expect(errorDeValorConfirmacion('ARCHIVO', null)).toBeNull();
    expect(errorDeValorConfirmacion('FOTO', null)).toBeNull();
  });
});
