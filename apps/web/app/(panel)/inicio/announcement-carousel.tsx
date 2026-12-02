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
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-borde bg-superficie shadow-[0_1px_2px_rgb(1_41_93/0.04)]"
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
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-fondo">
        {publicaciones.map((elemento, indice) => (
          <img
            key={elemento.id}
            src={`/archivos/${elemento.archivoId}`}
            alt={elemento.titulo ?? 'Comunicado'}
            loading={indice === 0 ? 'eager' : 'lazy'}
            aria-hidden={indice !== actual}
            className={cn(
              'absolute inset-0 size-full object-cover transition-opacity duration-700 ease-out',
              indice === actual ? 'opacity-100' : 'opacity-0',
            )}
          />
        ))}
        <button
          type="button"
          onClick={() => {
            setAmpliada(true);
          }}
          className="absolute top-2 right-2 grid size-9 place-items-center rounded-full bg-marino/70 text-superficie backdrop-blur transition-colors hover:bg-marino"
        >
          <Expand aria-hidden="true" className="size-4" />
          <span className="sr-only">Ver la imagen completa</span>
        </button>
        {total > 1 ? (
          <>
            <button
              type="button"
              onClick={() => {
                mover(-1);
              }}
              className="absolute top-1/2 left-2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-superficie/85 text-marino shadow-sm backdrop-blur transition-colors hover:bg-superficie"
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
              <span className="sr-only">Anterior</span>
            </button>
            <button
              type="button"
              onClick={() => {
                mover(1);
              }}
              className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-superficie/85 text-marino shadow-sm backdrop-blur transition-colors hover:bg-superficie"
            >
              <ChevronRight aria-hidden="true" className="size-5" />
              <span className="sr-only">Siguiente</span>
            </button>
          </>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5" aria-live={pausado ? 'polite' : 'off'}>
        {publicacion.titulo === null ? null : <p className="font-semibold break-words text-marino">{publicacion.titulo}</p>}
        {publicacion.texto === null ? null : (
          <p className="text-sm break-words whitespace-pre-line text-apagado">{publicacion.texto}</p>
        )}
        {publicacion.enlace === null ? null : (
          <EnlacePublicacion
            enlace={publicacion.enlace}
            className="inline-flex items-center gap-1 self-start text-sm font-semibold text-marino-claro hover:underline"
          >
            Ver más
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </EnlacePublicacion>
        )}
        {total > 1 ? (
          <div className="mt-auto flex items-center justify-center gap-1.5 pt-2">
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
        ) : null}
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
