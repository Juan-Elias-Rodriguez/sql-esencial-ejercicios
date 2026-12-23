/*
Simulación básica de transacciones concurrentes en memoria.
Implementa las funciones para manejar transacciones y niveles de aislamiento.
Entrada y salida por stdin/stdout.

Entrada:  T, luego T bloques: "<nivel> <n_operaciones>" seguido de sus n operaciones
          (BEGIN, READ key, WRITE key value, COMMIT, ROLLBACK).
Niveles:  READ_UNCOMMITTED, READ_COMMITTED, REPEATABLE_READ, SERIALIZABLE.
Salida:   una línea por transacción (en el orden de entrada): "OK" si termina sin anomalías, o el/los
          tipos de anomalía detectados separados por coma, o "ERROR" si la secuencia de operaciones es inválida.

Modelo de concurrencia: las T transacciones empiezan "a la vez" y sus operaciones se intercalan en rondas
(round-robin): primero la operación 1 de cada transacción, luego la 2 de cada una, etc. Así el resultado es
determinista y se pueden mostrar las anomalías que dependen de la concurrencia.

Reglas por nivel:
  READ_UNCOMMITTED : una lectura puede ver escrituras aún no confirmadas de otras transacciones -> DIRTY_READ.
  READ_COMMITTED   : solo ve datos confirmados, pero cada lectura ve lo último confirmado -> NON_REPEATABLE_READ,
                     y puede pisar cambios ajenos que no vio -> LOST_UPDATE.
  REPEATABLE_READ  : lee siempre de la "foto" tomada en BEGIN. Si otra transacción confirmó un cambio sobre una
                     clave que esta quiere escribir, aborta al COMMIT -> WRITE_CONFLICT (primero en confirmar gana).
  SERIALIZABLE     : lo de REPEATABLE_READ, y además aborta si una transacción que escribe leyó una clave que otra
                     confirmó después de su BEGIN -> SERIALIZATION_FAILURE (aproximación simple, evita write skew).
No se simulan bloqueos ni lecturas de rangos (por eso no hay PHANTOM_READ).
LOST_UPDATE solo se marca si la transacción LEYÓ la clave antes de escribirla (leer-modificar-escribir);
una escritura "ciega" (sin lectura previa) es una simple sobrescritura y no cuenta como anomalía.
*/

const NIVELES = ['READ_UNCOMMITTED', 'READ_COMMITTED', 'REPEATABLE_READ', 'SERIALIZABLE'];

// Secuencia de operaciones inválida (falta BEGIN, doble COMMIT, operación desconocida, etc.)
class ErrorSecuencia extends Error {}

// ---------- Base de datos compartida ----------
class Motor {
    constructor() {
        this.confirmado = new Map();   // clave -> valor confirmado
        this.version = new Map();      // clave -> número de COMMIT que la modificó por última vez
        this.seq = 0;                  // contador de commits
        this.pendientes = new Map();   // clave -> escrituras no confirmadas [{ tx, valor }] (para READ_UNCOMMITTED)
    }
    registrarEscritura(tx, clave, valor) {
        const lista = (this.pendientes.get(clave) || []).filter(e => e.tx !== tx);
        lista.push({ tx, valor });
        this.pendientes.set(clave, lista);
    }
    descartarEscrituras(tx) {
        for (const [clave, lista] of this.pendientes) {
            const resto = lista.filter(e => e.tx !== tx);
            if (resto.length) this.pendientes.set(clave, resto); else this.pendientes.delete(clave);
        }
    }
    confirmar(tx) {
        this.seq++;
        for (const [clave, valor] of tx.escrituras) {
            this.confirmado.set(clave, valor);
            this.version.set(clave, this.seq);
        }
        this.descartarEscrituras(tx);
    }
    versionDe(clave) { return this.version.get(clave) || 0; }
}

// ---------- Una transacción ----------
class Transaccion {
    constructor(id, nivel, operaciones) {
        this.id = id;
        this.nivel = nivel;
        this.operaciones = operaciones;
        this.pos = 0;                      // próxima operación a ejecutar
        this.estado = 'sin_iniciar';       // sin_iniciar | activa | terminada
        this.error = false;
        this.anomalias = [];               // etiquetas en orden de aparición (sin repetir)
        this.escrituras = new Map();       // escrituras propias aún no confirmadas
        this.lecturas = new Map();         // primera lectura de cada clave: { valor, seq }
        this.foto = null;                  // copia de lo confirmado en BEGIN (REPEATABLE_READ / SERIALIZABLE)
        this.seqInicio = 0;
        this.lecturasHechas = [];          // valores leídos, en orden (útil para pruebas)
    }
    marcar(etiqueta) { if (!this.anomalias.includes(etiqueta)) this.anomalias.push(etiqueta); }
    get usaFoto() { return this.nivel === 'REPEATABLE_READ' || this.nivel === 'SERIALIZABLE'; }
}

// ---------- Operaciones ----------
function leer(motor, tx, clave) {
    if (tx.escrituras.has(clave)) return tx.escrituras.get(clave);            // siempre se ve lo propio
    if (tx.usaFoto) return tx.foto.has(clave) ? tx.foto.get(clave) : null;     // foto del BEGIN
    if (tx.nivel === 'READ_UNCOMMITTED') {
        const ajenas = (motor.pendientes.get(clave) || []).filter(e => e.tx !== tx);
        if (ajenas.length) {
            tx.marcar('DIRTY_READ');                                           // dato sin confirmar de otra transacción
            return ajenas[ajenas.length - 1].valor;
        }
    }
    return motor.confirmado.has(clave) ? motor.confirmado.get(clave) : null;   // READ_COMMITTED: lo último confirmado
}

