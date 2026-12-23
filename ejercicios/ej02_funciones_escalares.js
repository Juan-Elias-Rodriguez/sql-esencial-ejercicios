/**
 * Simula funciones escalares comunes en SQL para diferentes SGBD.
 * Lee múltiples comandos desde stdin y procesa cada uno.
 *
 * Formato de entrada:
 * <SGBD> <FUNCION> <ARGUMENTOS>
 *
 * Ejemplo:
 * MySQL LENGTH "Hola Mundo"
 * SQLServer LEN "Hola Mundo"
 * PostgreSQL YEAR 2023-05-15
 *
 * Salida:
 * Resultado de cada función en orden.
 */

const SGBD = { mysql: 'MySQL', postgresql: 'PostgreSQL', sqlserver: 'SQLServer' };

// Divide "arg1 'arg 2' 3" respetando comillas simples o dobles.
function tokenizar(texto) {
    const tokens = [];
    const re = /"([^"]*)"|'([^']*)'|([^\s,]+)/g;
    let m;
    while ((m = re.exec(texto)) !== null) tokens.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]);
    return tokens;
}

function numero(valor, nombreFuncion) {
    const n = Number(valor);
    if (valor === undefined || valor === '' || Number.isNaN(n)) throw new Error(`${nombreFuncion}: argumento numérico inválido`);
    return n;
}

function fecha(valor, nombreFuncion) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor || '');
    if (!m) throw new Error(`${nombreFuncion}: fecha inválida (se espera AAAA-MM-DD)`);
    const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const d = new Date(Date.UTC(anio, mes - 1, dia));
    if (d.getUTCFullYear() !== anio || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) {
        throw new Error(`${nombreFuncion}: fecha inexistente`);
    }
    return { anio, mes, dia };
}

// Redondeo "half away from zero" como hacen los motores SQL (Math.round redondea -2.5 a -2).
function redondear(x, decimales = 0) {
    const f = 10 ** decimales;
    const r = Math.sign(x) * Math.round(Math.abs(x) * f + Number.EPSILON * Math.abs(x) * f) / f;
    return Object.is(r, -0) ? 0 : r;
}

// Funciones por dialecto. Cada una recibe los argumentos ya separados.
const comunes = {
    UPPER: a => a[0].toUpperCase(),
    LOWER: a => a[0].toLowerCase(),
    LTRIM: a => a[0].replace(/^ +/, ''),
    RTRIM: a => a[0].replace(/ +$/, ''),
    TRIM: a => a[0].replace(/^ +| +$/g, ''),
    REPLACE: a => a[0].split(a[1]).join(a[2]),
    REVERSE: a => [...a[0]].reverse().join(''),
    CONCAT: a => a.join(''),
    LEFT: a => [...a[0]].slice(0, Math.max(0, numero(a[1], 'LEFT'))).join(''),
    RIGHT: a => { const n = Math.max(0, numero(a[1], 'RIGHT')); return n === 0 ? '' : [...a[0]].slice(-n).join(''); },
    SUBSTRING: a => subcadena(a),
    ABS: a => Math.abs(numero(a[0], 'ABS')),
    CEILING: a => Math.ceil(numero(a[0], 'CEILING')),
    CEIL: a => Math.ceil(numero(a[0], 'CEIL')),
    FLOOR: a => Math.floor(numero(a[0], 'FLOOR')),
    ROUND: a => redondear(numero(a[0], 'ROUND'), a[1] === undefined ? 0 : numero(a[1], 'ROUND')),
    POWER: a => numero(a[0], 'POWER') ** numero(a[1], 'POWER'),
    SQRT: a => { const n = numero(a[0], 'SQRT'); if (n < 0) throw new Error('SQRT: argumento negativo'); return Math.sqrt(n); },
    YEAR: a => fecha(a[0], 'YEAR').anio,
    MONTH: a => fecha(a[0], 'MONTH').mes,
    DAY: a => fecha(a[0], 'DAY').dia,
};

// SUBSTRING(texto, inicio[, largo]) con inicio basado en 1, como SQL.
function subcadena(a) {
    const chars = [...a[0]];
    const inicio = numero(a[1], 'SUBSTRING');
    const largo = a[2] === undefined ? undefined : numero(a[2], 'SUBSTRING');
    if (largo !== undefined && largo < 0) throw new Error('SUBSTRING: largo negativo');
    const desde = inicio - 1;                       // posiciones <= 0 consumen parte del largo
    const hasta = largo === undefined ? chars.length : desde + largo;
    return chars.slice(Math.max(0, desde), Math.max(0, hasta)).join('');
}

const porSgbd = {
    MySQL: {
        ...comunes,
        LENGTH: a => Buffer.byteLength(a[0], 'utf8'),       // MySQL: LENGTH cuenta BYTES
        CHAR_LENGTH: a => [...a[0]].length,
        CHARACTER_LENGTH: a => [...a[0]].length,
        SUBSTR: a => subcadena(a),
        MOD: a => numero(a[0], 'MOD') % numero(a[1], 'MOD'),
        CEILING: comunes.CEILING, CEIL: comunes.CEIL,
    },
    PostgreSQL: {
        ...comunes,
        LENGTH: a => [...a[0]].length,                      // PostgreSQL: LENGTH cuenta CARACTERES
        CHAR_LENGTH: a => [...a[0]].length,
        CHARACTER_LENGTH: a => [...a[0]].length,
        SUBSTR: a => subcadena(a),
        MOD: a => numero(a[0], 'MOD') % numero(a[1], 'MOD'),
    },
    SQLServer: {
        ...comunes,
        LEN: a => [...a[0].replace(/ +$/, '')].length,      // SQL Server: LEN ignora espacios finales
        DATALENGTH: a => Buffer.byteLength(a[0], 'utf8'),   // para varchar: bytes
        CEIL: undefined,                                    // SQL Server solo tiene CEILING
    },
};

function processCommand(command) {
    const linea = command.replace(/\r$/, '').trim();
    if (linea === '') return '';
    const partes = /^(\S+)\s+(\S+)\s*(.*)$/.exec(linea);
    if (!partes) return `Error: comando inválido`;
    const sgbd = SGBD[partes[1].toLowerCase()];
    if (!sgbd) return `Error: SGBD no soportado: ${partes[1]}`;
    const nombre = partes[2].toUpperCase();
    const funcion = porSgbd[sgbd][nombre];
    if (typeof funcion !== 'function') return `Error: función ${nombre} no soportada en ${sgbd}`;
    try {
        const args = tokenizar(partes[3]);
        if (args.length === 0) return `Error: ${nombre} requiere argumentos`;
        return String(funcion(args));
    } catch (e) {
        return `Error: ${e.message}`;
    }
}

function solve() {
    const input = require('fs').readFileSync(0, 'utf-8').split('\n').filter(l => l.trim() !== '');
    for (const line of input) {
        console.log(processCommand(line));
    }
}

if (require.main === module) {
    solve();
}

module.exports = { processCommand };
