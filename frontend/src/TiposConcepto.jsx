import { useState, useEffect } from 'react';
import toProcess, { conPista } from './toProcess.js';
import { useConfirmar } from './Confirmar.jsx';

const vacio = { description: '', sign: '+' };

// Mantenimiento de los tipos de concepto. El signo del tipo dice si acredita o debita
function TiposConcepto() {
  const [tipos, setTipos] = useState([]);
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [confirmar, dialogo] = useConfirmar();

  const cargar = async () => setTipos(await toProcess(26));

  useEffect(() => {
    toProcess(26)
      .then(setTipos)
      .catch((e) => setError(e.message));
  }, []);

  const avisar = (texto) => {
    setMensaje(texto);
    setError('');
  };

  const cancelar = () => {
    setForm(vacio);
    setEditando(null);
  };

  const guardar = async (ev) => {
    ev.preventDefault();
    const descripcion = form.description.trim();
    if (descripcion === '') {
      setError('Escribe el nombre del tipo');
      return;
    }
    try {
      if (editando) {
        const tipo = await toProcess(52, [editando, descripcion, form.sign]);
        if (!tipo) {
          setError('No se pudo cambiar el tipo');
          return;
        }
        avisar(`Tipo ${tipo.description} actualizado`);
      } else {
        const tipo = await toProcess(27, [descripcion, form.sign]);
        avisar(`Tipo ${tipo.description} creado`);
      }
      cancelar();
      await cargar();
    } catch (e) {
      setError(conPista(e, 'Revisa que el nombre no esté repetido'));
    }
  };

  const borrar = async (t) => {
    const ok = await confirmar({
      titulo: 'Borrar tipo de concepto',
      texto: `¿Borrar el tipo ${t.description}?`,
      boton: 'Borrar',
      peligro: true,
    });
    if (!ok) return;
    try {
      const tipo = await toProcess(53, [t.id]);
      if (!tipo) {
        setError('No se puede borrar el tipo porque tiene conceptos');
        return;
      }
      avisar(`Tipo ${tipo.description} borrado`);
      if (editando === t.id) cancelar();
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="permisos">
      {dialogo}
      <div className="permisos-encabezado">
        <div>
          <h2>Tipos de concepto</h2>
          <p>El signo del tipo dice si sus conceptos acreditan (+) o debitan (−)</p>
        </div>
      </div>

      {error && <p className="mensaje-error">{error}</p>}
      {mensaje && !error && <p className="mensaje">{mensaje}</p>}

      <form className="form-usuario" onSubmit={guardar}>
        <label>
          Nombre
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label>
          Signo
          <select value={form.sign} onChange={(e) => setForm({ ...form, sign: e.target.value })}>
            <option value="+">+ Acredita</option>
            <option value="-">− Debita</option>
          </select>
        </label>
        <div className="form-acciones">
          {editando && <button type="button" className="boton-texto" onClick={cancelar}>Cancelar</button>}
          <button type="submit" className="boton-principal">{editando ? 'Guardar cambios' : 'Crear tipo'}</button>
        </div>
        {editando && <p className="nota-form">Los recibos que ya se generaron no cambian.</p>}
      </form>

      <section className="permisos-seccion">
        <div className="permisos-titulo">
          <h3>Lista de tipos</h3>
          <span className="contador">{tipos.length}</span>
        </div>
        <div className="tabla-scroll">
          <table className="tabla-permisos">
            <thead>
              <tr>
                <th>Signo</th>
                <th>Tipo</th>
                <th>Conceptos</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {tipos.map((t) => (
                <tr key={t.id}>
                  <td><span className={t.sign === '+' ? 'signo mas' : 'signo menos'}>{t.sign === '+' ? '+' : '−'}</span></td>
                  <td>{t.description}</td>
                  <td>{t.concepts}</td>
                  <td>
                    <div className="agregar-perfil">
                      <button
                        type="button"
                        onClick={() => { setEditando(t.id); setForm({ description: t.description, sign: t.sign }); }}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => borrar(t)}
                        disabled={t.concepts > 0}
                        title={t.concepts > 0 ? 'Tiene conceptos' : ''}
                      >
                        Borrar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {tipos.length === 0 && (
                <tr><td colSpan="4" className="tabla-vacia">Todavía no hay tipos de concepto</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default TiposConcepto;
