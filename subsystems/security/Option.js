import db from '../../db/DBComponent.js';
import sec from '../../security/Security.js';

export default class Option {
  // params: [subsystemId, description]
  // Sin guion bajo: el nombre va en el key del permiso
  async create(params) {
    const nombre = String(params[1] ?? '').trim();
    if (nombre === '' || nombre.includes('_')) return null;
    const [opcion] = await db.exe('createOption', params);
    return opcion;
  }

  // params: [subsystemId]
  async list(params) {
    return db.exe('getOptionsList', params);
  }

  // Se borra de la base y tambien del mapa, asi sale del menu sin reiniciar
  // params: [optionId]
  async delete(params) {
    const [info] = await db.exe('getOptionInfo', params);
    const [opcion] = await db.exe('deleteOption', params);
    if (!opcion) return null;

    const prefijo = info.subsystem + '_' + info.option + '_';
    for (const key of sec.permissionOptionMap.keys()) {
      if (key.startsWith(prefijo)) sec.permissionOptionMap.delete(key);
    }
    return opcion;
  }
}
