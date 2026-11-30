import db from '../../db/DBComponent.js';

export default class Hours {
  // params: [periodId]
  async list(params) {
    return db.exe('getHours', params);
  }

  // Si el archivo tiene algo mal no se guarda nada y devuelve { error } con el motivo.
  // Solo se cargan los empleados del periodo, los demas se ignoran
  // params: [periodId, fileName, [{ document, hours }]]
  async load(params) {
    const [periodId, fileName, rows = []] = params;
    const cedulas = new Set();
    for (const r of rows) {
      if (cedulas.has(r.document)) return { error: `La cédula ${r.document} está repetida` };
      if (r.hours < 0) return { error: `La cédula ${r.document} tiene horas negativas` };
      cedulas.add(r.document);
    }

    const empleados = await db.exe('getHours', [periodId]);
    const validas = rows.filter((r) => empleados.some((e) => e.document === r.document));

    const [resultado] = await db.exe('loadHours', [periodId, fileName, JSON.stringify(validas)]);
    if (!resultado.load_id) return null;
    return { ...resultado, total: rows.length };
  }

  // params: [periodId, personId, hours]
  async set(params) {
    const [fila] = await db.exe('setHours', params);
    return fila ?? null;
  }
}
