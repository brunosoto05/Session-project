import db from '../../db/DBComponent.js';
import { calcularFormula } from '../../services/formula.service.js';

export default class Payroll {
  // params: [periodId]
  async list(params) {
    return db.exe('getPayrolls', params);
  }

  // Prenomina: se puede generar las veces que haga falta mientras el periodo este abierto
  // params: [periodId]
  async generate(params) {
    return this.calculate(params[0], 'prenomina');
  }

  // Nomina: se genera una sola vez y cierra el periodo
  // params: [periodId]
  async close(params) {
    return this.calculate(params[0], 'nomina');
  }

  // Si una formula no se puede calcular no se guarda nada y se devuelve { error }
  async calculate(periodId, type) {
    const [periodo] = await db.exe('getPeriod', [periodId]);
    if (!periodo || periodo.status !== 'abierto') return null;

    const empleados = await db.exe('getPayrollEmployees', [periodId]);
    const conceptos = await db.exe('getActiveConcepts');
    const asignados = await db.exe('getPersonConcepts', [periodId]);

    const lineas = [];

    for (const e of empleados) {
      // salario del periodo: fijo (proporcional a los dias si ingreso a mitad del periodo),
      // o tarifa por las horas trabajadas
      const horas = Number(e.hours);
      const bruto = e.pay_type === 'fijo'
        ? Number(e.amount) * e.days_worked / e.period_days
        : Number(e.amount) * horas;
      const salario = Math.round(bruto * 100) / 100;

      for (const c of conceptos) {
        // la asignacion de este periodo reemplaza a la de siempre
        const suyas = asignados.filter((a) => a.person_id === e.person_id && a.concept_id === c.id);
        const asignado = suyas.find((a) => a.period_id !== null) ?? suyas[0];
        if (!c.applies_to_all && !asignado) continue;

        try {
          const monto = calcularFormula(c.expression, { salario, horas, monto: asignado?.amount });
          lineas.push({ persona: e.person_id, concepto: c, monto });
        } catch (err) {
          return { error: `${c.description}, ${e.first_name} ${e.last_name}: ${err.message}` };
        }
      }
    }

    // los datos de cada concepto se guardan una vez por nomina, no por empleado
    const usados = conceptos.filter((c) => lineas.some((l) => l.concepto.id === c.id));

    const [nomina] = await db.exe('insertPayroll', [
      periodId,
      type,
      usados.map((c) => c.formula_id),
      usados.map((c) => c.description),
      usados.map((c) => c.type),
      usados.map((c) => c.sign),
      lineas.map((l) => l.persona),
      lineas.map((l) => l.concepto.formula_id),
      lineas.map((l) => l.monto),
    ]);
    return { ...nomina, type, employees: empleados.length };
  }

  // Recibos: el detalle agrupado por empleado con sus totales
  // params: [payrollId]
  async detail(params) {
    const [nomina] = await db.exe('getPayroll', params);
    if (!nomina) return null;

    const filas = await db.exe('getPayrollDetail', params);
    const recibos = [];
    for (const f of filas) {
      let recibo = recibos.find((r) => r.person_id === f.person_id);
      if (!recibo) {
        recibo = {
          person_id: f.person_id,
          document: f.document,
          name: f.first_name + ' ' + f.last_name,
          lines: [],
          credits: 0,
          debits: 0,
        };
        recibos.push(recibo);
      }
      const monto = Number(f.amount);
      recibo.lines.push({ concept: f.concept, type: f.type, sign: f.sign, amount: monto });
      if (f.sign === '+') recibo.credits += monto;
      else recibo.debits += monto;
    }
    for (const r of recibos) {
      r.credits = Math.round(r.credits * 100) / 100;
      r.debits = Math.round(r.debits * 100) / 100;
      r.net = Math.round((r.credits - r.debits) * 100) / 100;
    }
    return { ...nomina, receipts: recibos };
  }
}
