import db from '../../db/DBComponent.js';

export default class Position {
  async list() {
    return db.exe('getPositions');
  }

  // params: [description]
  async create(params) {
    const [cargo] = await db.exe('createPosition', params);
    return cargo;
  }

  // params: [positionId, description]
  async update(params) {
    const [cargo] = await db.exe('updatePosition', params);
    return cargo ?? null;
  }

  // Devuelve null si el cargo ya se le puso a alguien
  // params: [positionId]
  async delete(params) {
    const [cargo] = await db.exe('deletePosition', params);
    return cargo ?? null;
  }

  // Crea el salario o lo aumenta. Por hora no lleva frecuencia.
  // Devuelve null si el monto es el mismo que ya tenia
  // params: [positionId, pay_type, frequency, amount]
  async setSalary(params) {
    const [positionId, payType, frequency, amount] = params;
    const [salario] = await db.exe('setPositionSalary', [
      positionId,
      payType,
      payType === 'hora' ? null : frequency,
      amount,
    ]);
    return salario ?? null;
  }
}
