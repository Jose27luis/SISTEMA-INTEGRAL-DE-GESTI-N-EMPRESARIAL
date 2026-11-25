'use client';

import { MAXIMO_EVIDENCIAS_POR_AVANCE } from '@sige/types';
import { cn } from '@sige/ui/cn';
import { AreaTexto, Campo, Seleccion } from '@sige/ui/components';
import { Check, ChevronDown, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { type ReactNode, useActionState, useCallback, useEffect, useState } from 'react';
import { CargadorArchivos } from '@/components/file-uploader';
import { MensajeFormulario } from '@/components/form-message';
import { BotonEnvio } from '@/components/submit-button';
import { ESTADO_INICIAL, type EstadoFormulario } from '@/lib/form-state';

interface AvanceCorregible {
  id: string;
  etiqueta: string;
}

interface EstadoCronometro {
  inicio: number | null;
  acumuladoMs: number;
}

const CRONOMETRO_VACIO: EstadoCronometro = { inicio: null, acumuladoMs: 0 };

function leerCronometro(clave: string): EstadoCronometro {
  try {
    const crudo = window.localStorage.getItem(clave);

    if (crudo === null) {
      return CRONOMETRO_VACIO;
    }

    const datos: unknown = JSON.parse(crudo);

    if (
      typeof datos === 'object' &&
      datos !== null &&
      'acumuladoMs' in datos &&
      typeof datos.acumuladoMs === 'number' &&
      'inicio' in datos &&
      (datos.inicio === null || typeof datos.inicio === 'number')
    ) {
      return { inicio: datos.inicio, acumuladoMs: datos.acumuladoMs };
    }
  } catch {
    return CRONOMETRO_VACIO;
  }

  return CRONOMETRO_VACIO;
}

function guardarCronometro(clave: string, estado: EstadoCronometro): void {
  try {
    if (estado.inicio === null && estado.acumuladoMs === 0) {
      window.localStorage.removeItem(clave);
    } else {
      window.localStorage.setItem(clave, JSON.stringify(estado));
    }
  } catch {
    return;
  }
}

function formatoReloj(ms: number): string {
  const segundos = Math.floor(ms / 1000);
  const horas = Math.floor(segundos / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  const resto = segundos % 60;
  const dos = (valor: number): string => String(valor).padStart(2, '0');

  return horas > 0 ? `${String(horas)}:${dos(minutos)}:${dos(resto)}` : `${dos(minutos)}:${dos(resto)}`;
}

function Cronometro({ clave, onUsar }: { clave: string; onUsar: (minutos: number) => void }): ReactNode {
  const [estado, setEstado] = useState<EstadoCronometro>(CRONOMETRO_VACIO);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    setEstado(leerCronometro(clave));
  }, [clave]);

  useEffect(() => {
    if (estado.inicio === null) {
      return;
    }

    const intervalo = window.setInterval(() => {
      setAhora(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(intervalo);
    };
  }, [estado.inicio]);

  const cambiar = (nuevo: EstadoCronometro): void => {
    setEstado(nuevo);
    setAhora(Date.now());
    guardarCronometro(clave, nuevo);
  };

  const transcurrido = estado.acumuladoMs + (estado.inicio === null ? 0 : Math.max(0, ahora - estado.inicio));
  const minutos = Math.max(1, Math.round(transcurrido / 60_000));
  const corriendo = estado.inicio !== null;

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors',
        corriendo ? 'border-verde/50 bg-verde-suave' : 'border-borde bg-fondo',
      )}
    >
      <span className={cn('grid size-9 place-items-center rounded-full', corriendo ? 'bg-verde text-superficie' : 'bg-superficie text-marino')}>
        <Timer aria-hidden="true" className={cn('size-5', corriendo && 'motion-safe:animate-pulse')} />
      </span>
      <span className="flex flex-col">
        <span className="text-xs font-medium text-apagado">Cronómetro</span>
        <span aria-live="off" className="font-mono text-lg font-semibold text-marino tabular-nums">
          {formatoReloj(transcurrido)}
        </span>
      </span>
      <span className="ml-auto flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            cambiar(
              corriendo
                ? { inicio: null, acumuladoMs: transcurrido }
                : { inicio: Date.now(), acumuladoMs: estado.acumuladoMs },
            );
          }}
          className={cn(
            'inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors',
            corriendo ? 'bg-superficie text-marino hover:bg-marino/8' : 'bg-marino text-superficie hover:bg-marino-medio',
          )}
        >
          {corriendo ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
          {corriendo ? 'Pausar' : transcurrido > 0 ? 'Continuar' : 'Iniciar'}
        </button>
        {transcurrido > 0 ? (
          <>
            <button
              type="button"
              onClick={() => {
                onUsar(Math.min(1440, minutos));
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-borde bg-superficie px-3 text-sm font-semibold text-marino hover:border-marino-claro"
            >
              Usar {minutos} min
            </button>
            <button
              type="button"
              aria-label="Reiniciar cronómetro"
              onClick={() => {
                cambiar(CRONOMETRO_VACIO);
              }}
              className="grid size-9 place-items-center rounded-md text-apagado hover:bg-superficie hover:text-marino"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
            </button>
          </>
        ) : null}
      </span>
    </div>
  );
}

function DeslizadorAvance({
  valor,
  onCambiar,
  actual,
  sugerido,
}: {
  valor: number;
  onCambiar: (valor: number) => void;
  actual: number;
  sugerido: number | null;
}): ReactNode {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end justify-between gap-2">
        <label htmlFor="porcentaje-avance" className="text-sm font-medium text-tinta">
          Avance total
        </label>
        <span
          key={valor}
          className={cn(
            'text-2xl font-bold tabular-nums motion-safe:animate-pop',
            valor === 100 ? 'text-verde' : 'text-marino',
          )}
        >
          {valor} %
        </span>
      </div>
      <input
        id="porcentaje-avance"
        type="range"
        name="porcentaje"
        min={0}
        max={100}
        step={5}
        value={valor}
        onChange={(evento) => {
          onCambiar(Number(evento.target.value));
        }}
        aria-valuetext={`${String(valor)} %`}
        className="h-3 w-full appearance-none rounded-full accent-marino [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-4 [&::-moz-range-thumb]:border-superficie [&::-moz-range-thumb]:bg-marino [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-superficie [&::-webkit-slider-thumb]:bg-marino [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:active:scale-125"
        style={{
          background: `linear-gradient(to right, var(--color-${valor === 100 ? 'verde' : 'marino-claro'}) ${String(valor)}%, var(--color-borde) ${String(valor)}%)`,
        }}
      />
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {[25, 50, 75, 100].map((marca) => (
          <button
            key={marca}
            type="button"
            onClick={() => {
              onCambiar(marca);
            }}
            className={cn(
              'min-h-8 rounded-full border px-2.5 font-semibold transition-colors',
              valor === marca ? 'border-marino bg-marino text-superficie' : 'border-borde text-apagado hover:border-marino-claro',
            )}
          >
            {marca} %
          </button>
        ))}
        <span className="ml-auto text-apagado">Antes: {actual} %</span>
        {sugerido !== null && sugerido !== valor ? (
          <button
            type="button"
            onClick={() => {
              onCambiar(sugerido);
            }}
            className="min-h-8 rounded-full bg-dorado-suave px-2.5 font-semibold text-dorado-oscuro hover:bg-dorado/30"
          >
            La lista sugiere {sugerido} %
          </button>
        ) : null}
      </div>
    </div>
  );
}

