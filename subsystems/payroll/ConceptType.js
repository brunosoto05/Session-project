import db from '../../db/DBComponent.js';

export default class ConceptType {
  async list() {
    return db.exe('getConceptTypes');
  }

  // params: [description, sign]
  async create(params) {
    const [tipo] = await db.exe('createConceptType', params);
    return tipo;
  }

  // params: [conceptTypeId, description, sign]
  async update(params) {
    const [tipo] = await db.exe('updateConceptType', params);
    return tipo ?? null;
  }

  // Devuelve null si el tipo tiene conceptos
  // params: [conceptTypeId]
  async delete(params) {
    const [tipo] = await db.exe('deleteConceptType', params);
    return tipo ?? null;
  }
}
