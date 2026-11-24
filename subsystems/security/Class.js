import db from '../../db/DBComponent.js';

export default class Class {
  // params: [subsystemId, description]
  // Solo letras y numeros: el nombre va en el key de los permisos y en la ruta de la clase
  async create(params) {
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(params[1] ?? '')) return null;
    const [clase] = await db.exe('createClass', params);
    return clase;
  }

  // params: [subsystemId]
  async list(params) {
    return db.exe('getClassesBySubsystem', params);
  }

  // params: [classId]
  async delete(params) {
    const [clase] = await db.exe('deleteClass', params);
    return clase ?? null;
  }
}
