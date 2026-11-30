import { useState, useEffect, Fragment } from 'react';
import toProcess, { conPista } from './toProcess.js';
import { useConfirmar } from './Confirmar.jsx';
import Paginacion, { paginar } from './Paginacion.jsx';
import { fecha } from './formato.js';
import Icono from './Iconos.jsx';

const vacio = {
  typeId: '',
  description: '',
  expression: '',
  appliesToAll: false,
  active: true,
};

const AYUDA = 'Usa números (decimales con punto), + - * /, paréntesis y estos datos: salario, horas y monto. Por ejemplo: salario * 0.04';

const POR_PAGINA = 8;

function Conceptos() {
  const [conceptos, setConceptos] = useState([]);
  const [tipos, setTipos] = useState([]);
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [abierto, setAbierto] = useState(null);
  const [formula, setFormula] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [pagina, setPagina] = useState(1);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [confirmar, dialogo] = useConfirmar();

  const cargar = async () => setConceptos(await toProcess(28));

  useEffect(() => {
    Promise.all([toProcess(28), toProcess(26)])
      .then(([listaConceptos, listaTipos]) => {
        setConceptos(listaConceptos);
        setTipos(listaTipos);
      })
      .catch((e) => setError(e.message));
  }, []);

  const avisar = (texto) => {
    setMensaje(texto);
    setError('');
  };

  const cambiarCampo = (campo, valor) => setForm({ ...form, [campo]: valor });

  const nuevo = () => {
    setForm({ ...vacio, typeId: tipos[0]?.id || '' });
    setEditando(null);
    setMostrarForm(!mostrarForm || editando !== null);
  };

  const editar = (c) => {
    setForm({
      typeId: c.concept_type_id,
      description: c.description,
      expression: c.expression,
      appliesToAll: c.applies_to_all,
      active: c.active,
    });
    setEditando(c.id);
    setMostrarForm(true);
  };

  const guardar = async (ev) => {
    ev.preventDefault();
    const nombre = form.description.trim();
    if (!form.typeId || nombre === '') {
      setError('El tipo y el nombre son obligatorios');
      return;
    }
    try {
      const r = editando
        ? await toProcess(30, [editando, Number(form.typeId), nombre, form.appliesToAll, form.active])
        : await toProcess(29, [Number(form.typeId), nombre, form.expression, form.appliesToAll]);
      if (!r || r.error) {
        setError(r?.error || 'No se pudo guardar el concepto');
        return;
      }
      avisar(`Concepto ${nombre} ${editando ? 'actualizado' : 'creado'}`);
      setEditando(null);
      setMostrarForm(false);
      await cargar();
    } catch (e) {
      setError(conPista(e, 'Revisa que el nombre no esté repetido'));
    }
  };

  const abrirFormulas = (c) => {
    setAbierto(abierto === c.id ? null : c.id);
    setFormula(c.expression);
  };

  const guardarFormula = async (ev, c) => {
    ev.preventDefault();
    try {
      const r = await toProcess(54, [c.id, formula]);
      if (!r) {
        setError('Esa ya es la fórmula actual');
        return;
      }
      if (r.error) {
        setError(r.error);
        return;
      }
      avisar(`Fórmula de ${c.description} guardada`);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const eliminar = async (c) => {
    const ok = await confirmar({
      titulo: 'Eliminar concepto',
      texto: `¿Eliminar el concepto ${c.description}? También se borran sus fórmulas y se les quita a los empleados que lo tengan. Si ya salió en una nómina o prenómina no se puede eliminar.`,
      boton: 'Eliminar',
      peligro: true,
    });
    if (!ok) return;
    try {
      const borrado = await toProcess(31, [c.id]);
      if (!borrado) {
        setError(`${c.description} ya salió en una nómina o prenómina, no se puede eliminar. Puedes desactivarlo con Editar.`);
        return;
      }
      avisar(`Concepto ${c.description} eliminado`);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const filtrados = conceptos.filter((c) => filtroTipo === '' || c.concept_type_id === Number(filtroTipo));
  const { visibles, total, actual } = paginar(filtrados, pagina, POR_PAGINA);

  return (
    <div className="permisos">
      {dialogo}
      <div className="permisos-encabezado">
        <div>
          <h2>Conceptos</h2>
          <p>Lo que se le acredita (+) o debita (−) al empleado en cada nómina, con su fórmula</p>
        </div>
        <button type="button" className="boton-principal" onClick={nuevo}>
          {mostrarForm && !editando ? 'Cancelar' : 'Nuevo concepto'}
        </button>
      </div>

      {error && <p className="mensaje-error">{error}</p>}
      {mensaje && !error && <p className="mensaje">{mensaje}</p>}

      {mostrarForm && (
        <form className="form-usuario" onSubmit={guardar}>
          <label>
            Tipo
            <select value={form.typeId} onChange={(e) => cambiarCampo('typeId', e.target.value)}>
              <option value="">Elegir</option>
              {tipos.map((t) => (
                <option key={t.id} value={t.id}>{t.sign === '+' ? '+' : '−'} {t.description}</option>
              ))}
            </select>
          </label>
          <label>
            Nombre
            <input value={form.description} onChange={(e) => cambiarCampo('description', e.target.value)} />
          </label>
          {!editando && (
            <label>
              Fórmula
              <input
                value={form.expression}
                maxLength={200}
                onChange={(e) => cambiarCampo('expression', e.target.value)}
                placeholder="salario * 0.04"
              />
            </label>
          )}
          <fieldset className="form-perfiles">
            <legend>Aplicación</legend>
            <div className="opciones">
              <label className={form.appliesToAll ? 'opcion activa' : 'opcion'}>
                <input type="checkbox" checked={form.appliesToAll} onChange={(e) => cambiarCampo('appliesToAll', e.target.checked)} />
                A todos los empleados
              </label>
              {editando && (
                <label className={form.active ? 'opcion activa' : 'opcion'}>
                  <input type="checkbox" checked={form.active} onChange={(e) => cambiarCampo('active', e.target.checked)} />
                  Activo
                </label>
              )}
            </div>
          </fieldset>
          <p className="nota-form">
            {editando ? 'La fórmula se cambia desde la lista.' : `${AYUDA}. El monto se pone al asignar el concepto a un empleado.`}
          </p>
          <div className="form-acciones">
            {editando && (
              <button type="button" className="boton-texto" onClick={() => { setEditando(null); setMostrarForm(false); }}>
                Cancelar
              </button>
            )}
            <button type="submit" className="boton-principal">{editando ? 'Guardar cambios' : 'Crear concepto'}</button>
          </div>
        </form>
      )}

      <section className="permisos-seccion">
        <div className="permisos-filtros">
          <label>
            Tipo de concepto
            <select value={filtroTipo} onChange={(e) => { setFiltroTipo(e.target.value); setPagina(1); }}>
              <option value="">Todos</option>
              {tipos.map((t) => (
                <option key={t.id} value={t.id}>{t.description}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="permisos-titulo">
          <h3>Lista de conceptos</h3>
          <span className="contador">{filtrados.length}</span>
        </div>
        <div className="tabla-scroll">
          <table className="tabla-permisos">
            <thead>
              <tr>
                <th>Signo</th>
                <th>Concepto</th>
                <th>Tipo</th>
                <th>Fórmula</th>
                <th>Se aplica a</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => (
                <Fragment key={c.id}>
                  <tr className={c.active ? '' : 'inactivo'}>
                    <td><span className={c.sign === '+' ? 'signo mas' : 'signo menos'}>{c.sign === '+' ? '+' : '−'}</span></td>
                    <td>{c.description}{!c.active && <span className="contador etiqueta">inactivo</span>}</td>
                    <td>{c.type}</td>
                    <td>
                      <button
                        type="button"
                        className="boton-texto"
                        aria-expanded={abierto === c.id}
                        onClick={() => abrirFormulas(c)}
                      >
                        {c.expression}
                        <span className={abierto === c.id ? 'girar abierto' : 'girar'}><Icono nombre="abajo" tam={16} /></span>
                      </button>
                    </td>
                    <td>{c.applies_to_all ? 'Todos' : 'Asignados'}</td>
                    <td>
                      <div className="agregar-perfil">
                        <button type="button" onClick={() => editar(c)}>Editar</button>
                        <button type="button" onClick={() => eliminar(c)}>Eliminar</button>
                      </div>
                    </td>
                  </tr>
                  {abierto === c.id && (
                    <tr className="fila-detalle">
                      <td colSpan="6">
                        <table className="tabla-permisos">
                          <thead>
                            <tr>
                              <th>Fórmula</th>
                              <th>Desde</th>
                              <th>Estado</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.formulas.map((f) => (
                              <tr key={f.id} className={f.active ? '' : 'inactivo'}>
                                <td>{f.expression}</td>
                                <td>{fecha(f.valid_from)}</td>
                                <td>{f.active ? 'Activa' : 'Inactiva'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <form className="agregar-perfil" onSubmit={(ev) => guardarFormula(ev, c)}>
                          <input
                            value={formula}
                            maxLength={200}
                            onChange={(e) => setFormula(e.target.value)}
                            aria-label={`Fórmula de ${c.description}`}
                          />
                          <button type="submit" disabled={formula.trim() === ''}>Guardar fórmula</button>
                        </form>
                        <p className="nota-form">{AYUDA}. La fórmula anterior queda inactiva en el historial.</p>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {visibles.length === 0 && (
                <tr><td colSpan="6" className="tabla-vacia">No hay conceptos con ese filtro</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Paginacion pagina={actual} total={total} cambiar={setPagina} />
      </section>
    </div>
  );
}

export default Conceptos;