function ejecutarLectura(motor, tx, clave) {
    const valor = leer(motor, tx, clave);
    tx.lecturasHechas.push(valor);
    if (!tx.escrituras.has(clave)) {
        const previa = tx.lecturas.get(clave);
        if (previa === undefined) tx.lecturas.set(clave, { valor, seq: motor.seq });
        else if (previa.valor !== valor) tx.marcar('NON_REPEATABLE_READ');
    }
}

function ejecutarCommit(motor, tx) {
    let abortar = null;
    for (const clave of tx.escrituras.keys()) {
        if (tx.usaFoto && motor.versionDe(clave) > tx.seqInicio) abortar = 'WRITE_CONFLICT';
        const lectura = tx.lecturas.get(clave);
        if (!tx.usaFoto && lectura && motor.versionDe(clave) > lectura.seq) tx.marcar('LOST_UPDATE');
    }
    if (!abortar && tx.nivel === 'SERIALIZABLE' && tx.escrituras.size > 0) {
        for (const clave of tx.lecturas.keys()) {
            if (motor.versionDe(clave) > tx.seqInicio) abortar = 'SERIALIZATION_FAILURE';
        }
    }
    if (abortar) {
        tx.marcar(abortar);
        motor.descartarEscrituras(tx);     // la transacción se revierte
    } else {
        motor.confirmar(tx);
    }
    tx.estado = 'terminada';
}

function ejecutarOperacion(motor, tx) {
    const partes = tx.operaciones[tx.pos++].split(/\s+/);
    const op = partes[0].toUpperCase();

    if (op === 'BEGIN' && partes.length === 1) {
        if (tx.estado !== 'sin_iniciar') throw new ErrorSecuencia('BEGIN repetido');
        tx.estado = 'activa';
        tx.seqInicio = motor.seq;
        if (tx.usaFoto) tx.foto = new Map(motor.confirmado);
        return;
    }
    if (tx.estado !== 'activa') throw new ErrorSecuencia('operación fuera de una transacción activa');

    if (op === 'READ' && partes.length === 2) return ejecutarLectura(motor, tx, partes[1]);
    if (op === 'WRITE' && partes.length === 3) {
        tx.escrituras.set(partes[1], partes[2]);
        motor.registrarEscritura(tx, partes[1], partes[2]);
        return;
    }
    if (op === 'COMMIT' && partes.length === 1) return ejecutarCommit(motor, tx);
    if (op === 'ROLLBACK' && partes.length === 1) {
        motor.descartarEscrituras(tx);
        tx.estado = 'terminada';
        return;
    }
    throw new ErrorSecuencia('operación desconocida o mal formada');
}

// ---------- Simulación: operaciones intercaladas en rondas ----------
function simular(descripciones) {
    const motor = new Motor();
    const transacciones = descripciones.map((d, i) => new Transaccion(i, d.nivel, d.operaciones));

    for (const tx of transacciones) {
        if (!NIVELES.includes(tx.nivel)) { tx.error = true; tx.estado = 'terminada'; }
    }

    let hayTrabajo = true;
    while (hayTrabajo) {
        hayTrabajo = false;
        for (const tx of transacciones) {
            if (tx.estado === 'terminada' || tx.pos >= tx.operaciones.length) continue;
            hayTrabajo = true;
            try {
                ejecutarOperacion(motor, tx);
            } catch (e) {
                if (!(e instanceof ErrorSecuencia)) throw e;
                tx.error = true;
                tx.estado = 'terminada';
                motor.descartarEscrituras(tx);
            }
        }
    }

    // Es inválida la transacción que nunca llegó a COMMIT/ROLLBACK (o sin BEGIN), o que tiene operaciones después de terminar.
    for (const tx of transacciones) {
        if (tx.estado !== 'terminada') { tx.error = true; motor.descartarEscrituras(tx); }
        else if (tx.pos < tx.operaciones.length) tx.error = true;
    }

    return transacciones.map(tx => ({
        resultado: tx.error ? 'ERROR' : (tx.anomalias.length ? tx.anomalias.join(',') : 'OK'),
        lecturas: tx.lecturasHechas
    }));
}

function solve() {
    const input = require('fs').readFileSync(0, 'utf-8')
        .split('\n').map(l => l.trim()).filter(l => l !== '');

    // Parse input
    const T = parseInt(input[0]) || 0;
    let lineIndex = 1;
    const descripciones = [];

    for (let i = 0; i < T; i++) {
        const cabecera = input[lineIndex++];
        if (cabecera === undefined) {                       // faltan líneas: la transacción queda vacía -> ERROR
            descripciones.push({ nivel: '', operaciones: [] });
            continue;
        }
        const [nivelTexto, opsCountStr] = cabecera.split(/\s+/);
        const opsCount = parseInt(opsCountStr) || 0;
        const operaciones = input.slice(lineIndex, lineIndex + opsCount);
        lineIndex += opsCount;
        descripciones.push({ nivel: nivelTexto.toUpperCase().replace(/-/g, '_'), operaciones });
    }

    for (const r of simular(descripciones)) console.log(r.resultado);
}

if (require.main === module) {
    solve();
}

module.exports = { simular };
