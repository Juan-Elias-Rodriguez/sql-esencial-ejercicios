/*
Simulación de operaciones DML (INSERT, UPDATE, DELETE) y control de errores con transacciones.

Entrada:
- La primera línea contiene un entero N, número de registros iniciales.
- Las siguientes N líneas contienen registros con formato: id nombre edad
- Luego, un entero M, número de operaciones a realizar.
- Las siguientes M líneas describen operaciones:
  - INSERT id nombre edad
  - UPDATE id nuevo_nombre nueva_edad
  - DELETE id

Salida:
- Después de aplicar todas las operaciones (o revertir en caso de error), imprimir los registros finales ordenados por id.

Restricciones:
- id es entero único.
- edad es entero.
- nombre es cadena sin espacios.

Nota:
- Si alguna operación falla (por ejemplo, UPDATE o DELETE sobre id inexistente), se debe revertir toda la transacción y mostrar "ERROR".
*/

// Error propio: cualquier operación inválida lo lanza y la transacción hace ROLLBACK.
class ErrorTransaccion extends Error {}

// Convierte un texto en entero; si no es un entero válido, la operación falla (como un error de tipo en SQL).
function entero(texto) {
    const n = Number(texto);
    if (texto === undefined || texto === '' || !Number.isInteger(n)) throw new ErrorTransaccion('entero inválido');
    return n;
}

// Tabla simulada con las tres operaciones DML. Cada una lanza error si viola una regla.
class Tabla {
    constructor() { this.filas = new Map(); }               // id -> { nombre, edad }

    insert(id, nombre, edad) {
        if (this.filas.has(id)) throw new ErrorTransaccion('id duplicado');          // violación de PRIMARY KEY
        this.filas.set(id, { nombre, edad });
    }
    update(id, nombre, edad) {
        if (!this.filas.has(id)) throw new ErrorTransaccion('id inexistente');       // 0 filas afectadas = error en este ejercicio
        this.filas.set(id, { nombre, edad });
    }
    delete(id) {
        if (!this.filas.has(id)) throw new ErrorTransaccion('id inexistente');
        this.filas.delete(id);
    }
    // Copia del estado actual (punto de restauración para el ROLLBACK).
    copiar() {
        const t = new Tabla();
        for (const [id, f] of this.filas) t.filas.set(id, { ...f });
        return t;
    }
}

// Ejecuta una operación ya separada en partes.
function ejecutarOperacion(tabla, partes) {
    const op = partes[0].toUpperCase();
    if (op === 'INSERT' && partes.length === 4) return tabla.insert(entero(partes[1]), partes[2], entero(partes[3]));
    if (op === 'UPDATE' && partes.length === 4) return tabla.update(entero(partes[1]), partes[2], entero(partes[3]));
    if (op === 'DELETE' && partes.length === 2) return tabla.delete(entero(partes[1]));
    throw new ErrorTransaccion('operación desconocida o mal formada');
}

function solve() {
    // Se aceptan líneas con \r (Windows), espacios dobles y líneas en blanco.
    const input = require('fs').readFileSync(0, 'utf-8')
        .split('\n').map(l => l.trim()).filter(l => l !== '');

    let line = 0;
    const N = parseInt(input[line++]) || 0;

    // Tabla inicial (estado confirmado)
    const table = new Tabla();
    let error = false;

    for (let i = 0; i < N; i++) {
        const [idStr, nombre, edadStr] = input[line++].split(/\s+/);
        try {
            table.insert(entero(idStr), nombre, entero(edadStr));
        } catch (e) {
            if (!(e instanceof ErrorTransaccion)) throw e;
            error = true;
        }
    }

    const M = parseInt(input[line++]) || 0;

    // BEGIN: se trabaja sobre una copia; el estado original queda intacto hasta el COMMIT
    const transactionTable = table.copiar();

    for (let i = 0; i < M && !error; i++) {
        try {
            ejecutarOperacion(transactionTable, input[line++].split(/\s+/));
        } catch (e) {
            if (!(e instanceof ErrorTransaccion)) throw e;
            error = true;               // ROLLBACK: se descarta transactionTable y se corta
        }
    }

    if (error) {
        console.log('ERROR');
    } else {
        // COMMIT: imprimir estado final ordenado por id
        const finalRecords = Array.from(transactionTable.filas.entries()).sort((a, b) => a[0] - b[0]);
        for (const [id, { nombre, edad }] of finalRecords) {
            console.log(`${id} ${nombre} ${edad}`);
        }
    }
}

if (require.main === module) {
    solve();
}
