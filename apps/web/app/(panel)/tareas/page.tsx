import {
  ETIQUETAS_ESTADO_TAREA,
  ETIQUETAS_PRIORIDAD,
  esquemaBandejasTareas,
  esquemaFiltroTareas,
  esquemaOpcionesTarea,
  esquemaPaginaTareas,
  PRIORIDADES,
} from '@sige/types';
import { cn } from '@sige/ui/cn';
import { Alerta, Seleccion } from '@sige/ui/components';
import { CalendarDays, ChevronDown, Columns3, List, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SinAcceso } from '@/components/no-access';
import { EncabezadoPagina } from '@/components/page-header';
import { solicitarApi } from '@/lib/api';
import { fechaHoyEnLima } from '@/lib/format';
import { obtenerPerfil, tienePermiso } from '@/lib/profile';
import { VistaCalendario, VistaLista, VistaTablero } from './task-views';

export const metadata: Metadata = { title: 'Tareas · TORRES ASOCIADOS' };

type ParametrosBusqueda = Record<string, string | string[] | undefined>;

const VISTAS = [
  { clave: 'lista', etiqueta: 'Lista', icono: List },
  { clave: 'tablero', etiqueta: 'Tablero', icono: Columns3 },
  { clave: 'calendario', etiqueta: 'Calendario', icono: CalendarDays },
] as const;

type Vista = (typeof VISTAS)[number]['clave'];

const CAMPOS_FILTRO = ['busqueda', 'estado', 'responsableId', 'clienteId', 'prioridad', 'atrasadas', 'mias', 'porConfirmar'] as const;
type CampoFiltro = (typeof CAMPOS_FILTRO)[number];
const CAMPOS_BANDEJA: readonly CampoFiltro[] = ['estado', 'atrasadas', 'mias', 'porConfirmar'];

const BANDEJAS = [
  { clave: 'mias', etiqueta: 'Mis tareas', ayuda: 'Abiertas donde soy responsable o colaborador', parametros: { mias: 'si', estado: 'ABIERTAS' } },
  { clave: 'atrasadas', etiqueta: 'Atrasadas', ayuda: 'Abiertas con el plazo vencido', parametros: { atrasadas: 'si' } },
  { clave: 'porConfirmar', etiqueta: 'Por confirmar', ayuda: 'El responsable aún no confirma que la recibió', parametros: { porConfirmar: 'si' } },
  { clave: 'enRevision', etiqueta: 'En revisión', ayuda: 'Entregadas, esperan la decisión del revisor', parametros: { estado: 'EN_REVISION' } },
  { clave: 'abiertas', etiqueta: 'Todas abiertas', ayuda: 'Todo lo que sigue en curso', parametros: { estado: 'ABIERTAS' } },
  { clave: 'cerradas', etiqueta: 'Cerradas', ayuda: 'Finalizadas o canceladas', parametros: { estado: 'CERRADAS' } },
] as const;

const NOMBRES_MES = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function primerValor(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor) ?? '';
}

function desplazarMes(mes: string, cantidad: number): string {
  const [anio, numero] = mes.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio ?? 2000, (numero ?? 1) - 1 + cantidad, 1));
  return fecha.toISOString().slice(0, 7);
}

function ultimoDia(mes: string): string {
  const [anio, numero] = mes.split('-').map(Number);
  return new Date(Date.UTC(anio ?? 2000, numero ?? 1, 0)).toISOString().slice(0, 10);
}

interface PropiedadesPaginaTareas {
  searchParams: Promise<ParametrosBusqueda>;
}

