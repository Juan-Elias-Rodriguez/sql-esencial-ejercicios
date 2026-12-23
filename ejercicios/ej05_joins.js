/*
 * Práctica de JOINs y combinaciones en SQL Server simulada en JavaScript.
 * 
 * Dado que no podemos ejecutar SQL directamente, simularemos tablas con arrays de objetos.
 * Implementa funciones que simulen los diferentes tipos de JOINs:
 * INNER JOIN, LEFT JOIN, RIGHT JOIN, FULL JOIN y CROSS JOIN.
 * 
 * Cada función recibirá dos arrays y las claves para unir.
 * 
 * Al final, ejecuta las funciones para responder a las preguntas del ejercicio.
 */

// Datos simulados
const Employees = [
  { EmployeeID: 1, Name: 'Ana', DepartmentID: 10 },
  { EmployeeID: 2, Name: 'Luis', DepartmentID: 20 },
  { EmployeeID: 3, Name: 'Marta', DepartmentID: 30 },
  { EmployeeID: 4, Name: 'Carlos', DepartmentID: null },
  { EmployeeID: 5, Name: 'Sofia', DepartmentID: 20 },
];

const Departments = [
  { DepartmentID: 10, DepartmentName: 'Ventas' },
  { DepartmentID: 20, DepartmentName: 'Marketing' },
  { DepartmentID: 40, DepartmentName: 'IT' },
];

// ---------- Utilidades comunes ----------

// En SQL, NULL nunca es igual a nada (ni siquiera a otro NULL): una clave nula no se une con ninguna fila.
const esNulo = v => v === null || v === undefined;

// Nombres de columnas de una tabla (se toman de la primera fila; si la tabla está vacía no hay columnas conocidas).
const columnasDe = tabla => (tabla.length ? Object.keys(tabla[0]) : []);

// Arma una fila del resultado. Si un lado es null (fila sin coincidencia) sus columnas quedan en NULL.
// Columnas con el mismo nombre en las dos tablas (ambigüedad de columnas):
//  - Si es la clave de unión con el mismo nombre en ambos lados (DepartmentID), se devuelve UNA columna con el
//    valor del lado que tenga fila (equivale a COALESCE(l.DepartmentID, r.DepartmentID)).
//  - Cualquier otra columna repetida conserva el nombre de la izquierda y la de la derecha pasa a "<col>_right".
function combinar(fila_l, fila_r, colsL, colsR, claveCompartida) {
  const fila = {};
  for (const c of colsL) fila[c] = fila_l ? fila_l[c] : null;
  for (const c of colsR) {
    if (c === claveCompartida) {
      if (fila_l === null && fila_r !== null) fila[c] = fila_r[c];
    } else if (c in fila) {
      fila[c + '_right'] = fila_r ? fila_r[c] : null;
    } else {
      fila[c] = fila_r ? fila_r[c] : null;
    }
  }
  return fila;
}

// Índice de la tabla derecha por clave (evita recorrer todo para cada fila: O(n + m) en vez de O(n * m)).
function indexarPorClave(tabla, clave) {
  const indice = new Map();
  tabla.forEach((fila, pos) => {
    const k = fila[clave];
    if (esNulo(k)) return;                       // las claves NULL nunca coinciden
    if (!indice.has(k)) indice.set(k, []);
    indice.get(k).push(pos);
  });
  return indice;
}

// Núcleo común: devuelve las coincidencias y qué filas de cada lado quedaron sin pareja.
function emparejar(left, right, leftKey, rightKey) {
  const indice = indexarPorClave(right, rightKey);
  const pares = [];                              // [posIzq, posDer]
  const izqSinPareja = [];
  const derUsadas = new Set();
  left.forEach((fila, i) => {
    const k = fila[leftKey];
    const coincidencias = esNulo(k) ? undefined : indice.get(k);
    if (!coincidencias) { izqSinPareja.push(i); return; }
    for (const j of coincidencias) { pares.push([i, j]); derUsadas.add(j); }
  });
  const derSinPareja = right.map((_, j) => j).filter(j => !derUsadas.has(j));
  return { pares, izqSinPareja, derSinPareja };
}

