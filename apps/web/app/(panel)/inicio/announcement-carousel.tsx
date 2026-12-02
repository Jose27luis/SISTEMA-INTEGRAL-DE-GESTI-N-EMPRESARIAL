'use client';

import type { PublicacionInicio } from '@sige/types';
import { cn } from '@sige/ui/cn';
import { ArrowUpRight, ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';

const INTERVALO_MS = 7000;

function EnlacePublicacion({ enlace, children, className }: { enlace: string; children: ReactNode; className?: string }): ReactNode {
  if (enlace.startsWith('/')) {
    return (
      <Link href={enlace} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <a href={enlace} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export function DiapositivaComunicado({
  imagen,
  titulo,
  texto,
  enlace,
  alAmpliar,
  controles,
  pie,
  enlaceActivo = true,
}: {
  imagen: string;
  titulo: string | null;
  texto: string | null;
  enlace: string | null;
  alAmpliar?: () => void;
  controles?: ReactNode;
  pie?: ReactNode;
  enlaceActivo?: boolean;
}): ReactNode {
  return (
    <div className="@container min-w-0">
      <div className="grid grid-cols-1 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-marino @3xl:aspect-auto @3xl:h-[min(62vh,36rem)]">
        <img
          src={imagen}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full scale-110 object-cover opacity-50 blur-2xl"
        />
        <img
          key={imagen}
          src={imagen}
          alt={titulo ?? 'Comunicado'}
          className="relative size-full object-contain motion-safe:animate-entrar"
        />
        {alAmpliar === undefined ? null : (
          <button
            type="button"
            onClick={alAmpliar}
            className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-marino/70 text-superficie backdrop-blur transition-colors hover:bg-marino"
          >
            <Expand aria-hidden="true" className="size-4" />
            <span className="sr-only">Ver la imagen completa</span>
          </button>
        )}
        {controles}
      </div>
      <div className="flex min-w-0 flex-col gap-3 p-5 sm:p-6">
        {titulo === null ? null : <p className="text-lg font-semibold break-words text-marino">{titulo}</p>}
        {texto === null ? null : <p className="text-sm break-words whitespace-pre-line text-apagado">{texto}</p>}
        {enlace === null ? null : enlaceActivo ? (
          <EnlacePublicacion
            enlace={enlace}
            className="inline-flex items-center gap-1 self-start text-sm font-semibold text-marino-claro hover:underline"
          >
            Ver más
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </EnlacePublicacion>
        ) : (
          <span className="inline-flex items-center gap-1 self-start text-sm font-semibold text-marino-claro">
            Ver más
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </span>
        )}
        {pie}
      </div>
      </div>
    </div>
  );
}

export function CarruselPublicaciones({ publicaciones }: { publicaciones: PublicacionInicio[] }): ReactNode {
  const [actual, setActual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [ampliada, setAmpliada] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const total = publicaciones.length;
  const publicacion = publicaciones[Math.min(actual, total - 1)];

  const mover = useCallback(
    (paso: number): void => {
      setActual((indice) => (indice + paso + total) % total);
    },
    [total],
  );

  useEffect(() => {
    if (total < 2 || pausado || ampliada || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const temporizador = window.setInterval(() => {
      mover(1);
    }, INTERVALO_MS);

    return () => {
      window.clearInterval(temporizador);
    };
  }, [total, pausado, ampliada, mover]);

  useEffect(() => {
    if (ampliada) {
      dialogo.current?.showModal();
    } else {
      dialogo.current?.close();
    }
  }, [ampliada]);

  if (publicacion === undefined) {
    return null;
  }

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Comunicados"
      className="min-w-0 overflow-hidden rounded-xl border border-borde bg-superficie shadow-[0_1px_2px_rgb(1_41_93/0.04)]"
      onMouseEnter={() => {
        setPausado(true);
      }}
      onMouseLeave={() => {
        setPausado(false);
      }}
      onFocus={() => {
        setPausado(true);
      }}
      onBlur={() => {
        setPausado(false);
      }}
      onKeyDown={(evento) => {
        if (evento.key === 'ArrowRight') {
          mover(1);
        } else if (evento.key === 'ArrowLeft') {
          mover(-1);
        }
      }}
    >
      <div aria-live={pausado ? 'polite' : 'off'}>
        <DiapositivaComunicado
          imagen={`/archivos/${publicacion.archivoId}`}
          titulo={publicacion.titulo}
          texto={publicacion.texto}
          enlace={publicacion.enlace}
          alAmpliar={() => {
            setAmpliada(true);
          }}
          controles={
            total > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    mover(-1);
                  }}
                  className="absolute top-1/2 left-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-superficie/85 text-marino shadow-sm backdrop-blur transition-colors hover:bg-superficie"
                >
                  <ChevronLeft aria-hidden="true" className="size-5" />
                  <span className="sr-only">Anterior</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    mover(1);
                  }}
                  className="absolute top-1/2 right-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-superficie/85 text-marino shadow-sm backdrop-blur transition-colors hover:bg-superficie"
                >
                  <ChevronRight aria-hidden="true" className="size-5" />
                  <span className="sr-only">Siguiente</span>
                </button>
              </>
            ) : null
          }
          pie={
            total > 1 ? (
              <div className="mt-auto flex items-center gap-1.5 pt-2">
                {publicaciones.map((elemento, indice) => (
                  <button
                    key={elemento.id}
                    type="button"
                    aria-current={indice === actual}
                    onClick={() => {
                      setActual(indice);
                    }}
                    className={cn(
                      'h-2 rounded-full transition-all duration-300',
                      indice === actual ? 'w-6 bg-marino' : 'w-2 bg-borde hover:bg-marino-claro',
                    )}
                  >
                    <span className="sr-only">
                      Comunicado {indice + 1} de {total}
                    </span>
                  </button>
                ))}
              </div>
            ) : null
          }
        />
      </div>
      <dialog
        ref={dialogo}
        onClose={() => {
          setAmpliada(false);
        }}
        onClick={(evento) => {
          if (evento.target === dialogo.current) {
            setAmpliada(false);
          }
        }}
        className="m-auto max-h-[92vh] max-w-[92vw] overflow-visible bg-transparent p-0 backdrop:bg-marino/80"
      >
        <img
          src={`/archivos/${publicacion.archivoId}`}
          alt={publicacion.titulo ?? 'Comunicado'}
          className="max-h-[88vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
        />
        <button
          type="button"
          onClick={() => {
            setAmpliada(false);
          }}
          className="absolute -top-3 -right-3 grid size-10 place-items-center rounded-full bg-superficie text-marino shadow-lg hover:bg-fondo"
        >
          <X aria-hidden="true" className="size-5" />
          <span className="sr-only">Cerrar</span>
        </button>
      </dialog>
    </section>
  );
}
