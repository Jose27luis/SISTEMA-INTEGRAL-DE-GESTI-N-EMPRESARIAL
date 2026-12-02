'use client';

import type { PublicacionGestion, PublicacionesGestion } from '@sige/types';
import { cn } from '@sige/ui/cn';
import { AreaTexto, Campo, Casilla } from '@sige/ui/components';
import { ImagePlus, Link2, Pencil, RotateCcw, Users } from 'lucide-react';
import { type ReactNode, useActionState, useEffect, useRef, useState } from 'react';
import { CargadorArchivos } from '@/components/file-uploader';
import { MensajeFormulario } from '@/components/form-message';
import { BotonEnvio } from '@/components/submit-button';
import { ESTADO_INICIAL, type EstadoFormulario } from '@/lib/form-state';
import { formatearFechaHora } from '@/lib/format';
import { cambiarEstadoPublicacion, crearPublicacion, editarPublicacion } from './announcement-actions';

type AccionFormulario = (anterior: EstadoFormulario, datos: FormData) => Promise<EstadoFormulario>;
type Rol = PublicacionesGestion['roles'][number];

function FormularioPublicacion({
  accion,
  roles,
  publicacion,
  alGuardar,
  alCancelar,
}: {
  accion: AccionFormulario;
  roles: Rol[];
  publicacion: PublicacionGestion | null;
  alGuardar: () => void;
  alCancelar: () => void;
}): ReactNode {
  const [estado, accionFormulario] = useActionState(accion, ESTADO_INICIAL);
  const [paraTodos, setParaTodos] = useState(publicacion?.paraTodos ?? false);
  const alGuardarActual = useRef(alGuardar);
  const prefijo = publicacion?.id ?? 'nueva';
  const elegidos = new Set(publicacion?.roles.map(({ id }) => id) ?? []);

  useEffect(() => {
    alGuardarActual.current = alGuardar;
  }, [alGuardar]);

  useEffect(() => {
    if (estado.exito) {
      alGuardarActual.current();
    }
  }, [estado]);

  return (
    <form action={accionFormulario} className="flex flex-col gap-4 motion-safe:animate-entrar">
      {estado.exito ? null : <MensajeFormulario estado={estado} />}
      <CargadorArchivos
        nombre="subidaIds"
        etiqueta={publicacion === null ? 'Imagen' : 'Cambiar imagen'}
        ayuda={
          publicacion === null
            ? 'PNG, JPG o WEBP. Se ve mejor horizontal (4:3), por ejemplo 1200 × 900.'
            : 'Opcional. Si no sube otra, se mantiene la actual.'
        }
        maximo={1}
        error={estado.errores.subidaId}
      />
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
        ayuda="Opcional. Se muestra debajo de la imagen."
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
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium text-tinta">¿Quiénes la ven?</legend>
        <Casilla
          id={`${prefijo}-para-todos`}
          name="paraTodos"
          etiqueta="Todos los roles"
          descripcion="Todo el personal la verá en su Inicio."
          checked={paraTodos}
          onChange={(evento) => {
            setParaTodos(evento.target.checked);
          }}
        />
        {paraTodos ? null : (
          <div className="grid gap-2 rounded-lg border border-borde p-3 sm:grid-cols-2">
            {roles.map((rol) => (
              <Casilla
                key={rol.id}
                id={`${prefijo}-rol-${rol.id}`}
                name="rolIds"
                value={rol.id}
                etiqueta={rol.nombre}
                defaultChecked={elegidos.has(rol.id)}
              />
            ))}
          </div>
        )}
        {estado.errores.rolIds === undefined ? null : <p className="text-sm text-rojo">{estado.errores.rolIds}</p>}
      </fieldset>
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

function BotonEstado({ publicacion }: { publicacion: PublicacionGestion }): ReactNode {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, accion] = useActionState(cambiarEstadoPublicacion.bind(null, publicacion.id, !publicacion.activa), ESTADO_INICIAL);

  if (publicacion.activa && !confirmando) {
    return (
      <button
        type="button"
        onClick={() => {
          setConfirmando(true);
        }}
        className="inline-flex min-h-9 items-center rounded-md px-3 text-sm font-semibold text-rojo hover:bg-rojo/10"
      >
        Retirar
      </button>
    );
  }

  return (
    <form action={accion} className="flex flex-wrap items-center gap-2">
      {estado.exito ? null : <MensajeFormulario estado={estado} />}
      {publicacion.activa ? <span className="text-sm text-tinta">¿Retirarla de Inicio?</span> : null}
      <BotonEnvio textoPendiente="Un momento…" variante="secundario">
        {publicacion.activa ? (
          'Sí, retirar'
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <RotateCcw aria-hidden="true" className="size-4" />
            Volver a publicar
          </span>
        )}
      </BotonEnvio>
      {publicacion.activa ? (
        <button
          type="button"
          onClick={() => {
            setConfirmando(false);
          }}
          className="text-sm font-semibold text-apagado hover:text-marino"
        >
          No
        </button>
      ) : null}
    </form>
  );
}

function TarjetaPublicacion({ publicacion, roles }: { publicacion: PublicacionGestion; roles: Rol[] }): ReactNode {
  const [editando, setEditando] = useState(false);

  return (
    <li
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border bg-superficie shadow-[0_1px_2px_rgb(1_41_93/0.04)] motion-safe:animate-entrar',
        publicacion.activa ? 'border-borde' : 'border-dashed border-borde opacity-80',
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-fondo">
        <img
          src={`/archivos/${publicacion.archivoId}`}
          alt={publicacion.titulo ?? publicacion.nombreArchivo}
          loading="lazy"
          className={cn('size-full object-cover', !publicacion.activa && 'grayscale')}
        />
        {publicacion.activa ? null : (
          <span className="absolute top-2 left-2 rounded-full bg-marino/80 px-2.5 py-1 text-xs font-semibold text-superficie">
            Retirada
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {editando ? (
          <FormularioPublicacion
            accion={editarPublicacion.bind(null, publicacion.id)}
            roles={roles}
            publicacion={publicacion}
            alGuardar={() => {
              setEditando(false);
            }}
            alCancelar={() => {
              setEditando(false);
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
            <p className="flex flex-wrap items-center gap-1.5 text-xs">
              <Users aria-hidden="true" className="size-3.5 text-apagado" />
              {publicacion.paraTodos ? (
                <span className="rounded-full bg-marino px-2 py-0.5 font-semibold text-superficie">Todos los roles</span>
              ) : (
                publicacion.roles.map((rol) => (
                  <span key={rol.id} className="rounded-full bg-fondo px-2 py-0.5 font-medium text-marino">
                    {rol.nombre}
                  </span>
                ))
              )}
            </p>
            {publicacion.enlace === null ? null : (
              <p className="flex items-center gap-1.5 text-xs break-all text-apagado">
                <Link2 aria-hidden="true" className="size-3.5 shrink-0" />
                {publicacion.enlace}
              </p>
            )}
            <p className="text-xs text-apagado">
              {publicacion.activa
                ? `Publicada por ${publicacion.creadaPor} · ${formatearFechaHora(publicacion.creadaEn)}`
                : `Retirada por ${publicacion.retiradaPor ?? ''} · ${publicacion.retiradaEn === null ? '' : formatearFechaHora(publicacion.retiradaEn)}`}
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-borde pt-3">
              {publicacion.activa ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditando(true);
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-marino hover:bg-fondo"
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  Editar
                </button>
              ) : null}
              <BotonEstado publicacion={publicacion} />
            </div>
          </>
        )}
      </div>
    </li>
  );
}

export function GestorPublicaciones({ datos }: { datos: PublicacionesGestion }): ReactNode {
  const [creando, setCreando] = useState(false);
  const activas = datos.publicaciones.filter(({ activa }) => activa);
  const retiradas = datos.publicaciones.filter(({ activa }) => !activa);

  return (
    <section className="mb-8 rounded-xl border border-borde bg-superficie p-4 shadow-[0_1px_2px_rgb(1_41_93/0.04)] sm:p-5">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-marino">Imágenes de Inicio</h2>
          <p className="text-sm text-apagado">
            Lo que cada rol ve en su página de Inicio. Si un rol tiene varias, pasan en carrusel.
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
            Nueva imagen
          </button>
        )}
      </header>
      {creando ? (
        <div className="mb-6 rounded-xl border border-marino-claro/40 bg-fondo/50 p-4">
          <FormularioPublicacion
            accion={crearPublicacion}
            roles={datos.roles}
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
          No hay imágenes publicadas. Mientras no haya, Inicio muestra «Tareas abiertas» en ese lugar.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {activas.map((publicacion) => (
            <TarjetaPublicacion key={publicacion.id} publicacion={publicacion} roles={datos.roles} />
          ))}
        </ul>
      )}
      {retiradas.length === 0 ? null : (
        <details className="mt-6 group">
          <summary className="cursor-pointer text-sm font-semibold text-marino hover:underline">
            Retiradas ({retiradas.length})
          </summary>
          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {retiradas.map((publicacion) => (
              <TarjetaPublicacion key={publicacion.id} publicacion={publicacion} roles={datos.roles} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