const claveComun = (leftKey, rightKey) => (leftKey === rightKey ? leftKey : null);

// ---------- Los cinco JOINs ----------

// INNER JOIN: solo las filas con coincidencia en ambas tablas.
function innerJoin(left, right, leftKey, rightKey) {
  const cL = columnasDe(left), cR = columnasDe(right), kc = claveComun(leftKey, rightKey);
  const { pares } = emparejar(left, right, leftKey, rightKey);
  return pares.map(([i, j]) => combinar(left[i], right[j], cL, cR, kc));
}

// LEFT JOIN: todas las filas de la izquierda; si no hay coincidencia, las columnas de la derecha quedan en NULL.
function leftJoin(left, right, leftKey, rightKey) {
  const cL = columnasDe(left), cR = columnasDe(right), kc = claveComun(leftKey, rightKey);
  const indice = indexarPorClave(right, rightKey);
  const resultado = [];
  for (const fila of left) {
    const k = fila[leftKey];
    const coincidencias = esNulo(k) ? undefined : indice.get(k);
    if (coincidencias) for (const j of coincidencias) resultado.push(combinar(fila, right[j], cL, cR, kc));
    else resultado.push(combinar(fila, null, cL, cR, kc));
  }
  return resultado;
}

// RIGHT JOIN: todas las filas de la derecha; si no hay coincidencia, las columnas de la izquierda quedan en NULL.
function rightJoin(left, right, leftKey, rightKey) {
  const cL = columnasDe(left), cR = columnasDe(right), kc = claveComun(leftKey, rightKey);
  const indice = indexarPorClave(left, leftKey);
  const resultado = [];
  for (const fila of right) {
    const k = fila[rightKey];
    const coincidencias = esNulo(k) ? undefined : indice.get(k);
    if (coincidencias) for (const i of coincidencias) resultado.push(combinar(left[i], fila, cL, cR, kc));
    else resultado.push(combinar(null, fila, cL, cR, kc));
  }
  return resultado;
}

// FULL JOIN: todas las filas de ambas tablas = LEFT JOIN + las filas de la derecha que no tuvieron pareja.
function fullJoin(left, right, leftKey, rightKey) {
  const cL = columnasDe(left), cR = columnasDe(right), kc = claveComun(leftKey, rightKey);
  const { derSinPareja } = emparejar(left, right, leftKey, rightKey);
  const soloDerecha = derSinPareja.map(j => combinar(null, right[j], cL, cR, kc));
  return leftJoin(left, right, leftKey, rightKey).concat(soloDerecha);
}

// CROSS JOIN: producto cartesiano (cada fila de la izquierda con todas las de la derecha). No usa condición.
function crossJoin(left, right) {
  const cL = columnasDe(left), cR = columnasDe(right);
  const resultado = [];
  for (const l of left) for (const r of right) resultado.push(combinar(l, r, cL, cR, null));
  return resultado;
}

// Ejecución de pruebas
function main() {
  console.log('INNER JOIN:');
  console.log(innerJoin(Employees, Departments, 'DepartmentID', 'DepartmentID'));

  console.log('LEFT JOIN:');
  console.log(leftJoin(Employees, Departments, 'DepartmentID', 'DepartmentID'));

  console.log('RIGHT JOIN:');
  console.log(rightJoin(Employees, Departments, 'DepartmentID', 'DepartmentID'));

  console.log('FULL JOIN:');
  console.log(fullJoin(Employees, Departments, 'DepartmentID', 'DepartmentID'));

  console.log('CROSS JOIN:');
  console.log(crossJoin(Employees, Departments));
}

if (require.main === module) {
  main();
}

module.exports = { innerJoin, leftJoin, rightJoin, fullJoin, crossJoin };
