const assert = require('assert');
const { filtrarOrdenarPaginar: f } = require('./../ejercicios/ej01_filtrado_ordenamiento_paginacion.js');
const P = (id, nombre, categoria, precio, d) => ({ id, nombre, categoria, precio, stock: 1, fecha_descontinuacion: d });
let n = 0; const t = (nombre, fn) => { fn(); n++; console.log('ok -', nombre); };

const base = [
  P(1, 'Camisa Azul', 'Ropa', 29.99, null), P(2, 'Bufanda', 'Ropa', 29.99, null),
  P(3, 'Campera', 'Ropa', 80, '2026-01-01'), P(4, 'Remera', 'Ropa', 10, null),
  P(5, 'Mouse', 'Tech', 15, null),
];
const ids = r => r.map(p => p.id);

t('filtra por categoría y descarta descontinuados', () => assert.deepStrictEqual(ids(f(base, 'Ropa', 10, 0)), [4, 2, 1]));
t('ordena por precio y desempata por nombre', () => assert.deepStrictEqual(ids(f(base, 'Ropa', 10, 0)).slice(1), [2, 1]));
t('paginación: limit 2 offset 1', () => assert.deepStrictEqual(ids(f(base, 'Ropa', 2, 1)), [2, 1]));
t('offset mayor al total devuelve lista vacía', () => assert.deepStrictEqual(f(base, 'Ropa', 5, 99), []));
t('categoría inexistente devuelve lista vacía', () => assert.deepStrictEqual(f(base, 'Zapatos', 5, 0), []));
t('campo fecha_descontinuacion ausente se trata como NULL', () => {
  const sin = [{ id: 9, nombre: 'Gorra', categoria: 'Ropa', precio: 5, stock: 1 }];
  assert.deepStrictEqual(ids(f(sin, 'Ropa', 5, 0)), [9]);
});
t('offset negativo se rechaza', () => assert.throws(() => f(base, 'Ropa', 2, -1), RangeError));
t('limit 0 se rechaza', () => assert.throws(() => f(base, 'Ropa', 0, 0), RangeError));
t('limit o offset no enteros se rechazan', () => { assert.throws(() => f(base, 'Ropa', 1.5, 0), RangeError); assert.throws(() => f(base, 'Ropa', NaN, 0), RangeError); });
t('no modifica el array de entrada', () => { const c = JSON.stringify(base); f(base, 'Ropa', 5, 0); assert.strictEqual(JSON.stringify(base), c); });
t('precio NULL va al final', () => {
  const x = [P(1, 'A', 'Ropa', null, null), P(2, 'B', 'Ropa', 3, null)];
  assert.deepStrictEqual(ids(f(x, 'Ropa', 5, 0)), [2, 1]);
});
t('desempate estable por id cuando precio y nombre son iguales', () => {
  const x = [P(7, 'Igual', 'Ropa', 1, null), P(3, 'Igual', 'Ropa', 1, null)];
  assert.deepStrictEqual(ids(f(x, 'Ropa', 5, 0)), [3, 7]);
});
console.log(`\n${n} pruebas OK`);
