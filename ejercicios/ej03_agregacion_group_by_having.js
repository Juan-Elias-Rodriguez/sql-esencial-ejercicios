/*
 * Práctica: Agregaciones y HAVING en PostgreSQL (simulado en JavaScript)
 *
 * Lee N registros de ventas desde stdin.
 * Cada registro: id_venta producto_id categoria cantidad precio_unitario
 *
 * Implementa las consultas agregadas solicitadas y muestra resultados.
 *
 * Recuerda:
 * - Funciones agregadas: SUM, COUNT, AVG, MIN, MAX
 * - GROUP BY para agrupar por categoria o producto
 * - HAVING para filtrar grupos (ejemplo: total ventas > 100)
 *
 * Formato de entrada y salida en la descripción del ejercicio.
 */

process.stdin.setEncoding('utf-8');

let input = '';
process.stdin.on('data', chunk => {
    input += chunk;
});

process.stdin.on('end', () => {
    const lines = input.trim().split('\n');
    const N = parseInt(lines[0]);
    const ventas = [];

    for (let i = 1; i <= N; i++) {
        const [id_venta, producto_id, categoria, cantidad, precio_unitario] = lines[i].trim().split(/\s+/);
        ventas.push({
            id_venta: parseInt(id_venta),
            producto_id: parseInt(producto_id),
            categoria,
            cantidad: parseInt(cantidad),
            precio_unitario: parseFloat(precio_unitario)
        });
    }

    const UMBRAL = 100; // HAVING total > 100

    // Acumulador por grupo. Se usa el mismo patrón para GROUP BY categoria y GROUP BY producto_id.
    // Cada grupo guarda lo necesario para COUNT, SUM, AVG, MIN y MAX.
    function agrupar(clave) {
        const grupos = new Map();
        for (const v of ventas) {
            const k = clave(v);
            if (!grupos.has(k)) {
                grupos.set(k, { clave: k, count: 0, unidades: 0, total: 0, sumaPrecios: 0, min: Infinity, max: -Infinity });
            }
            const g = grupos.get(k);
            g.count += 1;                                  // COUNT(*)
            g.unidades += v.cantidad;                      // SUM(cantidad)
            g.total += v.cantidad * v.precio_unitario;     // SUM(cantidad * precio_unitario)
            g.sumaPrecios += v.precio_unitario;            // para AVG(precio_unitario)
            g.min = Math.min(g.min, v.precio_unitario);    // MIN(precio_unitario)
            g.max = Math.max(g.max, v.precio_unitario);    // MAX(precio_unitario)
        }
        return [...grupos.values()];
    }

    const dos = n => (n + 1e-9).toFixed(2);

    // 1) GROUP BY categoria
    const porCategoria = agrupar(v => v.categoria)
        .sort((a, b) => (a.clave < b.clave ? -1 : 1));
    console.log('-- Resumen por categoría (GROUP BY categoria)');
    console.log('categoria | ventas | unidades | total | precio_promedio | precio_min | precio_max');
    for (const g of porCategoria) {
        console.log([g.clave, g.count, g.unidades, dos(g.total), dos(g.sumaPrecios / g.count), dos(g.min), dos(g.max)].join(' | '));
    }

    // 2) HAVING: se filtra DESPUÉS de agrupar (WHERE filtraría filas ANTES de agrupar)
    console.log('');
    console.log(`-- Categorías con total > ${UMBRAL} (HAVING)`);
    console.log('categoria | total');
    for (const g of porCategoria.filter(g => g.total > UMBRAL).sort((a, b) => b.total - a.total)) {
        console.log([g.clave, dos(g.total)].join(' | '));
    }

    // 3) GROUP BY producto_id + HAVING
    console.log('');
    console.log(`-- Productos con total > ${UMBRAL} (GROUP BY producto_id + HAVING)`);
    console.log('producto_id | ventas | unidades | total');
    const productos = agrupar(v => v.producto_id)
        .filter(g => g.total > UMBRAL)
        .sort((a, b) => b.total - a.total || a.clave - b.clave);
    for (const g of productos) {
        console.log([g.clave, g.count, g.unidades, dos(g.total)].join(' | '));
    }
});
