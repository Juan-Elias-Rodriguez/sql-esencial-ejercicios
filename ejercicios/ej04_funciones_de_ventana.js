/*
 * Ventanas en SQL simuladas en JavaScript: ROW_NUMBER, SUM() OVER y media móvil.
 *
 * Entrada:
 * N (número de registros)
 * N líneas con: vendedor_id fecha monto
 *
 * Salida:
 * Para cada registro ordenado por vendedor_id y fecha:
 * vendedor_id fecha monto ranking suma_acumulada media_movil_3dias
 *
 * Implementa funciones que simulen ROW_NUMBER, SUM() OVER PARTITION BY ORDER BY y media móvil.
 *
 * Equivale a:
 *   SELECT vendedor_id, fecha, monto,
 *          ROW_NUMBER() OVER (PARTITION BY vendedor_id ORDER BY fecha)                       AS ranking,
 *          SUM(monto)   OVER (PARTITION BY vendedor_id ORDER BY fecha)                       AS suma_acumulada,
 *          AVG(monto)   OVER (PARTITION BY vendedor_id ORDER BY fecha
 *                             ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)                      AS media_movil_3dias
 *   FROM ventas ORDER BY vendedor_id, fecha;
 */

// ---------- Importes en centavos (enteros) para que las sumas sean exactas ----------
const aCentavos = texto => Math.round(parseFloat(texto) * 100);
const redondearMedioArriba = x => Math.sign(x) * Math.floor(Math.abs(x) + 0.5);   // como ROUND de SQL
function formatear(centavos) {
    const signo = centavos < 0 ? '-' : '';
    const abs = Math.abs(centavos);
    return `${signo}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

// ---------- Funciones que simulan las ventanas (trabajan sobre UNA partición ya ordenada) ----------

// ROW_NUMBER(): 1, 2, 3... según el orden de la partición.
function rowNumber(particion) {
    return particion.map((_, i) => i + 1);
}

// SUM(monto) OVER (PARTITION BY ... ORDER BY fecha)
// Sin cláusula de marco, SQL usa RANGE UNBOUNDED PRECEDING .. CURRENT ROW: las filas con la MISMA fecha
// (empates en el ORDER BY) comparten el mismo acumulado, que incluye a todas ellas.
function sumaAcumulada(particion) {
    const resultado = [];
    let i = 0, acumulado = 0;
    while (i < particion.length) {
        let j = i;
        while (j < particion.length && particion[j].fecha === particion[i].fecha) {
            acumulado += particion[j].monto;
            j++;
        }
        for (let k = i; k < j; k++) resultado.push(acumulado);
        i = j;
    }
    return resultado;
}

// AVG(monto) OVER (... ROWS BETWEEN 2 PRECEDING AND CURRENT ROW): media de la fila y las 2 anteriores
// (menos si todavía no hay tantas). Devuelve centavos redondeados.
function mediaMovil(particion, tamano = 3) {
    return particion.map((_, i) => {
        const desde = Math.max(0, i - (tamano - 1));
        let suma = 0;
        for (let j = desde; j <= i; j++) suma += particion[j].monto;
        return redondearMedioArriba(suma / (i - desde + 1));
    });
}

function solve() {
    const lineas = require('fs').readFileSync(0, 'utf-8')
        .split('\n').map(l => l.replace(/\r$/, '')).filter(l => l.trim() !== '');
    const N = parseInt(lineas[0], 10) || 0;
    const registros = [];

    for (let i = 1; i <= N && i < lineas.length; i++) {
        const [vendedor_id, fecha, monto] = lineas[i].trim().split(/\s+/);
        registros.push({
            vendedor_id: parseInt(vendedor_id, 10),
            fecha,
            monto: aCentavos(monto),
            index: i - 1 // desempate estable: a igual vendedor y fecha, se respeta el orden de entrada
        });
    }

    // ORDER BY vendedor_id, fecha (+ orden de entrada para desempatar)
    registros.sort((a, b) =>
        a.vendedor_id - b.vendedor_id ||
        (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0) ||
        a.index - b.index);

    // PARTITION BY vendedor_id
    const particiones = new Map();
    for (const r of registros) {
        if (!particiones.has(r.vendedor_id)) particiones.set(r.vendedor_id, []);
        particiones.get(r.vendedor_id).push(r);
    }

    const salida = [];
    for (const particion of particiones.values()) {
        const ranking = rowNumber(particion);
        const acumulada = sumaAcumulada(particion);
        const media = mediaMovil(particion, 3);
        particion.forEach((r, i) => {
            salida.push([r.vendedor_id, r.fecha, formatear(r.monto), ranking[i], formatear(acumulada[i]), formatear(media[i])].join(' '));
        });
    }
    if (salida.length) console.log(salida.join('\n'));
}

if (require.main === module) {
    solve();
}
