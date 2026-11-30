import { useState, useEffect, useRef } from 'react';
import toProcess from './toProcess.js';
import { nombre } from './nombres.js';
import { useConfirmar } from './Confirmar.jsx';


const POR_PAGINA = 5;

// Metodos sin los que ya no se podria volver a dar permisos
const necesarios = ['Permission.grantMethod', 'Permission.list', 'Profile.list', 'Subsystem.list', 'Class.list'];
const esNecesario = (m) => m.subsystem === 'security' && necesarios.includes(`${m.class}.${m.method}`);

function Permisos({ perfilSesion, alCambiar }) {
  const [confirmar, dialogo] = useConfirmar();
  const [perfiles, setPerfiles] = useState([]);
  const [subsistemas, setSubsistemas] = useState([]);
  const [clases, setClases] = useState([]);
  const [perfilId, setPerfilId] = useState('');
  const [subsistemaId, setSubsistemaId] = useState('');
  const [claseId, setClaseId] = useState('');
  const [metodos, setMetodos] = useState([]);
  const [opciones, setOpciones] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const filtro = useRef({}); // lo que esta elegido ahora: perfil, subsistema y clase
  const turno = useRef(0); // numero de la ultima carga

  // Las respuestas pueden llegar en otro orden: solo se usa la de la ultima carga.
  // Con la clase en null primero se buscan las clases del subsistema
  const cargar = async () => {
    const mio = ++turno.current;
    const actual = filtro.current;
    try {
      if (actual.clase === null) {
        const lista = await toProcess(17, [actual.subsistema]);
        if (mio !== turno.current) return;
        actual.clase = lista.length > 0 ? lista[0].id : '';
        setClases(lista);
        setClaseId(actual.clase);
      }
      const data = await toProcess(15, [actual.perfil, actual.subsistema, actual.clase]);
      if (mio !== turno.current) return;
      setMetodos(data.methods);
      setOpciones(data.options);
      setError('');
    } catch (e) {
      if (mio !== turno.current) return;
      setError(e.message);
    }
    setCargando(false);
  };

  // Se vacia la pantalla mientras carga, para no cambiar por error los permisos del filtro anterior
  const cambiarFiltro = (cambio) => {
    filtro.current = { ...filtro.current, ...cambio };
    setMetodos([]);
    setOpciones([]);
    setPagina(1);
    setError('');
    setCargando(true);
    cargar();
  };

  useEffect(() => {
    Promise.all([toProcess(14), toProcess(16)])
      .then(([listaPerfiles, listaSubsistemas]) => {
        setPerfiles(listaPerfiles);
        setSubsistemas(listaSubsistemas);
        if (listaPerfiles.length > 0 && listaSubsistemas.length > 0) {
          setPerfilId(listaPerfiles[0].id);
          setSubsistemaId(listaSubsistemas[0].id);
          cambiarFiltro({ perfil: listaPerfiles[0].id, subsistema: listaSubsistemas[0].id, clase: null });
        } else {
          setCargando(false);
        }
      })
      .catch((e) => {
        setError(e.message);
        setCargando(false);
      });
  }, []);

  const elegirSubsistema = (id) => {
    setSubsistemaId(id);
    setClases([]);
    setClaseId('');
    cambiarFiltro({ subsistema: id, clase: null });
  };

  const elegirClase = (id) => {
    setClaseId(id);
    cambiarFiltro({ clase: id });
  };

  const elegirPerfil = (id) => {
    setPerfilId(id);
    cambiarFiltro({ perfil: id });
  };

  // Quitarle a tu propio perfil lo que usa esta pantalla te puede dejar sin poder volver a darlo
  const esMiPerfil = perfilId === perfilSesion;

  const confirmarQuitar = (texto) =>
    confirmar({ titulo: 'Quitar permiso a tu perfil', texto, boton: 'Quitar igual', peligro: true });

  const cambiarMetodo = async (m) => {
    if (m.value && esMiPerfil && esNecesario(m)) {
      const ok = await confirmarQuitar(
        `Estás quitándole "${nombre(m.class + '.' + m.method)}" al perfil con el que entraste. Sin este permiso ya no vas a poder volver a dar permisos desde aquí.`
      );
      if (!ok) return;
    }
    try {
      await toProcess(5, [perfilId, m.id, !m.value]);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const cambiarTodos = async (value) => {
    if (!value && esMiPerfil && metodos.some((m) => m.value && esNecesario(m))) {
      const ok = await confirmarQuitar(
        'Estás quitándole al perfil con el que entraste métodos que usa esta pantalla. Sin ellos ya no vas a poder volver a dar permisos desde aquí.'
      );
      if (!ok) return;
    }
    try {
      await toProcess(18, [perfilId, claseId, value]);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const cambiarOpcion = async (o) => {
    if (o.value && esMiPerfil) {
      const ok = await confirmarQuitar(
        `Estás quitándole la opción "${o.option}" al perfil con el que entraste. Va a desaparecer de tu menú y, si es Permisos, ya no vas a poder volver a ponerla.`
      );
      if (!ok) return;
    }
    try {
      await toProcess(6, [perfilId, o.id, !o.value]);
      await cargar();
      if (perfilId === perfilSesion) alCambiar();
    } catch (e) {
      setError(e.message);
    }
  };

  const totalPaginas = Math.max(1, Math.ceil(metodos.length / POR_PAGINA));
  if (pagina > totalPaginas) setPagina(totalPaginas);
  const visibles = metodos.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const activos = (lista) => lista.filter((x) => x.value).length;
  const claseActual = clases.find((c) => c.id === claseId)?.description;

  return (
    <div className="permisos">
      <div className="permisos-encabezado">
        <div>
          <h2>Asignación de permisos</h2>
          <p>
            Estás editando los permisos del perfil <strong>{perfiles.find((p) => p.id === perfilId)?.name}</strong>
          </p>
        </div>
      </div>

      <div className="permisos-filtros">
        <label className="permisos-perfil">
          Subsistema
          <select value={subsistemaId} onChange={(e) => elegirSubsistema(Number(e.target.value))}>
            {subsistemas.map((s) => (
              <option key={s.id} value={s.id}>{nombre(s.description)}</option>
            ))}
          </select>
        </label>
        <label className="permisos-perfil">
          Clase
          <select value={claseId} onChange={(e) => elegirClase(Number(e.target.value))}>
            {clases.map((c) => (
              <option key={c.id} value={c.id}>{nombre(c.description)}</option>
            ))}
          </select>
        </label>
        <label className="permisos-perfil">
          Perfil
          <select value={perfilId} onChange={(e) => elegirPerfil(Number(e.target.value))}>
            {perfiles.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="mensaje-error">{error}</p>}

      <section className="permisos-seccion">
        <div className="permisos-titulo">
          <h3>Métodos de {nombre(claseActual)}</h3>
          <span className="contador">{activos(metodos)} de {metodos.length}</span>
          <div className="permisos-maestro">
            <button type="button" onClick={() => cambiarTodos(true)} disabled={metodos.length === 0}>Marcar todos</button>
            <button type="button" onClick={() => cambiarTodos(false)} disabled={metodos.length === 0}>Quitar todos</button>
          </div>
        </div>

        <table className="tabla-permisos">
          <thead>
            <tr>
              <th>Permiso</th>
              <th>Método</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((m) => (
              <tr key={m.id}>
                <td>
                  <input
                    type="checkbox"
                    role="switch"
                    className="switch"
                    aria-label={nombre(m.class + '.' + m.method)}
                    checked={m.value}
                    onChange={() => cambiarMetodo(m)}
                  />
                </td>
                <td>{nombre(m.class + '.' + m.method)}</td>
              </tr>
            ))}
            {metodos.length === 0 && !error && (
              <tr>
                <td colSpan="2" className="tabla-vacia">{cargando ? 'Cargando...' : 'Esta clase no tiene métodos'}</td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="paginacion">
          <button type="button" onClick={() => setPagina(1)} disabled={pagina === 1} aria-label="Primera página">|&lt;</button>
          <button type="button" onClick={() => setPagina(pagina - 1)} disabled={pagina === 1} aria-label="Página anterior">&lt;</button>
          <span>{pagina}/{totalPaginas}</span>
          <button type="button" onClick={() => setPagina(pagina + 1)} disabled={pagina === totalPaginas} aria-label="Página siguiente">&gt;</button>
          <button type="button" onClick={() => setPagina(totalPaginas)} disabled={pagina === totalPaginas} aria-label="Última página">&gt;|</button>
        </div>
      </section>

      <section className="permisos-seccion">
        <div className="permisos-titulo">
          <h3>Opciones del menú de {nombre(subsistemas.find((s) => s.id === subsistemaId)?.description)}</h3>
          <span className="contador">{activos(opciones)} de {opciones.length}</span>
        </div>
        <div className="opciones">
          {opciones.map((o) => (
            <label key={o.id} className={o.value ? 'opcion activa' : 'opcion'}>
              <input type="checkbox" checked={o.value} onChange={() => cambiarOpcion(o)} />
              {o.option}
            </label>
          ))}
        </div>
      </section>
      {dialogo}
    </div>
  );
}

export default Permisos;
