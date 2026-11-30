import db from '../../db/DBComponent.js';
import { revisarFormula, usaMonto } from '../../services/formula.service.js';

// El monto se pone al asignar el concepto, por eso no puede ser para todos
const MONTO_PARA_TODOS = 'Una fórmula con monto no puede ser para todos';

// Si algo de la formula no cuadra, los metodos devuelven { error } con el motivo
export default class Concept {
  async list() {
    return db.exe('getConcepts');
  }

  // params: [conceptTypeId, description, expression, applies_to_all]
  async create(params) {
    const [conceptTypeId, description, expression, appliesToAll] = params;
    const error = revisarFormula(expression);
    if (error) return { error };
    if (appliesToAll && usaMonto(expression)) return { error: MONTO_PARA_TODOS };

    const [concepto] = await db.exe('createConcept', [
      conceptTypeId,
      description,
      expression.trim(),
      appliesToAll,
    ]);
    return concepto;
  }

  // La formula se cambia aparte, con setFormula
  // params: [conceptId, conceptTypeId, description, applies_to_all, active]
  async update(params) {
    const [conceptId, , , appliesToAll] = params;
    const [actual] = await db.exe('getConcept', [conceptId]);
    if (!actual) return null;
    if (appliesToAll && usaMonto(actual.expression)) return { error: MONTO_PARA_TODOS };

    const [concepto] = await db.exe('updateConcept', params);
    return concepto ?? null;
  }

  // Guarda la formula nueva y deja la anterior en el historial.
  // Devuelve null si el concepto no existe o la formula es la misma
  // params: [conceptId, expression]
  async setFormula(params) {
    const [conceptId, expression] = params;
    const error = revisarFormula(expression);
    if (error) return { error };

    const [actual] = await db.exe('getConcept', [conceptId]);
    if (!actual) return null;
    if (usaMonto(expression)) {
      if (actual.applies_to_all) return { error: MONTO_PARA_TODOS };
      if (actual.without_amount > 0) {
        return { error: 'Hay empleados con este concepto sin monto. Quita esas asignaciones primero' };
      }
    }

    const [formula] = await db.exe('setConceptFormula', [conceptId, expression.trim()]);
    return formula ?? null;
  }

  // params: [conceptId]
  async delete(params) {
    const [concepto] = await db.exe('deleteConcept', params);
    return concepto ?? null;
  }
}
