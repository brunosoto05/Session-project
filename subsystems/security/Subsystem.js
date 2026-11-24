import db from '../../db/DBComponent.js';

export default class Subsystem {
  // params: [description]
  // Solo letras y numeros: el nombre va en el key de los permisos y en la ruta de la clase
  async create(params) {
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(params[0] ?? '')) return null;
    const [subsistema] = await db.exe('createSubsystem', params);
    return subsistema;
  }

  async list() {
    return db.exe('getSubsystems');
  }
}
