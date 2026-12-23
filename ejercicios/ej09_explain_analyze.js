/*
 * EXPLAIN ANALYZE Interpretation Simulator
 * 
 * Entrada: Dos planes de ejecución simplificados en JSON.
 * Salida: Análisis de cada plan y comparación.
 *
 * Formato de entrada:
 * Línea 1: JSON string del plan 1
 * Línea 2: JSON string del plan 2
 *
 * Cada plan es un array de nodos con:
 * - operation: string
 * - estimated_cost: number
 * - actual_time: number
 * - estimated_rows: number
 * - actual_rows: number
 *
 * Ejemplo de nodo:
 * {"operation":"Seq Scan","estimated_cost":100.5,"actual_time":120.3,"estimated_rows":1000,"actual_rows":1500}
 *
 * Tu tarea es:
 * 1. Para cada plan, identificar la operación con mayor costo estimado.
 * 2. Detectar nodos con diferencia > 20% entre filas estimadas y reales.
 * 3. Comparar planes por tiempo real total (suma actual_time).
 * 4. Imprimir resultados según formato especificado.
 */

// Umbral de error de estimación: 20 % (se compara con enteros, sin dividir, para evitar errores de coma flotante)
const UMBRAL_PORCENTAJE = 20;

// Tolerancia para comparar tiempos: las sumas con decimales (0.1 + 0.2 !== 0.3) no deben dar falsas diferencias
const TOLERANCIA_TIEMPO = 1e-9;

// Convierte un valor a número; si falta o no es numérico, cuenta como 0 (un nodo incompleto no debe romper el análisis)
const numero = valor => (Number.isFinite(Number(valor)) ? Number(valor) : 0);

// Redondeo "half up" como el de SQL: toFixed(2) falla con casos como 1.005 por la coma flotante
function formatear(valor, decimales) {
    const factor = 10 ** decimales;
    return (Math.sign(valor) * Math.round(Math.abs(valor) * factor + 1e-7) / factor).toFixed(decimales);
}

// ¿La estimación de filas se desvía más del 20 % de lo estimado?  |est - real| / est > 20 %
function estimacionErronea(estimadas, reales) {
    if (estimadas === 0) return reales > 0;                          // se esperaban 0 filas y hubo filas
    return Math.abs(estimadas - reales) * 100 > UMBRAL_PORCENTAJE * estimadas;
}

// Diferencia porcentual respecto de las filas estimadas (si estimó 0, se usa 1 como base para poder mostrarla)
function diferenciaPorcentual(estimadas, reales) {
    return Math.abs(estimadas - reales) / (estimadas || 1) * 100;
}

function analizarPlan(plan, numeroPlan) {
    let nodoMasCostoso = null;
    let tiempoTotal = 0;
    const erroresEstimacion = [];

    for (const nodo of plan) {
        const costo = numero(nodo.estimated_cost);
        tiempoTotal += numero(nodo.actual_time);
        // Con costos iguales se conserva el primer nodo (comparación estricta)
        if (!nodoMasCostoso || costo > nodoMasCostoso.costo) {
            nodoMasCostoso = { operacion: nodo.operation, costo };
        }
        const estimadas = numero(nodo.estimated_rows);
        const reales = numero(nodo.actual_rows);
        if (estimacionErronea(estimadas, reales)) {
            erroresEstimacion.push({ operacion: nodo.operation, estimadas, reales });
        }
    }
    return { numeroPlan, nodoMasCostoso, tiempoTotal, erroresEstimacion };
}

function imprimirAnalisis(analisis) {
    console.log(`Plan ${analisis.numeroPlan}:`);
    if (!analisis.nodoMasCostoso) {
        console.log('El plan no tiene operaciones.');
    } else {
        console.log(`Operación con mayor costo estimado: ${analisis.nodoMasCostoso.operacion} (Costo: ${formatear(analisis.nodoMasCostoso.costo, 2)})`);
        if (analisis.erroresEstimacion.length > 0) {
            console.log(`Nodos con estimación errónea (>20% diferencia filas):`);
            for (const n of analisis.erroresEstimacion) {
                console.log(`- ${n.operacion}: estimado=${n.estimadas}, real=${n.reales}, diferencia=${formatear(diferenciaPorcentual(n.estimadas, n.reales), 1)}%`);
            }
        } else {
            console.log(`No se detectaron estimaciones erróneas significativas.`);
        }
    }
    console.log(`Tiempo real total: ${formatear(analisis.tiempoTotal, 2)} ms`);
    console.log('');
}

function compararPlanes(a1, a2) {
    const diferencia = a1.tiempoTotal - a2.tiempoTotal;
    if (Math.abs(diferencia) <= TOLERANCIA_TIEMPO) return `Ambos planes tienen tiempos reales totales iguales.`;
    return diferencia < 0
        ? `El Plan 1 es más eficiente (menor tiempo real total).`
        : `El Plan 2 es más eficiente (menor tiempo real total).`;
}

function solve() {
    // Se ignoran líneas en blanco y los \r de Windows
    const input = require('fs').readFileSync(0, 'utf-8')
        .split('\n').map(l => l.trim()).filter(l => l !== '');

    const leerPlan = texto => {
        if (texto === undefined) return [];                          // falta el plan: se trata como plan vacío
        const plan = JSON.parse(texto);
        return Array.isArray(plan) ? plan : [];
    };

    const analisis1 = analizarPlan(leerPlan(input[0]), 1);
    const analisis2 = analizarPlan(leerPlan(input[1]), 2);

    imprimirAnalisis(analisis1);
    imprimirAnalisis(analisis2);
    console.log(compararPlanes(analisis1, analisis2));
}

if (require.main === module) {
    solve();
}
