'use client';

import { type ComparticionWorkspace, MAXIMO_ARCHIVOS_POR_ENVIO, type TareaWorkspace } from '@sige/types';
import { cn } from '@sige/ui/cn';
import { Boton, Campo, Casilla, Seleccion } from '@sige/ui/components';
import { Archive, EllipsisVertical, FolderPlus, Pencil, Share2, Upload, UserMinus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useActionState, useEffect, useId, useRef, useState, useTransition } from 'react';
import { FormularioConfirmacion } from '@/components/confirm-action-form';
import { CargadorArchivos } from '@/components/file-uploader';
import { MensajeFormulario } from '@/components/form-message';
import { BotonEnvio } from '@/components/submit-button';
import { formatearFechaHora } from '@/lib/format';
import { ESTADO_INICIAL } from '@/lib/form-state';
import { archivarCarpeta, compartirCarpeta, crearCarpeta, dejarDeCompartir, renombrarCarpeta, subirArchivos } from './actions';

export function SelectorPersona({
  personas,
  actual,
}: {
  personas: { id: string; nombre: string }[];
  actual: string;
}): ReactNode {
  const router = useRouter();
  const id = useId();

  return (
    <div className="w-full sm:w-72">
      <Seleccion
        id={id}
        etiqueta="Workspace de"
        buscable
        value={actual}
        onChange={(evento) => {
          router.push(`/workspace?usuario=${evento.target.value}`);
        }}
      >
        {personas.map((persona) => (
          <option key={persona.id} value={persona.id}>
            {persona.nombre}
          </option>
        ))}
      </Seleccion>
    </div>
  );
}

function FormularioCarpeta({ padreId, alCancelar }: { padreId: string | null; alCancelar: () => void }): ReactNode {
  const [estado, accion] = useActionState(crearCarpeta, ESTADO_INICIAL);
  const id = useId();
  const [vueltas, setVueltas] = useState(0);

  useEffect(() => {
    if (estado.exito) {
      setVueltas((actual) => actual + 1);
    }
  }, [estado]);

  return (
    <form action={accion} className="flex flex-col gap-3">
      <MensajeFormulario estado={estado} />
      <input type="hidden" name="padreId" value={padreId ?? ''} />
      <Campo
        key={vueltas}
        id={`${id}-nombre`}
        name="nombre"
        etiqueta="Nombre de la carpeta"
        maxLength={80}
        required
        autoFocus
        defaultValue={estado.exito ? '' : estado.valores.nombre}
        error={estado.errores.nombre ?? estado.errores.padreId}
      />
      <div className="flex flex-wrap gap-2">
        <BotonEnvio textoPendiente="Creando…">Crear carpeta</BotonEnvio>
        <Boton variante="sutil" onClick={alCancelar}>
          Cerrar
        </Boton>
      </div>
    </form>
  );
}

function FormularioSubida({
  carpetaId,
  tareas,
  alCancelar,
}: {
  carpetaId: string | null;
  tareas: TareaWorkspace[];
  alCancelar: () => void;
}): ReactNode {
  const [estado, accion] = useActionState(subirArchivos, ESTADO_INICIAL);
  const id = useId();
  const [vueltas, setVueltas] = useState(0);

  useEffect(() => {
    if (estado.exito) {
      setVueltas((actual) => actual + 1);
    }
  }, [estado]);

  return (
    <form action={accion} className="flex flex-col gap-4">
      <MensajeFormulario estado={estado} />
      <input type="hidden" name="carpetaId" value={carpetaId ?? ''} />
      <CargadorArchivos
        key={vueltas}
        nombre="subidaIds"
        etiqueta="Archivos"
        ayuda={`Hasta ${String(MAXIMO_ARCHIVOS_POR_ENVIO)} archivos por vez. Si ya existe uno con el mismo nombre en esta carpeta, se guarda como versión nueva y la anterior se conserva.`}
        maximo={MAXIMO_ARCHIVOS_POR_ENVIO}
        error={estado.errores.subidaIds}
      />
      <Seleccion
        key={`tarea-${String(vueltas)}`}
        id={`${id}-tarea`}
        name="tareaId"
        etiqueta="Tarea relacionada (opcional)"
        ayuda="Si elige una tarea, quien la asignó y su revisor reciben un aviso y ven los archivos desde la tarea."
        buscable
        defaultValue={estado.exito ? '' : (estado.valores.tareaId ?? '')}
        error={estado.errores.tareaId}
      >
        <option value="">Sin tarea</option>
        {tareas.map((tarea) => (
          <option key={tarea.id} value={tarea.id}>
            {tarea.codigo} · {tarea.titulo}
          </option>
        ))}
      </Seleccion>
      <div className="flex flex-wrap gap-2">
        <BotonEnvio textoPendiente="Guardando…">Guardar en el Workspace</BotonEnvio>
        <Boton variante="sutil" onClick={alCancelar}>
          Cerrar
        </Boton>
      </div>
    </form>
  );
}

