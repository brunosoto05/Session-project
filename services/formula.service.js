// Calculador de las formulas de los conceptos.
// Solo acepta numeros, + - * /, parentesis y estos datos
const datosPermitidos = ['salario', 'horas', 'monto'];

const LARGO_MAXIMO = 200;

// Separa la formula en partes: "salario * 0.04" -> ["salario", "*", "0.04"]
function separar(texto) {
  if (typeof texto !== 'string' || texto.trim() === '') {
    throw new Error('La fórmula está vacía');
  }
  if (texto.length > LARGO_MAXIMO) {
    throw new Error(`La fórmula no puede pasar de ${LARGO_MAXIMO} caracteres`);
  }
  const partes = texto.match(/[0-9]+([.][0-9]+)?|[a-zA-Z]+|[-+*/()]/g) ?? [];

  // si al juntar las partes falta algo, habia un caracter que no se acepta
  if (partes.join('') !== texto.replace(/ /g, '')) {
    throw new Error('La fórmula tiene caracteres que no se aceptan (los decimales van con punto)');
  }
  return partes;
}

// Arma la formula respetando el orden: primero parentesis, despues * y /, y al final + y -
function armar(texto) {
  const partes = separar(texto);
  let pos = 0;

  // numero, dato o parentesis
  function valor() {
    const parte = partes[pos];
    pos++;
    if (parte === undefined) throw new Error('La fórmula está incompleta');
    if (parte === '(') {
      const dentro = suma();
      if (partes[pos] !== ')') throw new Error('Falta cerrar un paréntesis');
      pos++;
      return dentro;
    }
    if (/^[0-9]/.test(parte)) return { numero: Number(parte) };
    if (datosPermitidos.includes(parte)) return { dato: parte };
    if (/^[a-zA-Z]/.test(parte)) {
      throw new Error(`"${parte}" no se puede usar. Los datos son: ${datosPermitidos.join(', ')}`);
    }
    throw new Error(`No se esperaba "${parte}"`);
  }

  function multiplicacion() {
    let izquierda = valor();
    while (partes[pos] === '*' || partes[pos] === '/') {
      const operador = partes[pos];
      pos++;
      izquierda = { operador, izquierda, derecha: valor() };
    }
    return izquierda;
  }

  function suma() {
    let izquierda = multiplicacion();
    while (partes[pos] === '+' || partes[pos] === '-') {
      const operador = partes[pos];
      pos++;
      izquierda = { operador, izquierda, derecha: multiplicacion() };
    }
    return izquierda;
  }

  const formula = suma();
  if (pos < partes.length) throw new Error(`No se esperaba "${partes[pos]}"`);
  return formula;
}

// Calcula la formula ya armada con los datos del empleado
function resolver(f, datos) {
  if (f.numero !== undefined) return f.numero;
  if (f.dato) {
    const valor = datos[f.dato];
    if (valor === undefined || valor === null) throw new Error(`Falta el dato ${f.dato}`);
    return Number(valor);
  }
  const a = resolver(f.izquierda, datos);
  const b = resolver(f.derecha, datos);
  if (f.operador === '+') return a + b;
  if (f.operador === '-') return a - b;
  if (f.operador === '*') return a * b;
  if (b === 0) throw new Error('La fórmula divide entre cero');
  return a / b;
}

// revisarFormula: devuelve el error de la formula, o null si esta bien escrita
export function revisarFormula(texto) {
  try {
    armar(texto);
    return null;
  } catch (err) {
    return err.message;
  }
}

// usaMonto: dice si la formula necesita el monto que se pone al asignar el concepto
export function usaMonto(texto) {
  return separar(texto).includes('monto');
}

// calcularFormula: calcula la formula con { salario, horas, monto } y redondea a 2 decimales.
// El resultado no puede ser negativo, porque el signo lo da el tipo de concepto
export function calcularFormula(texto, datos) {
  const resultado = resolver(armar(texto), datos);
  if (!Number.isFinite(resultado)) throw new Error('La fórmula no da un número válido');
  // el toFixed quita los decimales de mas que deja JavaScript (1.005 * 100 = 100.49999...)
  const redondeado = Math.round(Number((resultado * 100).toFixed(6))) / 100;
  if (redondeado < 0) throw new Error('La fórmula da un resultado negativo');
  return redondeado;
}
