'use client';

import type { PublicacionGestion, PublicacionesGestion } from '@sige/types';
import { cn } from '@sige/ui/cn';
import { AreaTexto, Campo } from '@sige/ui/components';
import { EllipsisVertical, Expand, EyeOff, ImagePlus, Link2, Pencil, RotateCcw, X } from 'lucide-react';
import { type ReactNode, useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { DiapositivaComunicado } from '@/app/(panel)/inicio/announcement-carousel';
import { CargadorArchivos } from '@/components/file-uploader';
import { MensajeFormulario } from '@/components/form-message';
import { BotonEnvio } from '@/components/submit-button';
import { ESTADO_INICIAL, type EstadoFormulario } from '@/lib/form-state';
import { formatearFechaHora } from '@/lib/format';
import { cambiarEstadoPublicacion, crearPublicacion, editarPublicacion } from './announcement-actions';

type AccionFormulario = (anterior: EstadoFormulario, datos: FormData) => Promise<EstadoFormulario>;

function FormularioPublicacion({
  accion,
  usuarioId,
  publicacion,
  alGuardar,
  alCancelar,
}: {
  accion: AccionFormulario;
  usuarioId: string;
  publicacion: PublicacionGestion | null;
  alGuardar: () => void;
  alCancelar: () => void;
}): ReactNode {
  const [estado, accionFormulario] = useActionState(accion, ESTADO_INICIAL);
  const alGuardarActual = useRef(alGuardar);
  const prefijo = publicacion?.id ?? 'nueva';
  const [archivo, setArchivo] = useState<File | null>(null);
  const [imagenElegida, setImagenElegida] = useState<string | null>(null);
  const [textos, setTextos] = useState({
    titulo: publicacion?.titulo ?? '',
    texto: publicacion?.texto ?? '',
    enlace: publicacion?.enlace ?? '',
  });
  const imagenPrevia =
    imagenElegida ?? (publicacion === null ? null : `/archivos/${publicacion.archivoId}`);

  useEffect(() => {
    if (archivo === null) {
      setImagenElegida(null);
      return undefined;
    }

    const direccion = URL.createObjectURL(archivo);
    setImagenElegida(direccion);

    return () => {
      URL.revokeObjectURL(direccion);
    };
  }, [archivo]);

  useEffect(() => {
    alGuardarActual.current = alGuardar;
  }, [alGuardar]);

  useEffect(() => {
    if (estado.exito) {
      alGuardarActual.current();
    }
  }, [estado]);

  return (
    <form
      action={accionFormulario}
      onInput={(evento) => {
        const datos = new FormData(evento.currentTarget);
        const leer = (clave: string): string => {
          const valor = datos.get(clave);
          return typeof valor === 'string' ? valor : '';
        };
        setTextos({ titulo: leer('titulo'), texto: leer('texto'), enlace: leer('enlace') });
      }}
      className="flex flex-col gap-4 motion-safe:animate-entrar"
    >
      <input type="hidden" name="usuarioId" value={usuarioId} />
      {estado.exito ? null : <MensajeFormulario estado={estado} />}
      <CargadorArchivos
        nombre="subidaIds"
        etiqueta={publicacion === null ? 'Imagen' : 'Cambiar imagen'}
        ayuda={
          publicacion === null
            ? 'PNG, JPG o WEBP. Se muestra completa, sin recortes; horizontal se aprovecha mejor (por ejemplo 1600 × 900).'
            : 'Opcional. Si no sube otra, se mantiene la actual.'
        }
        maximo={1}
        error={estado.errores.subidaId}
        alElegir={(archivos) => {
          const elegido = archivos[0] ?? null;
          setArchivo((anterior) => (anterior === elegido ? anterior : elegido));
        }}
      />
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-marino">Vista previa en su Inicio</p>
        <div className="overflow-hidden rounded-xl border border-borde bg-superficie">
          {imagenPrevia === null ? (
            <p className="px-4 py-10 text-center text-sm text-apagado">
              Elija una imagen para ver cómo quedará.
            </p>
          ) : (
            <DiapositivaComunicado
              imagen={imagenPrevia}
              titulo={textos.titulo.trim() === '' ? null : textos.titulo}
              texto={textos.texto.trim() === '' ? null : textos.texto}
              enlace={textos.enlace.trim() === '' ? null : textos.enlace}
              enlaceActivo={false}
            />
          )}
        </div>
      </div>
      <Campo
        id={`${prefijo}-titulo`}
        name="titulo"
        etiqueta="Título"
        ayuda="Opcional."
        maxLength={120}
        defaultValue={estado.valores.titulo ?? publicacion?.titulo ?? undefined}
        error={estado.errores.titulo}
      />
      <AreaTexto
        id={`${prefijo}-texto`}
        name="texto"
        etiqueta="Texto corto"
        ayuda="Opcional. Se muestra junto a la imagen."
        rows={2}
        maxLength={500}
        defaultValue={estado.valores.texto ?? publicacion?.texto ?? undefined}
        error={estado.errores.texto}
      />
      <Campo
        id={`${prefijo}-enlace`}
        name="enlace"
        etiqueta="Enlace"
        ayuda="Opcional. Una dirección completa (https://…) o una sección del sistema, por ejemplo /tareas."
        maxLength={500}
        defaultValue={estado.valores.enlace ?? publicacion?.enlace ?? undefined}
        error={estado.errores.enlace}
      />
      <div className="flex flex-wrap gap-2">
        <BotonEnvio textoPendiente="Guardando…">{publicacion === null ? 'Publicar' : 'Guardar cambios'}</BotonEnvio>
        <button
          type="button"
          onClick={alCancelar}
          className="inline-flex min-h-11 items-center rounded-md px-4 text-sm font-semibold text-apagado hover:text-marino"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

function MenuAcciones({
  publicacion,
  alVer,
  alEditar,
  alConfirmarRetiro,
}: {
  publicacion: PublicacionGestion;
  alVer: () => void;
  alEditar: () => void;
  alConfirmarRetiro: () => void;
}): ReactNode {
  const [abierto, setAbierto] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) {
      return undefined;
    }

    const cerrarFuera = (evento: PointerEvent): void => {
      if (contenedor.current !== null && !contenedor.current.contains(evento.target as Node)) {
        setAbierto(false);
      }
    };
    const cerrarConEscape = (evento: KeyboardEvent): void => {
      if (evento.key === 'Escape') {
        setAbierto(false);
      }
    };

    document.addEventListener('pointerdown', cerrarFuera);
    document.addEventListener('keydown', cerrarConEscape);

    return () => {
      document.removeEventListener('pointerdown', cerrarFuera);
      document.removeEventListener('keydown', cerrarConEscape);
    };
  }, [abierto]);

  const opcion = (icono: ReactNode, texto: string, alElegir: () => void, peligro = false): ReactNode => (
    <button
      type="button"
      role="menuitem"
      disabled={pendiente}
      onClick={() => {
        setAbierto(false);
        alElegir();
      }}
      className={cn(
        'flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium transition-colors disabled:opacity-60',
        peligro ? 'text-rojo hover:bg-rojo/10' : 'text-tinta hover:bg-fondo',
      )}
    >
      {icono}
      {texto}
    </button>
  );

  return (
    <div ref={contenedor} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => {
          setAbierto((actual) => !actual);
        }}
        className="grid size-9 place-items-center rounded-full bg-superficie/90 text-marino shadow-sm backdrop-blur transition-colors hover:bg-superficie"
      >
        <EllipsisVertical aria-hidden="true" className="size-5" />
        <span className="sr-only">Acciones de la imagen</span>
      </button>
      {abierto ? (
        <div
          role="menu"
          className="absolute top-11 right-0 z-20 w-52 overflow-hidden rounded-lg border border-borde bg-superficie py-1 shadow-[0_10px_30px_rgb(1_41_93/0.15)] motion-safe:animate-entrar"
        >
          {opcion(<Expand aria-hidden="true" className="size-4" />, 'Ver completa', alVer)}
          {publicacion.activa ? opcion(<Pencil aria-hidden="true" className="size-4" />, 'Editar', alEditar) : null}
          {publicacion.activa
            ? opcion(<EyeOff aria-hidden="true" className="size-4" />, 'Retirar de Inicio', alConfirmarRetiro, true)
            : opcion(<RotateCcw aria-hidden="true" className="size-4" />, 'Volver a publicar', () => {
                iniciar(async () => {
                  const resultado = await cambiarEstadoPublicacion(publicacion.id, true);
                  setMensaje(resultado.exito ? null : resultado.mensaje);
                });
              })}
        </div>
      ) : null}
      {mensaje === null ? null : (
        <p role="alert" className="absolute top-11 right-0 z-20 w-60 rounded-md bg-rojo px-3 py-2 text-xs text-superficie">
          {mensaje}
        </p>
      )}
    </div>
  );
}