function QuitarComparticion({ carpetaId, comparticion }: { carpetaId: string; comparticion: ComparticionWorkspace }): ReactNode {
  const [pendiente, iniciar] = useTransition();
  const [mensaje, setMensaje] = useState<string | null>(null);

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold text-tinta">{comparticion.persona.nombre}</span>
        <span className="text-xs text-apagado">Desde el {formatearFechaHora(comparticion.compartidaEn)}</span>
        {mensaje === null ? null : <span className="text-xs font-medium text-rojo">{mensaje}</span>}
      </span>
      <Boton
        variante="sutil"
        disabled={pendiente}
        onClick={() => {
          iniciar(async () => {
            const resultado = await dejarDeCompartir(carpetaId, comparticion.id);
            setMensaje(resultado.exito ? null : resultado.mensaje);
          });
        }}
      >
        <UserMinus aria-hidden="true" className="size-4" />
        {pendiente ? 'Quitando…' : 'Quitar'}
      </Boton>
    </li>
  );
}

function PanelCompartir({
  carpetaId,
  companeros,
  comparticiones,
  alCancelar,
}: {
  carpetaId: string;
  companeros: { id: string; nombre: string }[];
  comparticiones: ComparticionWorkspace[];
  alCancelar: () => void;
}): ReactNode {
  const [estado, accion] = useActionState(compartirCarpeta.bind(null, carpetaId), ESTADO_INICIAL);
  const id = useId();
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const yaCompartidas = new Set(comparticiones.map(({ persona }) => persona.id));
  const disponibles = companeros.filter(({ id: personaId }) => !yaCompartidas.has(personaId));
  const termino = busqueda
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
  const visibles =
    termino === ''
      ? disponibles
      : disponibles.filter(({ nombre }) =>
          nombre
            .normalize('NFD')
            .replace(/\p{Diacritic}/gu, '')
            .toLowerCase()
            .includes(termino),
        );
  const todosVisiblesElegidos = visibles.length > 0 && visibles.every(({ id: personaId }) => elegidos.includes(personaId));

  useEffect(() => {
    if (estado.exito) {
      setElegidos([]);
      setBusqueda('');
    }
  }, [estado]);

  const alternar = (personaId: string, marcado: boolean): void => {
    setElegidos((actuales) => (marcado ? [...actuales, personaId] : actuales.filter((actual) => actual !== personaId)));
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-apagado">
        Las personas con quienes comparta esta carpeta pueden ver, descargar y comentar sus archivos y subcarpetas. No pueden subir,
        mover ni archivar nada.
      </p>
      <form action={accion} className="flex flex-col gap-3">
        <MensajeFormulario estado={estado} />
        {elegidos.map((personaId) => (
          <input key={personaId} type="hidden" name="usuarioIds" value={personaId} />
        ))}
        {disponibles.length === 0 ? (
          <p className="text-sm text-apagado">Ya está compartida con todas las personas activas.</p>
        ) : (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium text-tinta">Compartir con</legend>
            <Campo
              id={`${id}-busqueda`}
              etiqueta="Buscar persona"
              type="search"
              autoComplete="off"
              value={busqueda}
              onChange={(evento) => {
                setBusqueda(evento.target.value);
              }}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-marino tabular-nums">
                {elegidos.length === 0 ? 'Ninguna persona marcada' : `${String(elegidos.length)} marcada${elegidos.length === 1 ? '' : 's'}`}
              </span>
              <span className="flex gap-1">
                {visibles.length === 0 ? null : (
                  <button
                    type="button"
                    onClick={() => {
                      const ids = visibles.map(({ id: personaId }) => personaId);
                      setElegidos((actuales) =>
                        todosVisiblesElegidos ? actuales.filter((actual) => !ids.includes(actual)) : [...new Set([...actuales, ...ids])],
                      );
                    }}
                    className="rounded-md px-2 py-1 font-semibold text-marino-claro hover:bg-fondo"
                  >
                    {todosVisiblesElegidos ? 'Desmarcar las mostradas' : 'Marcar las mostradas'}
                  </button>
                )}
                {elegidos.length === 0 ? null : (
                  <button
                    type="button"
                    onClick={() => {
                      setElegidos([]);
                    }}
                    className="rounded-md px-2 py-1 font-semibold text-apagado hover:bg-fondo hover:text-marino"
                  >
                    Limpiar
                  </button>
                )}
              </span>
            </div>
            {visibles.length === 0 ? (
              <p className="rounded-md border border-dashed border-borde p-3 text-sm text-apagado">Nadie coincide con la búsqueda.</p>
            ) : (
              <div className="grid max-h-64 gap-2 overflow-y-auto rounded-md border border-borde p-3 sm:grid-cols-2">
                {visibles.map((persona) => (
                  <Casilla
                    key={persona.id}
                    id={`${id}-persona-${persona.id}`}
                    etiqueta={persona.nombre}
                    checked={elegidos.includes(persona.id)}
                    onChange={(evento) => {
                      alternar(persona.id, evento.target.checked);
                    }}
                  />
                ))}
              </div>
            )}
            {estado.errores.usuarioIds === undefined ? null : (
              <p className="text-sm font-medium text-rojo">{estado.errores.usuarioIds}</p>
            )}
          </fieldset>
        )}
        <div className="flex flex-wrap gap-2">
          <BotonEnvio textoPendiente="Compartiendo…" disabled={elegidos.length === 0}>
            {elegidos.length > 1 ? `Compartir con ${String(elegidos.length)} personas` : 'Compartir'}
          </BotonEnvio>
          <Boton variante="sutil" onClick={alCancelar}>
            Cerrar
          </Boton>
        </div>
      </form>
      <div className="border-t border-borde pt-3">
        <p className="text-sm font-semibold text-tinta">
          {comparticiones.length === 0 ? 'Esta carpeta no está compartida.' : `Compartida con ${String(comparticiones.length)}`}
        </p>
        {comparticiones.length === 0 ? null : (
          <ul className="flex flex-col divide-y divide-borde">
            {comparticiones.map((comparticion) => (
              <QuitarComparticion key={comparticion.id} carpetaId={carpetaId} comparticion={comparticion} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function HerramientasWorkspace({
  carpetaId,
  tareas,
  companeros,
  comparticiones,
}: {
  carpetaId: string | null;
  tareas: TareaWorkspace[];
  companeros: { id: string; nombre: string }[];
  comparticiones: ComparticionWorkspace[];
}): ReactNode {
  const [panel, setPanel] = useState<'carpeta' | 'subida' | 'compartir' | null>(null);
  const cerrar = (): void => {
    setPanel(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Boton
          variante={panel === 'subida' ? 'primario' : 'secundario'}
          aria-expanded={panel === 'subida'}
          onClick={() => {
            setPanel(panel === 'subida' ? null : 'subida');
          }}
        >
          <Upload aria-hidden="true" className="size-4" />
          Subir archivos
        </Boton>
        <Boton
          variante={panel === 'carpeta' ? 'primario' : 'secundario'}
          aria-expanded={panel === 'carpeta'}
          onClick={() => {
            setPanel(panel === 'carpeta' ? null : 'carpeta');
          }}
        >
          <FolderPlus aria-hidden="true" className="size-4" />
          Nueva carpeta
        </Boton>
        {carpetaId === null ? null : (
          <Boton
            variante={panel === 'compartir' ? 'primario' : 'secundario'}
            aria-expanded={panel === 'compartir'}
            onClick={() => {
              setPanel(panel === 'compartir' ? null : 'compartir');
            }}
          >
            <Share2 aria-hidden="true" className="size-4" />
            Compartir carpeta
            {comparticiones.length === 0 ? null : (
              <span className="rounded-full bg-dorado-suave px-2 text-xs font-bold text-dorado-oscuro">{comparticiones.length}</span>
            )}
          </Boton>
        )}
      </div>
      {panel === null ? null : (
        <div className="rounded-xl border border-borde bg-superficie p-4 shadow-[0_1px_2px_rgb(1_41_93/0.04)] motion-safe:animate-entrar sm:p-5">
          {panel === 'carpeta' ? <FormularioCarpeta padreId={carpetaId} alCancelar={cerrar} /> : null}
          {panel === 'subida' ? <FormularioSubida carpetaId={carpetaId} tareas={tareas} alCancelar={cerrar} /> : null}
          {panel === 'compartir' && carpetaId !== null ? (
            <PanelCompartir carpetaId={carpetaId} companeros={companeros} comparticiones={comparticiones} alCancelar={cerrar} />
          ) : null}
        </div>
      )}
    </div>
  );
}

function FormularioRenombrar({
  carpeta,
  alCancelar,
}: {
  carpeta: { id: string; nombre: string };
  alCancelar: () => void;
}): ReactNode {
  const [estado, accion] = useActionState(renombrarCarpeta.bind(null, carpeta.id), ESTADO_INICIAL);
  const id = useId();

  useEffect(() => {
    if (estado.exito) {
      alCancelar();
    }
  }, [estado, alCancelar]);

  return (
    <form action={accion} className="flex flex-col gap-3">
      {estado.exito ? null : <MensajeFormulario estado={estado} />}
      <Campo
        id={`${id}-nombre`}
        name="nombre"
        etiqueta="Nuevo nombre"
        maxLength={80}
        required
        autoFocus
        defaultValue={estado.valores.nombre ?? carpeta.nombre}
        error={estado.errores.nombre}
      />
      <div className="flex flex-wrap gap-2">
        <BotonEnvio textoPendiente="Guardando…">Guardar</BotonEnvio>
        <Boton variante="sutil" onClick={alCancelar}>
          Cancelar
        </Boton>
      </div>
    </form>
  );
}

export function AccionesCarpeta({ carpeta }: { carpeta: { id: string; nombre: string } }): ReactNode {
  const [abierto, setAbierto] = useState(false);
  const [modo, setModo] = useState<'renombrar' | 'archivar' | null>(null);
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
      onClick={() => {
        setAbierto(false);
        alElegir();
      }}
      className={cn(
        'flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium transition-colors',
        peligro ? 'text-rojo hover:bg-rojo/10' : 'text-tinta hover:bg-fondo',
      )}
    >
      {icono}
      {texto}
    </button>
  );

  return (
    <>
      <div ref={contenedor} className="absolute top-2 right-2">
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={abierto}
          onClick={() => {
            setAbierto((actual) => !actual);
          }}
          className="grid size-9 place-items-center rounded-full text-apagado transition-colors hover:bg-fondo hover:text-marino"
        >
          <EllipsisVertical aria-hidden="true" className="size-5" />
          <span className="sr-only">Acciones de la carpeta {carpeta.nombre}</span>
        </button>
        {abierto ? (
          <div
            role="menu"
            className="absolute top-10 right-0 z-20 w-48 overflow-hidden rounded-lg border border-borde bg-superficie py-1 shadow-[0_10px_30px_rgb(1_41_93/0.15)] motion-safe:animate-entrar"
          >
            {opcion(<Pencil aria-hidden="true" className="size-4" />, 'Renombrar', () => {
              setModo('renombrar');
            })}
            {opcion(
              <Archive aria-hidden="true" className="size-4" />,
              'Archivar',
              () => {
                setModo('archivar');
              },
              true,
            )}
          </div>
        ) : null}
      </div>
      {modo === null ? null : (
        <div className="mt-3 border-t border-borde pt-3 motion-safe:animate-entrar">
          {modo === 'renombrar' ? (
            <FormularioRenombrar
              carpeta={carpeta}
              alCancelar={() => {
                setModo(null);
              }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <FormularioConfirmacion
                accion={archivarCarpeta.bind(null, carpeta.id)}
                etiquetaBoton="Archivar carpeta"
                textoPendiente="Archivando…"
                variante="peligro"
                pedirMotivo
                ayudaMotivo="La carpeta y todo lo que contiene dejan de verse, pero no se borran: los archivos quedan en «Archivados»."
              />
              <Boton
                variante="sutil"
                className="self-start"
                onClick={() => {
                  setModo(null);
                }}
              >
                Cancelar
              </Boton>
            </div>
          )}
        </div>
      )}
    </>
  );
}
