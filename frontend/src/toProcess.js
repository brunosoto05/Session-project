// Llama al endpoint unico con el numero de transaccion y sus parametros
const toProcess = async (tx, params = []) => {
  const response = await fetch('/toProcess', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ tx, params })
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || 'Error');
    error.status = response.status;
    throw error;
  }
  return data;
};

// Le agrega una pista al error solo si fallo al ejecutarse (500), que es lo que pasa
// con un dato repetido. Si falta el permiso o la sesion, la pista no tiene que ver
export const conPista = (error, pista) =>
  error.status === 500 ? `${error.message}. ${pista}` : error.message;

export default toProcess;
