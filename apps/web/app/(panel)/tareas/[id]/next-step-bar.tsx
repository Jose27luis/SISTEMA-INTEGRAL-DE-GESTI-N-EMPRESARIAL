'use client';

import { cn } from '@sige/ui/cn';
import { ArrowDown, Check, Clock, Sparkles, TriangleAlert } from 'lucide-react';
import { type CSSProperties, type ReactNode, useActionState, useEffect, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { MensajeFormulario } from '@/components/form-message';
import { ESTADO_INICIAL, type EstadoFormulario } from '@/lib/form-state';
import type { SiguientePaso } from './next-step';

export function irASeccion(destino: string): void {
  const seccion = document.getElementById(destino);

  if (seccion === null) {
    return;
  }

  seccion.scrollIntoView({ behavior: 'smooth', block: 'start' });
  seccion.classList.remove('motion-safe:animate-resaltar');
  seccion.getBoundingClientRect();
  seccion.classList.add('motion-safe:animate-resaltar');

  window.setTimeout(() => {
    seccion.querySelector<HTMLElement>('[data-enfoque], input:not([type=hidden]), textarea, button')?.focus({ preventScroll: true });
  }, 550);
}

function Anillo({ porcentaje, tono }: { porcentaje: number; tono: SiguientePaso['tono'] }): ReactNode {
  const radio = 22;
  const circunferencia = 2 * Math.PI * radio;
  const [mostrado, setMostrado] = useState(0);

  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      setMostrado(porcentaje);
    }, 80);

    return () => {
      window.clearTimeout(temporizador);
    };
  }, [porcentaje]);

  return (
    <span className="relative grid size-14 shrink-0 place-items-center">
      <svg aria-hidden="true" viewBox="0 0 52 52" className="absolute inset-0 -rotate-90">
        <circle cx="26" cy="26" r={radio} fill="none" strokeWidth="5" className="stroke-borde" />
        <circle
          cx="26"
          cy="26"
          r={radio}
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circunferencia}
          strokeDashoffset={circunferencia * (1 - mostrado / 100)}
          className={cn(
            'transition-[stroke-dashoffset] duration-1000 ease-out',
            tono === 'alerta' ? 'stroke-rojo' : porcentaje === 100 ? 'stroke-verde' : 'stroke-marino-claro',
          )}
        />
      </svg>
      <span className="text-xs font-bold text-marino tabular-nums">{porcentaje}%</span>
    </span>
  );
}

function Chispas(): ReactNode {
  const colores = ['bg-dorado', 'bg-verde', 'bg-marino-claro', 'bg-rojo'];

  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
      {Array.from({ length: 14 }, (_, indice) => {
        const angulo = (indice / 14) * Math.PI * 2;
        const distancia = 38 + (indice % 3) * 14;

        return (
          <span
            key={indice}
            className={cn(
              'absolute top-1/2 left-7 size-2 rounded-full motion-safe:animate-chispa',
              colores[indice % colores.length],
            )}
            style={
              {
                '--chispa-x': `${String(Math.round(Math.cos(angulo) * distancia))}px`,
                '--chispa-y': `${String(Math.round(Math.sin(angulo) * distancia))}px`,
                animationDelay: `${String(indice * 18)}ms`,
              } as CSSProperties
            }
          />
        );
      })}
    </span>
  );
}

function BotonPrincipal({ children, alerta }: { children: ReactNode; alerta: boolean }): ReactNode {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-5 text-sm font-semibold text-superficie transition-colors motion-safe:animate-latido disabled:animate-none disabled:opacity-60',
        alerta ? 'bg-rojo hover:bg-rojo/90' : 'bg-marino hover:bg-marino-medio',
      )}
    >
      {pending ? 'Un momento…' : children}
    </button>
  );
}

function AccionDirecta({
  accion,
  texto,
  alerta,
}: {
  accion: () => Promise<EstadoFormulario>;
  texto: string;
  alerta: boolean;
}): ReactNode {
  const [estado, accionFormulario] = useActionState(accion, ESTADO_INICIAL);

  return (
    <form action={accionFormulario} className="flex flex-col items-stretch gap-2 sm:items-end">
      {estado.exito ? null : <MensajeFormulario estado={estado} />}
      <BotonPrincipal alerta={alerta}>{texto}</BotonPrincipal>
    </form>
  );
}

interface PropiedadesBarraPaso {
  paso: SiguientePaso;
  porcentaje: number;
  acusar?: () => Promise<EstadoFormulario>;
  iniciar?: () => Promise<EstadoFormulario>;
  hecho?: () => Promise<EstadoFormulario>;
}

const ICONOS: Record<SiguientePaso['tono'], ReactNode> = {
  accion: <Sparkles aria-hidden="true" className="size-4" />,
  alerta: <TriangleAlert aria-hidden="true" className="size-4" />,
  espera: <Clock aria-hidden="true" className="size-4" />,
  hecho: <Check aria-hidden="true" className="size-4" strokeWidth={3} />,
};

export function BarraSiguientePaso({ paso, porcentaje, acusar, iniciar, hecho }: PropiedadesBarraPaso): ReactNode {
  const accionDirecta =
    paso.clave === 'acusar' ? acusar : paso.clave === 'iniciar' ? iniciar : paso.clave === 'hecho' ? hecho : undefined;
  const alerta = paso.tono === 'alerta';

  return (
    <div className="sticky top-2 z-30 mb-6 motion-safe:animate-entrar">
      <div
        className={cn(
          'relative flex flex-col gap-3 rounded-xl border bg-superficie/95 p-3 shadow-[0_10px_30px_rgb(1_41_93/0.10)] backdrop-blur sm:flex-row sm:items-center sm:p-4',
          alerta ? 'border-rojo/40' : paso.tono === 'hecho' ? 'border-verde/40' : 'border-borde',
        )}
      >
        <div className="relative flex min-w-0 flex-1 items-center gap-3">
          <Anillo porcentaje={porcentaje} tono={paso.tono} />
          {paso.tono === 'hecho' && paso.clave === 'cerrada' && porcentaje === 100 ? <Chispas /> : null}
          <div className="min-w-0">
            <p
              className={cn(
                'mb-0.5 inline-flex items-center gap-1.5 text-[0.6875rem] font-bold tracking-wide uppercase',
                alerta ? 'text-rojo' : paso.tono === 'hecho' ? 'text-verde-oscuro' : paso.tono === 'espera' ? 'text-apagado' : 'text-marino-claro',
              )}
            >
              {ICONOS[paso.tono]}
              {paso.tono === 'espera' ? 'En curso' : paso.tono === 'hecho' ? 'Cerrada' : 'Su siguiente paso'}
            </p>
            <p className="font-semibold break-words text-marino">{paso.titulo}</p>
            <p className="line-clamp-2 text-sm text-apagado">{paso.detalle}</p>
          </div>
        </div>
        {accionDirecta !== undefined && paso.boton !== null ? (
          <AccionDirecta accion={accionDirecta} texto={paso.boton} alerta={alerta} />
        ) : paso.boton !== null && paso.destino !== null ? (
          <button
            type="button"
            onClick={() => {
              if (paso.destino !== null) {
                irASeccion(paso.destino);
              }
            }}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold text-superficie transition-colors motion-safe:animate-latido',
              alerta ? 'bg-rojo hover:bg-rojo/90' : 'bg-marino hover:bg-marino-medio',
            )}
          >
            {paso.boton}
            <ArrowDown aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