interface PropiedadesFormularioAvance {
  accion: (anterior: EstadoFormulario, datos: FormData) => Promise<EstadoFormulario>;
  tareaId: string;
  porcentajeActual: number;
  porcentajeSugerido: number | null;
  evidenciaRequerida: string | null;
  corregibles: AvanceCorregible[];
  paso?: { id: string; texto: string } | undefined;
  alRegistrar?: () => void;
}

export function FormularioAvance({
  accion,
  tareaId,
  porcentajeActual,
  porcentajeSugerido,
  evidenciaRequerida,
  corregibles,
  paso,
  alRegistrar,
}: PropiedadesFormularioAvance): ReactNode {
  const [estado, accionFormulario] = useActionState(accion, ESTADO_INICIAL);
  const [registrados, setRegistrados] = useState(0);
  const inicial = paso === undefined ? porcentajeActual : Math.max(porcentajeActual, porcentajeSugerido ?? porcentajeActual);
  const [porcentaje, setPorcentaje] = useState(inicial);
  const [minutos, setMinutos] = useState('');
  const claveCronometro = `sige:cronometro:${tareaId}`;
  const alRegistrarEstable = useCallback(() => {
    alRegistrar?.();
  }, [alRegistrar]);

  useEffect(() => {
    if (estado.exito) {
      setRegistrados((cantidad) => cantidad + 1);
      setMinutos('');
      guardarCronometro(claveCronometro, CRONOMETRO_VACIO);
      alRegistrarEstable();
    }
  }, [estado, claveCronometro, alRegistrarEstable]);

  useEffect(() => {
    setPorcentaje(inicial);
  }, [inicial]);

  return (
    <form action={accionFormulario} key={registrados} className="flex flex-col gap-4">
      {estado.exito && registrados > 0 ? (
        <p className="flex items-center gap-2 rounded-lg bg-verde-suave px-3 py-2 text-sm font-semibold text-verde-oscuro motion-safe:animate-entrar">
          <span className="grid size-6 place-items-center rounded-full bg-verde text-superficie motion-safe:animate-pop">
            <Check aria-hidden="true" className="size-4" strokeWidth={3} />
          </span>
          {estado.mensaje ?? 'Avance registrado.'}
        </p>
      ) : (
        <MensajeFormulario estado={estado} />
      )}
      {paso === undefined ? (
        <Campo
          id="actividad"
          name="actividad"
          etiqueta="¿Qué hizo?"
          ayuda="Opcional. Si lo deja vacío se guarda como «Avance al N %»."
          maxLength={200}
          data-enfoque
          defaultValue={estado.exito ? undefined : estado.valores.actividad}
          error={estado.errores.actividad}
        />
      ) : (
        <>
          <input type="hidden" name="itemId" value={paso.id} />
          <input type="hidden" name="actividad" value={`Paso completado: ${paso.texto}`.slice(0, 200)} />
        </>
      )}
      <AreaTexto
        id={paso === undefined ? 'descripcion' : `descripcion-${paso.id}`}
        name="descripcion"
        etiqueta={paso === undefined ? 'Detalle' : 'Cómo lo resolvió'}
        ayuda="Opcional."
        rows={paso === undefined ? 3 : 2}
        maxLength={5000}
        defaultValue={estado.exito ? undefined : estado.valores.descripcion}
        error={estado.errores.descripcion}
      />
      <DeslizadorAvance valor={porcentaje} onCambiar={setPorcentaje} actual={porcentajeActual} sugerido={porcentajeSugerido} />
      {estado.errores.porcentaje === undefined ? null : <p className="text-sm font-medium text-rojo">{estado.errores.porcentaje}</p>}
      <div className="flex flex-col gap-3">
        <Cronometro
          clave={claveCronometro}
          onUsar={(valor) => {
            setMinutos(String(valor));
          }}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] sm:items-end">
          <Campo
            id={paso === undefined ? 'minutosDedicados' : `minutos-${paso.id}`}
            name="minutosDedicados"
            type="number"
            etiqueta="Minutos dedicados"
            ayuda="Opcional."
            min={0}
            max={1440}
            value={minutos}
            onChange={(evento) => {
              setMinutos(evento.target.value);
            }}
            error={estado.errores.minutosDedicados}
          />
          <div role="group" aria-label="Minutos rápidos" className="flex flex-wrap gap-1.5 pb-1">
            {[15, 30, 60, 120, 240].map((valor) => (
              <button
                key={valor}
                type="button"
                onClick={() => {
                  setMinutos(String(valor));
                }}
                className={cn(
                  'min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors',
                  minutos === String(valor)
                    ? 'border-marino bg-marino text-superficie'
                    : 'border-borde bg-superficie text-apagado hover:border-marino-claro',
                )}
              >
                {valor < 60 ? `${String(valor)} min` : `${String(valor / 60)} h`}
              </button>
            ))}
          </div>
        </div>
      </div>
      {evidenciaRequerida === null ? null : (
        <p className="rounded-md bg-dorado-suave px-3 py-2 text-sm text-dorado-oscuro">Se espera: {evidenciaRequerida}</p>
      )}
      <CargadorArchivos
        nombre="subidaIds"
        etiqueta={paso === undefined ? 'Evidencias' : 'Evidencia de este paso'}
        maximo={MAXIMO_EVIDENCIAS_POR_AVANCE}
        error={estado.errores.subidaIds ?? estado.errores.evidencias}
      />
      {paso === undefined ? (
        <details className="group rounded-lg border border-borde">
          <summary className="flex min-h-11 items-center justify-between gap-2 px-3 text-sm font-semibold text-marino select-none">
            Más detalles (opcional)
            <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 border-t border-borde p-3">
            <AreaTexto
              id="dificultades"
              name="dificultades"
              etiqueta="Dificultades"
              rows={2}
              maxLength={2000}
              defaultValue={estado.exito ? undefined : estado.valores.dificultades}
              error={estado.errores.dificultades}
            />
            <AreaTexto
              id="observaciones"
              name="observaciones"
              etiqueta="Observaciones"
              rows={2}
              maxLength={2000}
              defaultValue={estado.exito ? undefined : estado.valores.observaciones}
              error={estado.errores.observaciones}
            />
            <Campo
              id="proximoPaso"
              name="proximoPaso"
              etiqueta="Próximo paso"
              maxLength={1000}
              defaultValue={estado.exito ? undefined : estado.valores.proximoPaso}
              error={estado.errores.proximoPaso}
            />
            {corregibles.length === 0 ? null : (
              <Seleccion
                id="corrigeAId"
                name="corrigeAId"
                etiqueta="Corrige un avance anterior"
                defaultValue={estado.exito ? '' : (estado.valores.corrigeAId ?? '')}
                error={estado.errores.corrigeAId}
              >
                <option value="">No corrige ninguno</option>
                {corregibles.map((avance) => (
                  <option key={avance.id} value={avance.id}>
                    {avance.etiqueta}
                  </option>
                ))}
              </Seleccion>
            )}
          </div>
        </details>
      ) : null}
      <BotonEnvio textoPendiente="Registrando…" className="self-start">
        {paso === undefined ? 'Registrar avance' : 'Completar paso'}
      </BotonEnvio>
    </form>
  );
}