export default async function PaginaTareas({ searchParams }: PropiedadesPaginaTareas): Promise<ReactNode> {
  const perfil = await obtenerPerfil();

  if (!tienePermiso(perfil, 'tarea:ver')) {
    return <SinAcceso />;
  }

  const crudos = await searchParams;
  const vistaCruda = primerValor(crudos.vista);
  const vista: Vista = vistaCruda === 'tablero' || vistaCruda === 'calendario' ? vistaCruda : 'lista';
  const hoy = fechaHoyEnLima();
  const mesCrudo = primerValor(crudos.mes);
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/u.test(mesCrudo) ? mesCrudo : hoy.slice(0, 7);
  const valores = Object.fromEntries(CAMPOS_FILTRO.map((campo) => [campo, primerValor(crudos[campo]).trim()])) as Record<CampoFiltro, string>;

  if (CAMPOS_BANDEJA.every((campo) => valores[campo] === '')) {
    valores.estado = 'ABIERTAS';
  }

  const pagina = Number(primerValor(crudos.pagina)) || 1;
  const consulta = new URLSearchParams();

  for (const campo of CAMPOS_FILTRO) {
    if (valores[campo] !== '') {
      consulta.set(campo, valores[campo]);
    }
  }

  const enlace = (cambios: Record<string, string | null>, base: URLSearchParams = consulta): string => {
    const destino = new URLSearchParams(base);
    destino.set('vista', vista);

    if (vista === 'calendario') {
      destino.set('mes', mes);
    }

    for (const [clave, valor] of Object.entries(cambios)) {
      if (valor === null) {
        destino.delete(clave);
      } else {
        destino.set(clave, valor);
      }
    }

    return `/tareas?${destino.toString()}`;
  };

  const enlaceBandeja = (parametros: Record<string, string>): string => {
    const base = new URLSearchParams(consulta);

    for (const campo of CAMPOS_BANDEJA) {
      base.delete(campo);
    }

    return enlace(parametros, base);
  };

  const bandejaActiva = BANDEJAS.find(({ parametros }) =>
    CAMPOS_BANDEJA.every((campo) => valores[campo] === ((parametros as Record<string, string | undefined>)[campo] ?? '')),
  );

  const consultaApi = new URLSearchParams(consulta);

  if (vista === 'tablero') {
    consultaApi.set('porPagina', '500');
  } else if (vista === 'calendario') {
    consultaApi.set('desde', `${mes}-01`);
    consultaApi.set('hasta', ultimoDia(mes));
    consultaApi.set('porPagina', '500');
  } else {
    consultaApi.set('pagina', String(pagina));
    consultaApi.set('porPagina', '50');
  }

  const filtro = esquemaFiltroTareas.safeParse(Object.fromEntries(consultaApi));
  const [tareas, opciones, bandejas] = await Promise.all([
    filtro.success ? solicitarApi(`/tareas?${consultaApi.toString()}`, { esquema: esquemaPaginaTareas }) : Promise.resolve(null),
    solicitarApi('/tareas/opciones', { esquema: esquemaOpcionesTarea }),
    solicitarApi('/tareas/bandejas', { esquema: esquemaBandejasTareas }),
  ]);
  const asignadas = Number.parseInt(primerValor(crudos.asignadas), 10) || 0;
  const totalPaginas = tareas?.ok === true ? Math.max(1, Math.ceil(tareas.datos.total / tareas.datos.porPagina)) : 1;
  const nombreUsuario = new Map((opciones.ok ? opciones.datos.usuarios : []).map(({ id, nombre }) => [id, nombre]));
  const nombreCliente = new Map((opciones.ok ? opciones.datos.clientes : []).map(({ id, nombre }) => [id, nombre]));
  const filtrosActivos = [
    ...(valores.prioridad === '' ? [] : [{ campo: 'prioridad', texto: `Prioridad ${ETIQUETAS_PRIORIDAD[valores.prioridad as keyof typeof ETIQUETAS_PRIORIDAD].toLowerCase()}` }]),
    ...(valores.responsableId === '' ? [] : [{ campo: 'responsableId', texto: `Responsable: ${nombreUsuario.get(valores.responsableId) ?? 'elegido'}` }]),
    ...(valores.clienteId === '' ? [] : [{ campo: 'clienteId', texto: `Cliente: ${nombreCliente.get(valores.clienteId) ?? 'elegido'}` }]),
    ...(bandejaActiva === undefined && valores.estado !== '' && valores.estado !== 'ABIERTAS' && valores.estado !== 'CERRADAS'
      ? [{ campo: 'estado', texto: `Estado: ${ETIQUETAS_ESTADO_TAREA[valores.estado as keyof typeof ETIQUETAS_ESTADO_TAREA]}` }]
      : []),
  ];

  return (
    <>
      <EncabezadoPagina
        titulo="Tareas"
        descripcion={perfil.alcanceGlobal ? 'Todas las tareas de la empresa.' : 'Tareas en las que participa y las de sus clientes asignados.'}
        acciones={
          tienePermiso(perfil, 'tarea:crear') ? (
            <Link
              href="/tareas/nueva"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-marino px-4 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-marino-medio hover:shadow-md"
            >
              <Plus aria-hidden="true" className="size-4" />
              Nueva tarea
            </Link>
          ) : null
        }
      />
      <div className="flex flex-col gap-5">
        {asignadas > 1 ? (
          <Alerta tono="exito" titulo={`Se asignaron ${String(asignadas)} tareas`}>
            Cada responsable recibió su propia tarea y el aviso para confirmar la recepción.
          </Alerta>
        ) : null}

        <nav aria-label="Bandejas" className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <ul className="flex min-w-max gap-2 sm:grid sm:min-w-0 sm:grid-cols-3 lg:grid-cols-6">
            {BANDEJAS.map((bandeja, indice) => {
              const cantidad = bandejas.ok ? bandejas.datos[bandeja.clave] : null;
              const activa = bandejaActiva?.clave === bandeja.clave;
              const alerta = (bandeja.clave === 'atrasadas' || bandeja.clave === 'porConfirmar') && (cantidad ?? 0) > 0;

              return (
                <li key={bandeja.clave} className="motion-safe:animate-entrar" style={{ animationDelay: `${String(indice * 40)}ms` }}>
                  <Link
                    href={enlaceBandeja(bandeja.parametros)}
                    aria-current={activa ? 'page' : undefined}
                    title={bandeja.ayuda}
                    className={cn(
                      'flex min-w-36 flex-col gap-0.5 rounded-xl border px-4 py-3 transition-all hover:-translate-y-0.5 sm:min-w-0',
                      activa
                        ? 'border-marino bg-marino text-white shadow-[0_8px_22px_rgb(1_41_93/0.22)]'
                        : 'border-borde bg-superficie hover:border-marino-claro hover:shadow-[0_6px_18px_rgb(1_41_93/0.08)]',
                    )}
                  >
                    <span className={cn('text-xs font-semibold', activa ? 'text-white/80' : 'text-apagado')}>{bandeja.etiqueta}</span>
                    <span
                      className={cn(
                        'text-2xl font-semibold tabular-nums',
                        activa ? 'text-white' : alerta ? 'text-rojo' : 'text-marino',
                      )}
                    >
                      {cantidad ?? '—'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex flex-col gap-3 rounded-xl border border-borde bg-superficie p-3 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <form method="get" className="flex min-w-0 flex-1 items-center gap-2" role="search">
              {[...consulta.entries()]
                .filter(([clave]) => clave !== 'busqueda')
                .map(([clave, valor]) => (
                  <input key={clave} type="hidden" name={clave} value={valor} />
                ))}
              <input type="hidden" name="vista" value={vista} />
              {vista === 'calendario' ? <input type="hidden" name="mes" value={mes} /> : null}
              <label htmlFor="busqueda" className="sr-only">
                Buscar por título o código
              </label>
              <span className="relative min-w-0 flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-apagado" />
                <input
                  id="busqueda"
                  type="search"
                  name="busqueda"
                  maxLength={100}
                  defaultValue={valores.busqueda}
                  aria-describedby="ayuda-busqueda"
                  className="h-11 w-full rounded-lg border border-borde bg-fondo pr-3 pl-9 text-sm text-tinta transition-colors focus:border-marino-claro focus:bg-superficie focus:outline-none"
                />
              </span>
              <button
                type="submit"
                className="inline-flex min-h-11 shrink-0 items-center rounded-lg bg-marino px-4 text-sm font-semibold text-white hover:bg-marino-medio"
              >
                Buscar
              </button>
            </form>
            <nav aria-label="Vistas" className="inline-flex shrink-0 self-start rounded-lg bg-fondo p-1 lg:self-auto">
              {VISTAS.map(({ clave, etiqueta, icono: Icono }) => (
                <Link
                  key={clave}
                  href={`/tareas?${new URLSearchParams({ ...Object.fromEntries(consulta), vista: clave }).toString()}`}
                  aria-current={vista === clave ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-semibold transition-colors',
                    vista === clave ? 'bg-superficie text-marino shadow-sm' : 'text-apagado hover:text-marino',
                  )}
                >
                  <Icono aria-hidden="true" className="size-4" />
                  {etiqueta}
                </Link>
              ))}
            </nav>
          </div>
          <p id="ayuda-busqueda" className="sr-only">
            Busca por título o código de la tarea dentro de la bandeja elegida.
          </p>

          <details className="group">
            <summary className="inline-flex min-h-9 items-center gap-2 rounded-md px-1 text-sm font-semibold text-marino select-none hover:text-marino-claro">
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              Más filtros
              {filtrosActivos.length > 0 ? (
                <span className="rounded-full bg-marino px-1.5 text-[0.6875rem] text-white tabular-nums">{filtrosActivos.length}</span>
              ) : null}
              <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <form method="get" className="mt-3 grid gap-3 border-t border-borde pt-3 sm:grid-cols-2 lg:grid-cols-4 motion-safe:animate-entrar">
              {[...consulta.entries()]
                .filter(([clave]) => !['prioridad', 'responsableId', 'clienteId'].includes(clave))
                .map(([clave, valor]) => (
                  <input key={clave} type="hidden" name={clave} value={valor} />
                ))}
              <input type="hidden" name="vista" value={vista} />
              <Seleccion id="prioridad" name="prioridad" etiqueta="Prioridad" defaultValue={valores.prioridad}>
                <option value="">Todas</option>
                {PRIORIDADES.map((prioridad) => (
                  <option key={prioridad} value={prioridad}>
                    {ETIQUETAS_PRIORIDAD[prioridad]}
                  </option>
                ))}
              </Seleccion>
              <Seleccion id="responsableId" name="responsableId" etiqueta="Responsable" defaultValue={valores.responsableId}>
                <option value="">Todos</option>
                {(opciones.ok ? opciones.datos.usuarios : []).map((usuario) => (
                  <option key={usuario.id} value={usuario.id}>
                    {usuario.nombre}
                  </option>
                ))}
              </Seleccion>
              <Seleccion id="clienteId" name="clienteId" etiqueta="Cliente" defaultValue={valores.clienteId}>
                <option value="">Todos</option>
                {(opciones.ok ? opciones.datos.clientes : []).map((cliente) => (
                  <option key={cliente.id} value={cliente.id}>
                    {cliente.nombre}
                  </option>
                ))}
              </Seleccion>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-marino px-4 text-sm font-semibold text-marino transition-colors hover:bg-marino hover:text-white"
                >
                  Aplicar filtros
                </button>
              </div>
            </form>
          </details>

          {filtrosActivos.length > 0 || valores.busqueda !== '' ? (
            <div className="flex flex-wrap items-center gap-2">
              {valores.busqueda === '' ? null : (
                <Link
                  href={enlace({ busqueda: null, pagina: null })}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-marino/8 px-3 text-xs font-semibold text-marino hover:bg-marino/15"
                >
                  «{valores.busqueda}»
                  <X aria-label="Quitar" className="size-3.5" />
                </Link>
              )}
              {filtrosActivos.map((activo) => (
                <Link
                  key={activo.campo}
                  href={enlace({ [activo.campo]: null, pagina: null })}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-marino/8 px-3 text-xs font-semibold text-marino hover:bg-marino/15"
                >
                  {activo.texto}
                  <X aria-label="Quitar" className="size-3.5" />
                </Link>
              ))}
              <Link
                href={bandejaActiva === undefined ? '/tareas' : enlace(bandejaActiva.parametros, new URLSearchParams())}
                className="text-xs font-semibold text-apagado hover:text-marino hover:underline"
              >
                Quitar todo
              </Link>
            </div>
          ) : null}

          {vista === 'calendario' ? (
            <div className="flex items-center justify-center gap-3 border-t border-borde pt-3 text-sm">
              <Link href={enlace({ mes: desplazarMes(mes, -1) })} className="font-semibold text-marino-claro hover:underline">
                ← Anterior
              </Link>
              <span className="min-w-36 text-center font-semibold text-marino capitalize">{NOMBRES_MES.format(new Date(`${mes}-01T00:00:00Z`))}</span>
              <Link href={enlace({ mes: desplazarMes(mes, 1) })} className="font-semibold text-marino-claro hover:underline">
                Siguiente →
              </Link>
            </div>
          ) : null}
        </div>

        {tareas === null ? (
          <Alerta tono="error">Los filtros no son válidos.</Alerta>
        ) : !tareas.ok ? (
          <Alerta tono="error">{tareas.error.mensaje}</Alerta>
        ) : vista === 'calendario' ? (
          <VistaCalendario tareas={tareas.datos.elementos} mes={mes} hoy={hoy} />
        ) : tareas.datos.elementos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-borde bg-superficie px-6 py-12 text-center motion-safe:animate-entrar">
            <p className="font-semibold text-marino">{bandejaActiva === undefined ? 'No hay tareas con estos filtros.' : `No hay tareas en «${bandejaActiva.etiqueta}».`}</p>
            <p className="mt-1 text-sm text-apagado">{bandejaActiva?.ayuda ?? 'Pruebe con otra bandeja o quite filtros.'}</p>
          </div>
        ) : vista === 'tablero' ? (
          <VistaTablero tareas={tareas.datos.elementos} />
        ) : (
          <div className="flex flex-col gap-4">
            <p className="px-1 text-sm text-apagado">
              <span className="font-semibold text-tinta">{tareas.datos.total}</span> {tareas.datos.total === 1 ? 'tarea' : 'tareas'}
              {bandejaActiva === undefined ? '' : ` en «${bandejaActiva.etiqueta}»`}
              {totalPaginas > 1 ? ` · página ${String(pagina)} de ${String(totalPaginas)}` : ''}
            </p>
            <VistaLista tareas={tareas.datos.elementos} agrupar />
            {totalPaginas > 1 ? (
              <nav aria-label="Paginación" className="flex items-center justify-between gap-3 text-sm">
                {pagina > 1 ? (
                  <Link href={enlace({ pagina: String(pagina - 1) })} className="font-semibold text-marino-claro hover:underline">
                    ← Anteriores
                  </Link>
                ) : (
                  <span />
                )}
                <span className="text-apagado">
                  Página {pagina} de {totalPaginas}
                </span>
                {pagina < totalPaginas ? (
                  <Link href={enlace({ pagina: String(pagina + 1) })} className="font-semibold text-marino-claro hover:underline">
                    Siguientes →
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            ) : null}
          </div>
        )}
      </div>
    </>
  );
}