function ConfirmarRetiro({ publicacion, alCancelar }: { publicacion: PublicacionGestion; alCancelar: () => void }): ReactNode {
  const [estado, accion] = useActionState(cambiarEstadoPublicacion.bind(null, publicacion.id, false), ESTADO_INICIAL);

  return (
    <form action={accion} className="flex flex-col gap-3 rounded-lg border border-rojo/30 bg-rojo/5 p-3 motion-safe:animate-entrar">
      {estado.exito ? null : <MensajeFormulario estado={estado} />}
      <p className="text-sm text-tinta">
        ¿Retirar esta imagen de Inicio? No se borra: queda en «Retiradas» y se puede volver a publicar.
      </p>
      <div className="flex flex-wrap gap-2">
        <BotonEnvio textoPendiente="Retirando…" variante="peligro">
          Sí, retirar
        </BotonEnvio>
        <button
          type="button"
          onClick={alCancelar}
          className="inline-flex min-h-11 items-center rounded-md px-4 text-sm font-semibold text-apagado hover:text-marino"
        >
          No
        </button>
      </div>
    </form>
  );
}

function TarjetaPublicacion({ publicacion, usuarioId }: { publicacion: PublicacionGestion; usuarioId: string }): ReactNode {
  const [modo, setModo] = useState<'ver' | 'editar' | 'retirar'>('ver');
  const [ampliada, setAmpliada] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (ampliada) {
      dialogo.current?.showModal();
    } else {
      dialogo.current?.close();
    }
  }, [ampliada]);

  return (
    <li
      className={cn(
        'relative flex flex-col rounded-xl border focus-within:z-30 bg-superficie shadow-[0_1px_2px_rgb(1_41_93/0.04)] motion-safe:animate-entrar',
        publicacion.activa ? 'border-borde' : 'border-dashed border-borde',
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-xl bg-marino">
        <img
          src={`/archivos/${publicacion.archivoId}`}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 size-full scale-110 object-cover opacity-50 blur-xl"
        />
        <img
          src={`/archivos/${publicacion.archivoId}`}
          alt={publicacion.titulo ?? publicacion.nombreArchivo}
          loading="lazy"
          className={cn('relative size-full object-contain', !publicacion.activa && 'opacity-70 grayscale')}
        />
        {publicacion.activa ? null : (
          <span className="absolute top-2 left-2 rounded-full bg-marino/80 px-2.5 py-1 text-xs font-semibold text-superficie">
            Retirada
          </span>
        )}
      </div>
      <div className="absolute top-2 right-2 z-10">
        <MenuAcciones
          publicacion={publicacion}
          alVer={() => {
            setAmpliada(true);
          }}
          alEditar={() => {
            setModo('editar');
          }}
          alConfirmarRetiro={() => {
            setModo('retirar');
          }}
        />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {modo === 'editar' ? (
          <FormularioPublicacion
            accion={editarPublicacion.bind(null, publicacion.id)}
            usuarioId={usuarioId}
            publicacion={publicacion}
            alGuardar={() => {
              setModo('ver');
            }}
            alCancelar={() => {
              setModo('ver');
            }}
          />
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <p className="font-semibold break-words text-marino">{publicacion.titulo ?? 'Sin título'}</p>
              {publicacion.texto === null ? null : (
                <p className="line-clamp-3 text-sm break-words text-apagado">{publicacion.texto}</p>
              )}
            </div>
            {publicacion.enlace === null ? null : (
              <p className="flex items-center gap-1.5 text-xs break-all text-apagado">
                <Link2 aria-hidden="true" className="size-3.5 shrink-0" />
                {publicacion.enlace}
              </p>
            )}
            <p className="mt-auto text-xs text-apagado">
              {publicacion.activa
                ? `Publicada por ${publicacion.creadaPor} · ${formatearFechaHora(publicacion.creadaEn)}`
                : `Retirada por ${publicacion.retiradaPor ?? ''} · ${publicacion.retiradaEn === null ? '' : formatearFechaHora(publicacion.retiradaEn)}`}
            </p>
            {modo === 'retirar' ? (
              <ConfirmarRetiro
                publicacion={publicacion}
                alCancelar={() => {
                  setModo('ver');
                }}
              />
            ) : null}
          </>
        )}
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
          alt={publicacion.titulo ?? publicacion.nombreArchivo}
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
    </li>
  );
}

export function GestorPublicaciones({
  datos,
  usuarioId,
  nombre,
}: {
  datos: PublicacionesGestion;
  usuarioId: string;
  nombre: string;
}): ReactNode {
  const [creando, setCreando] = useState(false);
  const activas = datos.publicaciones.filter(({ activa }) => activa);
  const retiradas = datos.publicaciones.filter(({ activa }) => !activa);

  return (
    <section className="mt-6 rounded-xl border border-borde bg-superficie p-4 shadow-[0_1px_2px_rgb(1_41_93/0.04)] sm:p-5">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-marino">Imágenes en su Inicio</h2>
          <p className="text-sm text-apagado">
            Solo {nombre} las ve, en su página de Inicio. Si hay varias, pasan en carrusel.
          </p>
        </div>
        {creando ? null : (
          <button
            type="button"
            onClick={() => {
              setCreando(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-marino px-4 text-sm font-semibold text-white hover:bg-marino-medio"
          >
            <ImagePlus aria-hidden="true" className="size-4" />
            Subir imagen
          </button>
        )}
      </header>
      {creando ? (
        <div className="mb-6 rounded-xl border border-marino-claro/40 bg-fondo/50 p-4">
          <FormularioPublicacion
            accion={crearPublicacion}
            usuarioId={usuarioId}
            publicacion={null}
            alGuardar={() => {
              setCreando(false);
            }}
            alCancelar={() => {
              setCreando(false);
            }}
          />
        </div>
      ) : null}
      {activas.length === 0 ? (
        <p className="rounded-lg border border-dashed border-borde px-4 py-6 text-center text-sm text-apagado">
          No tiene imágenes publicadas. Mientras no tenga, su Inicio muestra «Tareas abiertas» en ese lugar.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {activas.map((publicacion) => (
            <TarjetaPublicacion key={publicacion.id} publicacion={publicacion} usuarioId={usuarioId} />
          ))}
        </ul>
      )}
      {retiradas.length === 0 ? null : (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-semibold text-marino hover:underline">
            Retiradas ({retiradas.length})
          </summary>
          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {retiradas.map((publicacion) => (
              <TarjetaPublicacion key={publicacion.id} publicacion={publicacion} usuarioId={usuarioId} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
