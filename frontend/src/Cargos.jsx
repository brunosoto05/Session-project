import { useState, useEffect, Fragment } from 'react';
import toProcess, { conPista } from './toProcess.js';
import Paginacion, { paginar, bs } from './Paginacion.jsx';
import { fecha } from './formato.js';
import { useConfirmar } from './Confirmar.jsx';
import Icono from './Iconos.jsx';

const POR_PAGINA = 8;

const salarioVacio = { payType: 'fijo', frequency: 'quincenal', amount: '' };
const asignarVacio = { personId: '', positionId: '', payType: 'fijo', frequency: 'quincenal' };

const pago = (s) => (s.pay_type === 'hora' ? 'Por hora' : `Fijo ${s.frequency}`);
const montoTexto = (s) => `${bs(s.amount)} Bs${s.pay_type === 'hora' ? ' /h' : ''}`;

function Cargos() {
  const [cargos, setCargos] = useState([]);
  const [empleados, setEmpleados] = useState([]);
  const [nuevo, setNuevo] = useState('');
  const [editando, setEditando] = useState(null);
  const [nombre, setNombre] = useState('');
  const [abierto, setAbierto] = useState(null);
  const [salario, setSalario] = useState(salarioVacio);
  const [asignar, setAsignar] = useState(asignarVacio);
  const [buscar, setBuscar] = useState('');
  const [pagina, setPagina] = useState(1);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [confirmar, dialogo] = useConfirmar();

  const cargar = async () => {
    const [listaCargos, listaEmpleados] = await Promise.all([toProcess(46), toProcess(22)]);
    setCargos(listaCargos);
    setEmpleados(listaEmpleados);
  };

  useEffect(() => {
    Promise.all([toProcess(46), toProcess(22)])
      .then(([listaCargos, listaEmpleados]) => {
        setCargos(listaCargos);
        setEmpleados(listaEmpleados);
      })
      .catch((e) => setError(e.message));
  }, []);

  const avisar = (texto) => {
    setMensaje(texto);
    setError('');
  };

  const crearCargo = async (ev) => {
    ev.preventDefault();
    if (nuevo.trim() === '') {
      setError('Escribe el nombre del cargo');
      return;
    }
    try {
      const cargo = await toProcess(47, [nuevo.trim()]);
      avisar(`Cargo ${cargo.description} creado. Ahora ponle un salario`);
      setNuevo('');
      setSalario(salarioVacio);
      setAbierto(cargo.id);
      await cargar();
    } catch (e) {
      setError(conPista(e, 'Revisa que el nombre no esté repetido'));
    }
  };

  const guardarNombre = async (c) => {
    if (nombre.trim() === '') {
      setError('El nombre no puede quedar vacío');
      return;
    }
    try {
      const cargo = await toProcess(48, [c.id, nombre.trim()]);
      if (!cargo) {
        setError('No se pudo cambiar el nombre');
        return;
      }
      avisar(`Cargo ${c.description} ahora se llama ${cargo.description}`);
      setEditando(null);
      await cargar();
    } catch (e) {
      setError(conPista(e, 'Revisa que el nombre no esté repetido'));
    }
  };

  const borrarCargo = async (c) => {
    const ok = await confirmar({
      titulo: 'Borrar cargo',
      texto: `¿Borrar el cargo ${c.description}? También se borran sus salarios.`,
      boton: 'Borrar',
      peligro: true,
    });
    if (!ok) return;
    try {
      const cargo = await toProcess(49, [c.id]);
      if (!cargo) {
        setError('No se puede borrar el cargo porque algún empleado lo tiene o lo tuvo');
        return;
      }
      avisar(`Cargo ${cargo.description} borrado`);
      if (Number(asignar.positionId) === c.id) setAsignar({ ...asignar, positionId: '' });
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const abrirSalarios = (c) => {
    setAbierto(abierto === c.id ? null : c.id);
    setSalario(salarioVacio);
  };

  const guardarSalario = async (ev, c) => {
    ev.preventDefault();
    if (Number(salario.amount) <= 0) {
      setError('El monto tiene que ser mayor que cero');
      return;
    }
    const frecuencia = salario.payType === 'hora' ? null : salario.frequency;
    try {
      const guardado = await toProcess(50, [c.id, salario.payType, frecuencia, Number(salario.amount)]);
      if (!guardado) {
        setError('Ese ya es el salario actual');
        return;
      }
      avisar(`Salario de ${c.description} guardado`);
      setSalario({ ...salario, amount: '' });
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  // Salario activo del cargo para ese tipo de pago y frecuencia (por hora no lleva frecuencia)
  const salarioElegido = cargos
    .find((c) => c.id === Number(asignar.positionId))
    ?.salaries.find((s) =>
      s.active && s.pay_type === asignar.payType &&
      (s.pay_type === 'hora' || s.frequency === asignar.frequency)
    );

  const elegirEmpleado = (id) => {
    const e = empleados.find((x) => x.id === Number(id));
    if (!e || !e.position_id) {
      setAsignar({ ...asignarVacio, personId: id });
      return;
    }
    setAsignar({ personId: id, positionId: e.position_id, payType: e.pay_type, frequency: e.frequency });
  };

  const asignarCargo = async (ev) => {
    ev.preventDefault();
    try {
      const guardado = await toProcess(51, [
        Number(asignar.personId),
        Number(asignar.positionId),
        asignar.payType,
        asignar.frequency,
      ]);
      if (!guardado) {
        setError('El cargo no tiene un salario activo para ese tipo de pago y frecuencia');
        return;
      }
      const e = empleados.find((x) => x.id === Number(asignar.personId));
      avisar(`Cargo de ${e.first_name} ${e.last_name} guardado`);
      setAsignar(asignarVacio);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const activos = empleados.filter((e) => e.active);
  const sinCargo = activos.filter((e) => !e.position_id).length;
  const texto = buscar.trim().toLowerCase();
  const filtrados = activos.filter((e) =>
    `${e.document} ${e.first_name} ${e.last_name} ${e.position || 'sin cargo'}`.toLowerCase().includes(texto)
  );
  const { visibles, total, actual } = paginar(filtrados, pagina, POR_PAGINA);

  return (
    <div className="permisos">
      {dialogo}
      <div className="permisos-encabezado">
        <div>
          <h2>Cargos</h2>
          <p>Los cargos con sus salarios y el cargo de cada empleado</p>
        </div>
      </div>

      {error && <p className="mensaje-error">{error}</p>}
      {mensaje && !error && <p className="mensaje">{mensaje}</p>}

      <form className="agregar-perfil nuevo-perfil" onSubmit={crearCargo}>
        <input
          value={nuevo}
          onChange={(e) => setNuevo(e.target.value)}
          placeholder="Nombre del cargo nuevo"
          aria-label="Nombre del cargo nuevo"
        />
        <button type="submit">Crear cargo</button>
      </form>

      <section className="permisos-seccion">
        <div className="permisos-titulo">
          <h3>Lista de cargos</h3>
          <span className="contador">{cargos.length}</span>
        </div>
        <div className="tabla-scroll">
          <table className="tabla-permisos">
            <thead>
              <tr>
                <th>Cargo</th>
                <th>Salario actual</th>
                <th>Empleados</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cargos.map((c) => (
                <Fragment key={c.id}>
                  <tr>
                    <td>
                      {editando === c.id ? (
                        <input
                          className="input-tabla"
                          value={nombre}
                          onChange={(e) => setNombre(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && guardarNombre(c)}
                          aria-label={`Nuevo nombre de ${c.description}`}
                          autoFocus
                        />
                      ) : (
                        c.description
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="boton-texto"
                        aria-expanded={abierto === c.id}
                        onClick={() => abrirSalarios(c)}
                      >
                        {c.salaries.filter((s) => s.active).map((s) => `${pago(s)}: ${montoTexto(s)}`).join(' · ') || 'Sin salario'}
                        <span className={abierto === c.id ? 'girar abierto' : 'girar'}><Icono nombre="abajo" tam={16} /></span>
                      </button>
                    </td>
                    <td>{c.employees}</td>
                    <td>
                      <div className="agregar-perfil">
                        {editando === c.id ? (
                          <>
                            <button type="button" onClick={() => guardarNombre(c)}>Guardar</button>
                            <button type="button" onClick={() => setEditando(null)}>Cancelar</button>
                          </>
                        ) : (
                          <>
                            <button type="button" onClick={() => { setEditando(c.id); setNombre(c.description); }}>Editar</button>
                            <button
                              type="button"
                              onClick={() => borrarCargo(c)}
                              disabled={c.employees > 0}
                              title={c.employees > 0 ? 'Hay empleados con este cargo' : ''}
                            >
                              Borrar
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  {abierto === c.id && (
                    <tr className="fila-detalle">
                      <td colSpan="4">
                        {c.salaries.length > 0 && (
                          <table className="tabla-permisos">
                            <thead>
                              <tr>
                                <th>Pago</th>
                                <th className="numero">Monto</th>
                                <th>Desde</th>
                                <th>Estado</th>
                              </tr>
                            </thead>
                            <tbody>
                              {c.salaries.map((s) => (
                                <tr key={s.id} className={s.active ? '' : 'inactivo'}>
                                  <td>{pago(s)}</td>
                                  <td className="numero">{montoTexto(s)}</td>
                                  <td>{fecha(s.valid_from)}</td>
                                  <td>{s.active ? 'Activo' : 'Inactivo'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                        <form className="agregar-perfil" onSubmit={(ev) => guardarSalario(ev, c)}>
                          <select
                            value={salario.payType}
                            onChange={(e) => setSalario({ ...salario, payType: e.target.value })}
                            aria-label="Tipo de pago"
                          >
                            <option value="fijo">Salario fijo</option>
                            <option value="hora">Por hora trabajada</option>
                          </select>
                          {salario.payType === 'fijo' && (
                            <select
                              value={salario.frequency}
                              onChange={(e) => setSalario({ ...salario, frequency: e.target.value })}
                              aria-label="Frecuencia"
                            >
                              <option value="semanal">Semanal</option>
                              <option value="quincenal">Quincenal</option>
                              <option value="mensual">Mensual</option>
                            </select>
                          )}
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={salario.amount}
                            onChange={(e) => setSalario({ ...salario, amount: e.target.value })}
                            placeholder={salario.payType === 'hora' ? 'Tarifa por hora (Bs)' : 'Sueldo del período (Bs)'}
                            aria-label="Monto"
                          />
                          <button type="submit" disabled={salario.amount === ''}>Guardar salario</button>
                        </form>
                        <p className="nota-form">Si ya hay uno activo con ese pago, queda inactivo en el historial.</p>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {cargos.length === 0 && (
                <tr><td colSpan="4" className="tabla-vacia">Todavía no hay cargos</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <form className="form-usuario" onSubmit={asignarCargo}>
        <label>
          Empleado
          <select value={asignar.personId} onChange={(e) => elegirEmpleado(e.target.value)}>
            <option value="">Elegir</option>
            {activos.map((e) => (
              <option key={e.id} value={e.id}>{e.last_name}, {e.first_name}</option>
            ))}
          </select>
        </label>
        <label>
          Cargo
          <select value={asignar.positionId} onChange={(e) => setAsignar({ ...asignar, positionId: e.target.value })}>
            <option value="">Elegir</option>
            {cargos.map((c) => (
              <option key={c.id} value={c.id}>{c.description}</option>
            ))}
          </select>
        </label>
        <label>
          Tipo de pago
          <select value={asignar.payType} onChange={(e) => setAsignar({ ...asignar, payType: e.target.value })}>
            <option value="fijo">Salario fijo</option>
            <option value="hora">Por hora trabajada</option>
          </select>
        </label>
        <label>
          Frecuencia de pago
          <select value={asignar.frequency} onChange={(e) => setAsignar({ ...asignar, frequency: e.target.value })}>
            <option value="semanal">Semanal</option>
            <option value="quincenal">Quincenal</option>
            <option value="mensual">Mensual</option>
          </select>
        </label>
        <div className="form-acciones">
          <button type="submit" className="boton-principal" disabled={!asignar.personId || !salarioElegido}>
            Asignar cargo
          </button>
        </div>
        {asignar.positionId !== '' && (
          <p className="nota-form">
            {salarioElegido
              ? `Salario: ${montoTexto(salarioElegido)}`
              : 'Este cargo no tiene un salario activo para ese tipo de pago y frecuencia.'}
          </p>
        )}
      </form>

      <section className="permisos-seccion">
        <div className="permisos-filtros">
          <label>
            Buscar
            <input
              value={buscar}
              onChange={(e) => { setBuscar(e.target.value); setPagina(1); }}
              placeholder="Cédula, nombre o cargo"
            />
          </label>
        </div>
        <div className="permisos-titulo">
          <h3>Cargo de cada empleado</h3>
          <span className="contador">{filtrados.length}</span>
          {sinCargo > 0 && <span className="contador">{sinCargo} sin cargo</span>}
        </div>
        <div className="tabla-scroll">
          <table className="tabla-permisos">
            <thead>
              <tr>
                <th>Cédula</th>
                <th>Nombre</th>
                <th>Cargo</th>
                <th>Frecuencia</th>
                <th>Pago</th>
                <th className="numero">Salario</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((e) => (
                <tr key={e.id}>
                  <td>{e.document}</td>
                  <td>{e.first_name} {e.last_name}</td>
                  {e.position_id ? (
                    <>
                      <td>{e.position}</td>
                      <td className="capital">{e.frequency}</td>
                      <td>{e.pay_type === 'fijo' ? 'Fijo' : 'Por hora'}</td>
                      <td className="numero">{montoTexto(e)}</td>
                    </>
                  ) : (
                    <td colSpan="4">Sin cargo: no entra en la nómina</td>
                  )}
                </tr>
              ))}
              {visibles.length === 0 && (
                <tr><td colSpan="6" className="tabla-vacia">No hay empleados con ese filtro</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Paginacion pagina={actual} total={total} cambiar={setPagina} />
      </section>
    </div>
  );
}

export default Cargos;
