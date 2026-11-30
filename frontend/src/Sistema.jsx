import { useState, useEffect } from 'react';
import toProcess, { conPista } from './toProcess.js';
import { useConfirmar } from './Confirmar.jsx';

// Subsistemas, clases y metodos se usan para armar el key de los permisos y para
// cargar la clase por su nombre, asi que solo llevan letras y numeros
const nombreValido = (t) => /^[A-Za-z][A-Za-z0-9]*$/.test(t);

// Mantenimiento del sistema: subsistemas, opciones del menu, clases y metodos
function Sistema() {
  const [subsistemas, setSubsistemas] = useState([]);
  const [subsistemaId, setSubsistemaId] = useState(0);
  const [opciones, setOpciones] = useState([]);
  const [clases, setClases] = useState([]);
  const [claseId, setClaseId] = useState(0);
  const [metodos, setMetodos] = useState([]);
  const [nuevoSubsistema, setNuevoSubsistema] = useState('');
  const [nuevaOpcion, setNuevaOpcion] = useState('');
  const [nuevaClase, setNuevaClase] = useState('');
  const [nuevoMetodo, setNuevoMetodo] = useState({ description: '', tx: '' });
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [confirmar, dialogo] = useConfirmar();

  const avisar = (texto) => {
    setMensaje(texto);
    setError('');
  };

  const cargarMetodos = async (id) => {
    setMetodos(id ? await toProcess(45, [id]) : []);
  };

  const cargarClases = async (subId, elegir) => {
    const lista = await toProcess(17, [subId]);
    setClases(lista);
    const id = elegir ?? lista[0]?.id ?? 0;
    setClaseId(id);
    await cargarMetodos(id);
  };

  const cargarSubsistema = async (id) => {
    setSubsistemaId(id);
    setOpciones(await toProcess(44, [id]));
    await cargarClases(id);
  };

  const cargarSubsistemas = async (elegir) => {
    const lista = await toProcess(16);
    setSubsistemas(lista);
    const id = elegir ?? lista[0]?.id;
    if (id) await cargarSubsistema(id);
  };

  useEffect(() => {
    cargarSubsistemas().catch((e) => setError(e.message));
  }, []);

  const ejecutar = async (accion) => {
    try {
      await accion();
    } catch (e) {
      setError(e.message);
    }
  };

  const crearSubsistema = (ev) => {
    ev.preventDefault();
    const nombre = nuevoSubsistema.trim();
    if (!nombreValido(nombre)) {
      setError('El nombre del subsistema solo puede llevar letras y números, sin espacios');
      return;
    }
    ejecutar(async () => {
      const s = await toProcess(7, [nombre]);
      if (!s) {
        setError('No se pudo crear el subsistema');
        return;
      }
      setNuevoSubsistema('');
      avisar(`Subsistema ${s.description} creado`);
      await cargarSubsistemas(s.id);
    });
  };

  const crearOpcion = (ev) => {
    ev.preventDefault();
    const nombre = nuevaOpcion.trim();
    if (nombre === '' || nombre.includes('_')) {
      setError('Escribe el nombre de la opción, sin guion bajo');
      return;
    }
    ejecutar(async () => {
      const o = await toProcess(8, [subsistemaId, nombre]);
      if (!o) {
        setError('No se pudo crear la opción');
        return;
      }
      setNuevaOpcion('');
      avisar(`Opción ${o.description} creada. Dale permiso a los perfiles en Permisos`);
      setOpciones(await toProcess(44, [subsistemaId]));
    });
  };

  const borrarOpcion = async (o) => {
    const ok = await confirmar({
      titulo: 'Borrar opción',
      texto: `¿Borrar la opción ${o.description}? Sale del menú de todos los perfiles.`,
      boton: 'Borrar',
      peligro: true,
    });
    if (!ok) return;
    ejecutar(async () => {
      const r = await toProcess(9, [o.id]);
      if (!r) {
        setError('No se pudo borrar la opción');
        return;
      }
      avisar(`Opción ${o.description} borrada`);
      setOpciones(await toProcess(44, [subsistemaId]));
    });
  };

  const crearClase = (ev) => {
    ev.preventDefault();
    const nombre = nuevaClase.trim();
    if (!nombreValido(nombre)) {
      setError('El nombre de la clase solo puede llevar letras y números, sin espacios');
      return;
    }
    ejecutar(async () => {
      const c = await toProcess(10, [subsistemaId, nombre]);
      if (!c) {
        setError('No se pudo crear la clase');
        return;
      }
      setNuevaClase('');
      avisar(`Clase ${c.description} creada`);
      await cargarClases(subsistemaId, c.id);
    });
  };

  const borrarClase = async () => {
    const clase = clases.find((c) => c.id === claseId);
    const ok = await confirmar({
      titulo: 'Borrar clase',
      texto: `¿Borrar la clase ${clase.description}?`,
      boton: 'Borrar',
      peligro: true,
    });
    if (!ok) return;
    ejecutar(async () => {
      const r = await toProcess(11, [claseId]);
      if (!r) {
        setError('No se pudo borrar la clase. Primero hay que borrar sus métodos');
        return;
      }
      avisar(`Clase ${clase.description} borrada`);
      await cargarClases(subsistemaId);
    });
  };

  const crearMetodo = (ev) => {
    ev.preventDefault();
    const nombre = nuevoMetodo.description.trim();
    const tx = Number(nuevoMetodo.tx);
    if (!nombreValido(nombre)) {
      setError('El nombre del método solo puede llevar letras y números, sin espacios');
      return;
    }
    if (!Number.isInteger(tx) || tx <= 0) {
      setError('El número de transacción tiene que ser un entero mayor que cero');
      return;
    }
    ejecutar(async () => {
      try {
        const m = await toProcess(12, [claseId, nombre, tx]);
        if (!m) {
          setError('No se pudo crear el método');
          return;
        }
        setNuevoMetodo({ description: '', tx: '' });
        avisar(`Método ${m.description} creado con la transacción ${m.tx}. Se puede ejecutar después de reiniciar el servidor`);
        await cargarMetodos(claseId);
      } catch (e) {
        setError(conPista(e, 'Revisa que el número de transacción no esté usado'));
      }
    });
  };

  const borrarMetodo = async (m) => {
    const ok = await confirmar({
      titulo: 'Borrar método',
      texto: `¿Borrar el método ${m.description} (transacción ${m.tx})? También se borran sus permisos y deja de ejecutarse.`,
      boton: 'Borrar',
      peligro: true,
    });
    if (!ok) return;
    ejecutar(async () => {
      const r = await toProcess(13, [m.id]);
      if (!r) {
        setError('No se pudo borrar el método');
        return;
      }
      avisar(`Método ${m.description} borrado`);
      await cargarMetodos(claseId);
    });
  };

  const claseActual = clases.find((c) => c.id === claseId)?.description;

  return (
    <div className="permisos">
      {dialogo}
      <div className="permisos-encabezado">
        <div>
          <h2>Sistema</h2>
          <p>Subsistemas, opciones del menú, clases y métodos. Los permisos de cada perfil se dan en Permisos</p>
        </div>
      </div>

      {error && <p className="mensaje-error">{error}</p>}
      {mensaje && !error && <p className="mensaje">{mensaje}</p>}

      <div className="permisos-filtros">
        <label className="permisos-perfil">
          Subsistema
          <select value={subsistemaId} onChange={(e) => ejecutar(() => cargarSubsistema(Number(e.target.value)))}>
            {subsistemas.map((s) => (
              <option key={s.id} value={s.id}>{s.description}</option>
            ))}
          </select>
        </label>
        <form className="agregar-perfil" onSubmit={crearSubsistema}>
          <input
            value={nuevoSubsistema}
            onChange={(e) => setNuevoSubsistema(e.target.value)}
            placeholder="Subsistema nuevo"
            aria-label="Nombre del subsistema nuevo"
          />
          <button type="submit">Crear subsistema</button>
        </form>
      </div>

      <section className="permisos-seccion">
        <div className="permisos-titulo">
          <h3>Opciones del menú</h3>
          <span className="contador">{opciones.length}</span>
        </div>
        <form className="agregar-perfil nuevo-perfil" onSubmit={crearOpcion}>
          <input
            value={nuevaOpcion}
            onChange={(e) => setNuevaOpcion(e.target.value)}
            placeholder="Nombre de la opción nueva"
            aria-label="Nombre de la opción nueva"
          />
          <button type="submit" disabled={!subsistemaId}>Crear opción</button>
        </form>
        <table className="tabla-permisos">
          <thead>
            <tr>
              <th>Opción</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {opciones.map((o) => (
              <tr key={o.id}>
                <td>{o.description}</td>
                <td>
                  <div className="agregar-perfil">
                    <button type="button" onClick={() => borrarOpcion(o)}>Borrar</button>
                  </div>
                </td>
              </tr>
            ))}
            {opciones.length === 0 && (
              <tr><td colSpan="2" className="tabla-vacia">Este subsistema no tiene opciones</td></tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="permisos-seccion">
        <div className="permisos-titulo">
          <h3>Clases y métodos</h3>
          <span className="contador">{clases.length} clases</span>
        </div>
        <div className="permisos-filtros">
          <label className="permisos-perfil">
            Clase
            <select value={claseId} onChange={(e) => { setClaseId(Number(e.target.value)); ejecutar(() => cargarMetodos(Number(e.target.value))); }}>
              {clases.map((c) => (
                <option key={c.id} value={c.id}>{c.description}</option>
              ))}
            </select>
          </label>
          <div className="agregar-perfil">
            <button type="button" onClick={borrarClase} disabled={!claseId || metodos.length > 0} title={metodos.length > 0 ? 'Primero hay que borrar sus métodos' : ''}>
              Borrar clase
            </button>
          </div>
          <form className="agregar-perfil" onSubmit={crearClase}>
            <input
              value={nuevaClase}
              onChange={(e) => setNuevaClase(e.target.value)}
              placeholder="Clase nueva"
              aria-label="Nombre de la clase nueva"
            />
            <button type="submit" disabled={!subsistemaId}>Crear clase</button>
          </form>
        </div>

        <form className="agregar-perfil nuevo-perfil" onSubmit={crearMetodo}>
          <input
            value={nuevoMetodo.description}
            onChange={(e) => setNuevoMetodo({ ...nuevoMetodo, description: e.target.value })}
            placeholder={claseActual ? `Método nuevo de ${claseActual}` : 'Método nuevo'}
            aria-label="Nombre del método nuevo"
          />
          <input
            type="number"
            min="1"
            value={nuevoMetodo.tx}
            onChange={(e) => setNuevoMetodo({ ...nuevoMetodo, tx: e.target.value })}
            placeholder="Transacción"
            aria-label="Número de transacción"
          />
          <button type="submit" disabled={!claseId}>Crear método</button>
        </form>

        <table className="tabla-permisos">
          <thead>
            <tr>
              <th>Transacción</th>
              <th>Método</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {metodos.map((m) => (
              <tr key={m.id}>
                <td>{m.tx}</td>
                <td>{m.description}</td>
                <td>
                  <div className="agregar-perfil">
                    <button type="button" onClick={() => borrarMetodo(m)}>Borrar</button>
                  </div>
                </td>
              </tr>
            ))}
            {metodos.length === 0 && (
              <tr><td colSpan="3" className="tabla-vacia">{claseId ? 'Esta clase no tiene métodos' : 'Este subsistema no tiene clases'}</td></tr>
            )}
          </tbody>
        </table>
        <p className="tenue">
          Un método nuevo necesita su archivo de clase en el servidor y se puede ejecutar después de reiniciarlo.
          Uno borrado deja de ejecutarse al momento.
        </p>
      </section>
    </div>
  );
}

export default Sistema;
