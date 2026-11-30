import { useState, useEffect } from 'react';
import toProcess from './toProcess.js';
import Paginacion, { paginar, bs } from './Paginacion.jsx';
import { useConfirmar } from './Confirmar.jsx';
import { nombrePeriodo } from './SelectorPeriodo.jsx';

const vacio = { personId: '', conceptId: '', periodId: '', amount: '' };

const POR_PAGINA = 8;

const cargarTodo = () => Promise.all([toProcess(55), toProcess(22), toProcess(28), toProcess(34)]);

// Conceptos que se le asignan a cada empleado, para siempre o solo en la nomina de un periodo
function Asignaciones() {
  const [asignaciones, setAsignaciones] = useState([]);
  const [empleados, setEmpleados] = useState([]);
  const [conceptos, setConceptos] = useState([]);
  const [periodos, setPeriodos] = useState([]);
  const [form, setForm] = useState(vacio);
  const [buscar, setBuscar] = useState('');
  const [pagina, setPagina] = useState(1);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [confirmar, dialogo] = useConfirmar();

  const cargar = async () => setAsignaciones(await toProcess(55));

  useEffect(() => {
    cargarTodo()
      .then(([listaAsignaciones, listaEmpleados, listaConceptos, listaPeriodos]) => {
        setAsignaciones(listaAsignaciones);
        setEmpleados(listaEmpleados.filter((e) => e.active));
        setConceptos(listaConceptos.filter((c) => c.active && !c.applies_to_all));
        setPeriodos(listaPeriodos.filter((p) => p.status === 'abierto'));
      })
      .catch((e) => setError(e.message));
  }, []);

  const avisar = (texto) => {
    setMensaje(texto);
    setError('');
  };

  const empleado = empleados.find((e) => e.id === Number(form.personId));
  const concepto = conceptos.find((c) => c.id === Number(form.conceptId));
  const pideMonto = /\bmonto\b/.test(concepto?.expression ?? '');
  // solo los periodos abiertos de la frecuencia del empleado
  const susPeriodos = periodos.filter((p) => p.frequency === empleado?.frequency);

  const asignar = async (ev) => {
    ev.preventDefault();
    if (pideMonto && !(Number(form.amount) > 0)) {
      setError('El monto tiene que ser mayor que cero');
      return;
    }
    try {
      const r = await toProcess(32, [
        Number(form.personId),
        Number(form.conceptId),
        form.periodId === '' ? null : Number(form.periodId),
        pideMonto ? Number(form.amount) : null,
      ]);
      if (!r) {
        setError('No se pudo asignar. Revisa que el empleado y el concepto estén activos y que el período esté abierto');
        return;
      }
      if (r.error) {
        setError(r.error);
        return;
      }
      avisar(`${concepto.description} asignado a ${empleado.first_name} ${empleado.last_name}`);
      setForm({ ...vacio, personId: form.personId });
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const cuando = (a) => (a.period_id === null ? 'Siempre' : nombrePeriodo(a));

  const quitar = async (a) => {
    const ok = await confirmar({
      titulo: 'Quitar concepto',
      texto: `¿Quitarle ${a.concept} (${cuando(a).toLowerCase()}) a ${a.first_name} ${a.last_name}?`,
      boton: 'Quitar',
      peligro: true,
    });
    if (!ok) return;
    try {
      const r = await toProcess(33, [a.id]);
      if (!r) {
        setError('No se puede quitar porque el período ya está cerrado');
        return;
      }
      avisar(`${a.concept} quitado a ${a.first_name} ${a.last_name}`);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const texto = buscar.trim().toLowerCase();
  const filtradas = asignaciones.filter((a) =>
    `${a.document} ${a.first_name} ${a.last_name} ${a.concept}`.toLowerCase().includes(texto)
  );
  const { visibles, total, actual } = paginar(filtradas, pagina, POR_PAGINA);

  return (
    <div className="permisos">
      {dialogo}
      <div className="permisos-encabezado">
        <div>
          <h2>Asignaciones</h2>
          <p>Conceptos de cada empleado. Los que son para todos no hace falta asignarlos</p>
        </div>
      </div>

      {error && <p className="mensaje-error">{error}</p>}
      {mensaje && !error && <p className="mensaje">{mensaje}</p>}

      <form className="form-usuario" onSubmit={asignar}>
        <label>
          Empleado
          <select
            value={form.personId}
            onChange={(e) => setForm({ ...form, personId: e.target.value, periodId: '' })}
          >
            <option value="">Elegir</option>
            {empleados.map((e) => (
              <option key={e.id} value={e.id}>{e.last_name}, {e.first_name}</option>
            ))}
          </select>
        </label>
        <label>
          Concepto
          <select
            value={form.conceptId}
            onChange={(e) => setForm({ ...form, conceptId: e.target.value, amount: '' })}
          >
            <option value="">Elegir</option>
            {conceptos.map((c) => (
              <option key={c.id} value={c.id}>{c.sign === '+' ? '+' : '−'} {c.description}</option>
            ))}
          </select>
        </label>
        <label>
          Se aplica
          <select value={form.periodId} onChange={(e) => setForm({ ...form, periodId: e.target.value })}>
            <option value="">Siempre</option>
            {susPeriodos.map((p) => (
              <option key={p.id} value={p.id}>Solo: {nombrePeriodo(p)}</option>
            ))}
          </select>
        </label>
        {pideMonto && (
          <label>
            Monto (Bs)
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </label>
        )}
        <div className="form-acciones">
          <button type="submit" className="boton-principal" disabled={!empleado || !concepto}>Asignar concepto</button>
        </div>
        <p className="nota-form">
          {concepto && `Fórmula: ${concepto.expression}. `}
          Si se asigna a un período, en esa nómina reemplaza al mismo concepto asignado para siempre.
        </p>
      </form>

      <section className="permisos-seccion">
        <div className="permisos-filtros">
          <label>
            Buscar
            <input
              value={buscar}
              onChange={(e) => { setBuscar(e.target.value); setPagina(1); }}
              placeholder="Cédula, nombre o concepto"
            />
          </label>
        </div>
        <div className="permisos-titulo">
          <h3>Conceptos asignados</h3>
          <span className="contador">{filtradas.length}</span>
        </div>
        <div className="tabla-scroll">
          <table className="tabla-permisos">
            <thead>
              <tr>
                <th>Signo</th>
                <th>Empleado</th>
                <th>Concepto</th>
                <th>Se aplica</th>
                <th className="numero">Monto (Bs)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((a) => (
                <tr key={a.id}>
                  <td><span className={a.sign === '+' ? 'signo mas' : 'signo menos'}>{a.sign === '+' ? '+' : '−'}</span></td>
                  <td>{a.first_name} {a.last_name}</td>
                  <td>{a.concept}</td>
                  <td>
                    {cuando(a)}
                    {a.status === 'cerrado' && <span className="contador etiqueta">cerrado</span>}
                  </td>
                  <td className="numero">{a.amount === null ? 'Según fórmula' : bs(a.amount)}</td>
                  <td>
                    <div className="agregar-perfil">
                      <button type="button" onClick={() => quitar(a)} disabled={a.status === 'cerrado'}>Quitar</button>
                    </div>
                  </td>
                </tr>
              ))}
              {visibles.length === 0 && (
                <tr><td colSpan="6" className="tabla-vacia">No hay conceptos asignados con ese filtro</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Paginacion pagina={actual} total={total} cambiar={setPagina} />
      </section>
    </div>
  );
}

export default Asignaciones;
