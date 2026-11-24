import db from '../../db/DBComponent.js';
import sec from '../../security/Security.js';

export default class Method {
  // params: [classId, description, tx]
  // Solo letras y numeros: el nombre va en el key de los permisos
  async create(params) {
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(params[1] ?? '')) return null;
    if (!Number.isInteger(Number(params[2])) || Number(params[2]) <= 0) return null;
    const [metodo] = await db.exe('createMethod', params);
    return metodo;
  }

  // params: [classId]
  async list(params) {
    return db.exe('getMethodsList', params);
  }

  // Se borra de la base y tambien de los mapas, asi deja de ejecutarse sin reiniciar
  // params: [methodId]
  async delete(params) {
    const [info] = await db.exe('getMethodInfo', params);
    const [metodo] = await db.exe('deleteMethod', params);
    if (!metodo) return null;

    sec.transactionMap.delete(metodo.tx);
    const prefijo = info.subsystem + '_' + info.class + '_' + info.method + '_';
    for (const key of sec.permissionMethodMap.keys()) {
      if (key.startsWith(prefijo)) sec.permissionMethodMap.delete(key);
    }
    return metodo;
  }
}
