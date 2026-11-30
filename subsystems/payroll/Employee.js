import db from '../../db/DBComponent.js';

export default class Employee {
  async list() {
    return db.exe('getEmployees');
  }

  // params: [document, first_name, last_name, hire_date]
  async create(params) {
    const [empleado] = await db.exe('createEmployee', params);
    return empleado ?? null;
  }

  // params: [personId, hire_date]
  async update(params) {
    const [empleado] = await db.exe('updateEmployee', params);
    return empleado ?? null;
  }

  // params: [personId, true/false]
  async setActive(params) {
    const [empleado] = await db.exe('setEmployeeActive', params);
    return empleado ?? null;
  }

  // Devuelve null si el cargo no tiene un salario activo para ese tipo de pago y frecuencia
  // params: [personId, positionId, pay_type, frequency]
  async assignPosition(params) {
    const [empleado] = await db.exe('assignPosition', params);
    return empleado ?? null;
  }
}
