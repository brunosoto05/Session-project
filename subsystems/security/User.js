import bcrypt from 'bcrypt';
import db from '../../db/DBComponent.js';

export default class User {
  // params: [document, first_name, last_name, username, email, password, profiles]
  async create(params) {
    const [document, firstName, lastName, username, email, password, profiles] = params;
    const passwordHash = await bcrypt.hash(password, 10);
    const [usuario] = await db.exe('registerUser', [
      document,
      firstName,
      lastName,
      username,
      email,
      passwordHash,
      profiles ?? [],
    ]);
    return usuario;
  }

  async list() {
    return db.exe('getUsers');
  }

  // params: [userId, active]
  async setActive(params) {
    const [usuario] = await db.exe('setActiveUser', params);
    return usuario;
  }

  // params: [userId, profileId]
  async addProfile(params) {
    const [fila] = await db.exe('addUserProfile', params);
    return fila ?? null;
  }

  // params: [userId, first_name, last_name, email]
  async update(params) {
    const [usuario] = await db.exe('updateUser', params);
    return usuario ?? null;
  }

  // Devuelve null si es el ultimo perfil del usuario
  // params: [userId, profileId]
  async removeProfile(params) {
    const [fila] = await db.exe('removeUserProfile', params);
    return fila ?? null;
  }
}
