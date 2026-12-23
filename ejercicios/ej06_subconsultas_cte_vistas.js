/**
 * Lee toda la entrada desde stdin y ejecuta la función solve.
 */
function readInput() {
    return new Promise((resolve) => {
        let input = '';
        process.stdin.on('data', chunk => input += chunk);
        process.stdin.on('end', () => resolve(
            input.split('\n').map(l => l.replace(/\r$/, '').trim()).filter(l => l !== '')
        ));
    });
}

async function solve() {
    const lines = await readInput();
    // Parse input
    let idx = 0;

    const N = parseInt(lines[idx++]);
    const ventas = [];
    for (let i = 0; i < N; i++) {
        const [venta_id, cliente_id, producto_id, fecha_venta, cantidad] = lines[idx++].split(/\s+/);
        ventas.push({
            venta_id: parseInt(venta_id),
            cliente_id: parseInt(cliente_id),
            producto_id: parseInt(producto_id),
            fecha_venta,
            cantidad: parseInt(cantidad)
        });
    }

    const M = parseInt(lines[idx++]);
    const clientes = [];
    for (let i = 0; i < M; i++) {
        const [cliente_id, nombre, region] = lines[idx++].split(/\s+/);
        clientes.push({
            cliente_id: parseInt(cliente_id),
            nombre,
            region
        });
    }

    const P = parseInt(lines[idx++]);
    const productos = [];
    for (let i = 0; i < P; i++) {
        const [producto_id, nombre_producto, categoria] = lines[idx++].split(/\s+/);
        productos.push({
            producto_id: parseInt(producto_id),
            nombre_producto,
            categoria
        });
    }

    // Comparadores para ORDER BY (números como números, textos alfabéticamente)
    const porTexto = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

    // 1. Subconsulta no correlacionada: productos vendidos
    //    SELECT producto_id, nombre_producto, categoria FROM productos
    //    WHERE producto_id IN (SELECT producto_id FROM ventas) ORDER BY producto_id;
    const idsVendidos = new Set(ventas.map(v => v.producto_id));   // se calcula una sola vez, no depende de la fila externa
    const productosVendidos = productos
        .filter(p => idsVendidos.has(p.producto_id))
        .sort((a, b) => a.producto_id - b.producto_id)
        .map(p => `${p.producto_id} ${p.nombre_producto} ${p.categoria}`);

    // 2. Subconsulta correlacionada: cantidad total por cliente
    //    SELECT c.cliente_id, c.nombre,
    //           COALESCE((SELECT SUM(v.cantidad) FROM ventas v WHERE v.cliente_id = c.cliente_id), 0) AS total
    //    FROM clientes c ORDER BY c.cliente_id;
    const totalPorCliente = clientes
        .slice()
        .sort((a, b) => a.cliente_id - b.cliente_id)
        .map(c => {
            // la subconsulta se "re-evalúa" para cada cliente, filtrando por su cliente_id
            const total = ventas
                .filter(v => v.cliente_id === c.cliente_id)
                .reduce((suma, v) => suma + v.cantidad, 0);
            return `${c.cliente_id} ${c.nombre} ${total}`;
        });

    // 3. CTE: ventas totales por región y categoría
    //    WITH ventas_detalle AS (
    //        SELECT c.region, p.categoria, v.cantidad
    //        FROM ventas v JOIN clientes c ON c.cliente_id = v.cliente_id
    //                      JOIN productos p ON p.producto_id = v.producto_id)
    //    SELECT region, categoria, SUM(cantidad) FROM ventas_detalle
    //    GROUP BY region, categoria ORDER BY region, categoria;
    const clientePorId = new Map(clientes.map(c => [c.cliente_id, c]));
    const productoPorId = new Map(productos.map(p => [p.producto_id, p]));
    // "CTE": resultado intermedio con nombre, que luego se consulta
    const ventasDetalle = ventas
        .filter(v => clientePorId.has(v.cliente_id) && productoPorId.has(v.producto_id))   // INNER JOIN
        .map(v => ({
            region: clientePorId.get(v.cliente_id).region,
            categoria: productoPorId.get(v.producto_id).categoria,
            cantidad: v.cantidad
        }));
    const porRegionCategoria = new Map();
    for (const d of ventasDetalle) {
        const clave = d.region + '\u0000' + d.categoria;
        const fila = porRegionCategoria.get(clave) || { region: d.region, categoria: d.categoria, total: 0 };
        fila.total += d.cantidad;
        porRegionCategoria.set(clave, fila);
    }
    const ventasRegionCategoria = [...porRegionCategoria.values()]
        .sort((a, b) => porTexto(a.region, b.region) || porTexto(a.categoria, b.categoria))
        .map(f => `${f.region} ${f.categoria} ${f.total}`);

    // 4. Vista: resumen ventas por cliente y categoría
    //    CREATE VIEW resumen_ventas AS
    //    SELECT c.cliente_id, c.nombre, p.categoria, SUM(v.cantidad) AS total_cantidad
    //    FROM ventas v JOIN clientes c ON c.cliente_id = v.cliente_id
    //                  JOIN productos p ON p.producto_id = v.producto_id
    //    GROUP BY c.cliente_id, c.nombre, p.categoria;
    //    SELECT * FROM resumen_ventas ORDER BY cliente_id, categoria;
    const crearVistaResumen = () => {                               // la "vista" es una consulta guardada que se ejecuta al consultarla
        const grupos = new Map();
        for (const v of ventas) {
            const c = clientePorId.get(v.cliente_id);
            const p = productoPorId.get(v.producto_id);
            if (!c || !p) continue;
            const clave = c.cliente_id + '\u0000' + p.categoria;
            const fila = grupos.get(clave) || { cliente_id: c.cliente_id, nombre: c.nombre, categoria: p.categoria, total: 0 };
            fila.total += v.cantidad;
            grupos.set(clave, fila);
        }
        return [...grupos.values()];
    };
    const resumenVentas = crearVistaResumen()
        .sort((a, b) => a.cliente_id - b.cliente_id || porTexto(a.categoria, b.categoria))
        .map(f => `${f.cliente_id} ${f.nombre} ${f.categoria} ${f.total}`);

    // Imprimir resultados con separadores '---'
    const secciones = [productosVendidos, totalPorCliente, ventasRegionCategoria, resumenVentas];
    console.log(secciones.map(s => s.join('\n')).join('\n---\n'));
}

if (require.main === module) {
    solve();
}
