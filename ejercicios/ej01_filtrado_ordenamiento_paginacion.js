/*
 * Ejercicio: Filtrado, ordenamiento y paginación (versión corregida)
 *
 * Equivale a esta consulta SQL:
 *   SELECT id, nombre, categoria, precio, stock, fecha_descontinuacion
 *   FROM productos
 *   WHERE categoria = :categoria AND fecha_descontinuacion IS NULL
 *   ORDER BY precio ASC, nombre ASC
 *   LIMIT :limit OFFSET :offset;
 *
 * Cambios respecto de la versión original:
 *  1. NULL como en SQL: "fecha_descontinuacion IS NULL" también cubre el campo ausente (undefined).
 *     Antes, `=== null` dejaba afuera los productos sin ese campo.
 *  2. Paginación segura: limit debe ser entero >= 1 y offset entero >= 0. Antes, un offset negativo
 *     hacía que slice() contara desde el final y devolviera filas que no correspondían.
 *  3. Orden estable y determinista: desempata por id, para que dos productos con igual precio y
 *     nombre siempre salgan en el mismo orden. Un precio faltante (NULL) va al final.
 *  4. La lógica queda en una función pura (filtrarOrdenarPaginar), que se puede probar sin leer stdin.
 *  5. Lectura de entrada tolerante: ignora líneas en blanco y "\r" de archivos de Windows.
 */

function filtrarOrdenarPaginar(productos, categoria, limit, offset) {
    if (!Number.isInteger(limit) || limit < 1) {
        throw new RangeError(`limit inválido: ${limit} (debe ser un entero >= 1)`);
    }
    if (!Number.isInteger(offset) || offset < 0) {
        throw new RangeError(`offset inválido: ${offset} (debe ser un entero >= 0)`);
    }

    // WHERE categoria = ? AND fecha_descontinuacion IS NULL  (== null cubre null y undefined)
    const filtrados = productos.filter(
        p => p.categoria === categoria && p.fecha_descontinuacion == null
    );

    // ORDER BY precio ASC, nombre ASC (+ id para desempatar). Precio NULL al final.
    filtrados.sort((a, b) => {
        const aNull = a.precio == null, bNull = b.precio == null;
        if (aNull !== bNull) return aNull ? 1 : -1;
        if (!aNull && a.precio !== b.precio) return a.precio - b.precio;
        const porNombre = String(a.nombre).localeCompare(String(b.nombre), 'es');
        if (porNombre !== 0) return porNombre;
        return a.id - b.id;
    });

    // LIMIT ? OFFSET ?
    return filtrados.slice(offset, offset + limit);
}

function solve() {
    const lineas = require('fs').readFileSync(0, 'utf-8')
        .split('\n').map(l => l.replace(/\r$/, '')).filter(l => l.trim() !== '');
    const N = parseInt(lineas[0], 10);
    const productos = [];
    for (let i = 1; i <= N; i++) productos.push(JSON.parse(lineas[i]));
    const categoria = lineas[N + 1];
    const limit = Number(lineas[N + 2]);
    const offset = Number(lineas[N + 3]);

    try {
        for (const p of filtrarOrdenarPaginar(productos, categoria, limit, offset)) {
            console.log(JSON.stringify(p));
        }
    } catch (e) {
        console.error('Error: ' + e.message);
        process.exitCode = 1;
    }
}

if (require.main === module) {
    solve();
}

module.exports = { filtrarOrdenarPaginar };
