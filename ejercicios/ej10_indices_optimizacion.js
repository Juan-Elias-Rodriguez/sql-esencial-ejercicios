/*
Ejercicio: Simulación de optimización de consultas SQL mediante índices y reescrituras.

Entrada:
- Número de consultas a optimizar.
- Para cada consulta: tipo de consulta (join o agregación), tablas involucradas, columnas para índices.
- SGBD objetivo: MySQL, PostgreSQL o SQL Server.

Salida:
- Tiempo estimado antes y después de optimización.
- Consulta reescrita optimizada.
- Comparación de sintaxis específica del SGBD.

Nota: Este ejercicio simula el impacto de índices y optimizaciones para fines didácticos.
*/

// Reducción por cada columna del índice y tope, en porcentaje (enteros: evitan errores de coma flotante)
const REDUCCION_POR_COLUMNA = 20;
const REDUCCION_MAXIMA = 60;

// Normaliza un texto: minúsculas, sin tildes ni espacios ("agregación" -> "agregacion", "SQL Server" -> "sqlserver")
const normalizar = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s_-]+/g, '');

// Identifica el SGBD aunque venga como "SQLServer", "SQL Server", "sqlserver", "postgres"...
function identificarSgbd(texto) {
    const t = normalizar(texto);
    if (t === 'mysql') return 'mysql';
    if (t === 'postgresql' || t === 'postgres') return 'postgresql';
    if (t === 'sqlserver' || t === 'mssql') return 'sqlserver';
    return null;
}

// Identifica el tipo de consulta
function identificarTipo(texto) {
    const t = normalizar(texto);
    if (t === 'join') return 'join';
    if (t === 'agregacion' || t === 'agregation' || t === 'aggregation') return 'agregacion';
    return null;
}

function solve() {
    // Se ignoran líneas en blanco y los \r de Windows
    const input = require('fs').readFileSync(0, 'utf-8')
        .split('\n').map(l => l.trim()).filter(l => l !== '');
    const n = parseInt(input[0]) || 0;

    // Función para simular tiempo base según tipo de consulta
    function tiempoBase(tipo) {
        if (tipo === 'join') return 1000; // ms
        if (tipo === 'agregacion') return 800; // ms
        return 1200;
    }

    // Función para simular reducción de tiempo por índice compuesto
    function aplicarIndice(tiempo, numColumnas) {
        // Cada columna en índice reduce tiempo un 20%, hasta 60%. Una cantidad inválida o negativa cuenta como 0 columnas.
        const columnas = Number.isInteger(numColumnas) && numColumnas > 0 ? numColumnas : 0;
        const reduccion = Math.min(columnas * REDUCCION_POR_COLUMNA, REDUCCION_MAXIMA);
        return Math.round(tiempo * (100 - reduccion) / 100);
    }

    // Función para reescribir consulta según tipo
    function reescribirConsulta(tipo, sgbd) {
        if (tipo === 'join') {
            // SQL Server no tiene LIMIT: usa TOP. MySQL y PostgreSQL usan LIMIT.
            if (sgbd === 'sqlserver') {
                return 'SELECT TOP 100 * FROM tabla1 INNER JOIN tabla2 ON tabla1.id = tabla2.id';
            }
            return 'SELECT * FROM tabla1 JOIN tabla2 ON tabla1.id = tabla2.id LIMIT 100';
        } else if (tipo === 'agregacion') {
            // Uso de funciones agregadas con sintaxis estándar (igual en los tres motores)
            return 'SELECT columna, COUNT(*) FROM tabla GROUP BY columna';
        }
        return 'No hay reescritura disponible para este tipo de consulta.';
    }

    // Función para mostrar diferencias sintácticas
    function diferenciasSintaxis(sgbd) {
        if (sgbd === 'mysql' || sgbd === 'postgresql') {
            return 'Usan LIMIT para limitar resultados.';
        } else if (sgbd === 'sqlserver') {
            return 'Usa TOP para limitar resultados.';
        }
        return 'SGBD no reconocido.';
    }

    let lineIndex = 1;
    for (let i = 0; i < n && lineIndex < input.length; i++) {
        // Formato: tipoConsulta sgbd numColumnasIndice  (el SGBD puede tener un espacio: "SQL Server")
        const partes = input[lineIndex++].split(/\s+/);
        const tipoConsulta = identificarTipo(partes[0] || '');
        // El número de columnas es el último dato; el SGBD es lo que queda en el medio (puede ser "SQL Server")
        const resto = partes.slice(1);
        let numColumnasIndice = NaN;
        let sgbdTexto = resto.join(' ');
        if (resto.length > 1 && /^-?\d+$/.test(resto[resto.length - 1])) {
            numColumnasIndice = parseInt(resto[resto.length - 1], 10);
            sgbdTexto = resto.slice(0, -1).join(' ');
        } else if (resto.length > 1 && !identificarSgbd(sgbdTexto)) {
            sgbdTexto = resto.slice(0, -1).join(' ');            // último dato inválido (ej. "abc"): cuenta como 0 columnas
        }
        const sgbd = identificarSgbd(sgbdTexto);

        const tiempoAntes = tiempoBase(tipoConsulta);
        const tiempoDespues = aplicarIndice(tiempoAntes, numColumnasIndice);
        const consultaOpt = reescribirConsulta(tipoConsulta, sgbd);
        const diffSintaxis = diferenciasSintaxis(sgbd);

        console.log(`Consulta ${i + 1}:`);
        console.log(`Tiempo antes de optimización: ${tiempoAntes} ms`);
        console.log(`Tiempo después de optimización: ${tiempoDespues} ms`);
        console.log(`Consulta optimizada: ${consultaOpt}`);
        console.log(`Diferencias sintácticas en ${sgbdTexto}: ${diffSintaxis}`);   // se muestra el nombre tal como vino en la entrada
        if (i < n - 1) console.log('');
    }
}

if (require.main === module) {
    solve();
}
