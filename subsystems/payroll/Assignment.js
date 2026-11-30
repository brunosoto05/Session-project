import db from '../../db/DBComponent.js';
import { usaMonto } from '../../services/formula.service.js';

// Conceptos asignados a los empleados
export default class Assignment {
  async list() {
    return db.exe('getAssignments');
  }

  // periodId null = siempre; con un periodo, solo en la nomina de ese periodo.
  // Si ya estaba asignado se cambia el monto. El monto solo se guarda si la formula lo usa.
  // Devuelve null si el empleado, el concepto o el periodo no cumplen las reglas
  // params: [personId, conceptId, periodId, amount]
  async create(params) {
    const [personId, conceptId, periodId, amount] = params;
    const [concepto] = await db.exe('getConcept', [conceptId]);
    if (!concepto) return null;

    const conMonto = usaMonto(concepto.expression);
    if (conMonto && !(Number(amount) > 0)) {
      return { error: 'Este concepto necesita un monto mayor que cero' };
    }

    const [asignacion] = await db.exe('createAssignment', [
      personId,
      conceptId,
      periodId ?? null,
      conMonto ? amount : null,
    ]);
    return asignacion ?? null;
  }

  // Devuelve null si es de un periodo cerrado
  // params: [assignmentId]
  async delete(params) {
    const [asignacion] = await db.exe('deleteAssignment', params);
    return asignacion ?? null;
  }
}
