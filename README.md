# SQL Esencial: ejercicios de código

Ejercicios del workshop **SQL Esencial: Domina la Sintaxis y Manipula Datos como un Profesional** (Coderhouse, certificado del 23 de diciembre de 2026).

Cada ejercicio de la plataforma pedía **completar o corregir un programa en JavaScript (Node.js)** que simula un concepto de SQL: lee la entrada por `stdin` y escribe el resultado por `stdout`. Acá están las versiones finales, ordenadas por módulo, y los scripts con los que verifiqué que se comportan como un motor SQL real.

## Ejercicios

| # | Tema | Archivo | Nota de la plataforma |
|---|------|---------|:--:|
| 1 | Filtrado, ordenamiento y paginación (`WHERE`, `ORDER BY`, `LIMIT/OFFSET`) | `ejercicios/ej01_filtrado_ordenamiento_paginacion.js` | 92 |
| 2 | Funciones escalares y diferencias entre MySQL, PostgreSQL y SQL Server | `ejercicios/ej02_funciones_escalares.js` | 97 |
| 3 | Agregación: `GROUP BY`, `HAVING` y manejo de `NULL` | `ejercicios/ej03_agregacion_group_by_having.js` | 97 |
| 4 | Funciones de ventana: `ROW_NUMBER`, `SUM() OVER`, media móvil | `ejercicios/ej04_funciones_de_ventana.js` | 97 |
| 5 | `INNER`, `LEFT`, `RIGHT`, `FULL` y `CROSS JOIN` | `ejercicios/ej05_joins.js` | 100 |
| 6 | Subconsultas (correlacionada y no correlacionada), CTE y vistas | `ejercicios/ej06_subconsultas_cte_vistas.js` | 88 |
| 7 | `INSERT`, `UPDATE`, `DELETE` y transacciones con `ROLLBACK` | `ejercicios/ej07_dml_transacciones.js` | 98 |
| 8 | Niveles de aislamiento y anomalías de concurrencia | `ejercicios/ej08_aislamiento_transacciones.js` | 93 |
| 9 | Interpretación de `EXPLAIN ANALYZE` (estimado vs. real) | `ejercicios/ej09_explain_analyze.js` | 96 |
| 10 | Índices y reescritura de consultas según el SGBD | `ejercicios/ej10_indices_optimizacion.js` | 98 |

Promedio de las notas de la plataforma: **95,6**.

## Cómo ejecutar un ejercicio

Se necesita Node.js. Cada programa lee de la entrada estándar:

```bash
printf '2\nREAD_COMMITTED 4\nBEGIN\nREAD x\nREAD x\nCOMMIT\nREAD_COMMITTED 3\nBEGIN\nWRITE x 1\nCOMMIT\n' | node ejercicios/ej08_aislamiento_transacciones.js
```

El formato de entrada de cada uno está en el comentario del encabezado del archivo, junto con el SQL equivalente.

## Cómo verifiqué cada ejercicio

Además de la plantilla del curso, comparé cada solución con **motores reales** usando datos aleatorios, línea por línea:

- **PostgreSQL 16**, **MariaDB** (compatible con MySQL) y **SQLite** como referencia para los resultados de SQL (filtros, agregaciones, ventanas, JOINs, subconsultas, CTE y vistas, DML).
- Para el aislamiento (ej. 8), PostgreSQL con varias conexiones y operaciones intercaladas, en `READ COMMITTED` y `REPEATABLE READ`.
- Para el ej. 9, una referencia con aritmética decimal exacta (`Decimal`).

| Ejercicio | Verificación | Resultado |
|-----------|--------------|-----------|
| 1 | 12 pruebas unitarias | todas OK |
| 3 | 200 escenarios contra PostgreSQL | idénticos |
| 4 | 250 escenarios contra PostgreSQL y SQLite | 0 diferencias |
| 5 | 300 escenarios contra SQLite | 0 diferencias |
| 6 | 300 escenarios contra SQLite | 0 diferencias |
| 7 | 400 escenarios contra transacciones de SQLite | 0 diferencias |
| 8 | 296 escenarios contra PostgreSQL | 0 diferencias |
| 9 | 400 escenarios contra referencia `Decimal` | 0 diferencias |

Los ejercicios 2 y 10 se verificaron con `motores.py` (funciones escalares contra PostgreSQL y MariaDB) y probando las consultas reescritas en PostgreSQL y SQLite.

Los scripts están en `pruebas/`. Son de uso local: asumen un PostgreSQL con socket en `/tmp` y, para `motores.py`, un MariaDB local. Necesitan `psycopg2` (y `mysql-connector-python` para `motores.py`).

```bash
cd pruebas
node prueba_ej1.js
python3 dif5.py
```

## Límites

- **SQL Server** no se pudo probar localmente: lo que depende de su sintaxis (`TOP`, `LEN`, `CEILING`) está basado en la documentación, no ejecutado.
- **Aislamiento (ej. 8):** `READ UNCOMMITTED` y `SERIALIZABLE` se probaron a mano; PostgreSQL trata el primero como `READ COMMITTED` y su `SERIALIZABLE` usa una técnica más fina que la regla simple que simulo. No se simulan bloqueos ni lecturas de rangos.
- **Ej. 10:** los tiempos y porcentajes son fijos del enunciado (simulación didáctica, no mediciones).
- Las consignas no mostraban siempre el formato de salida exacto; donde fue necesario elegí el más natural y lo dejé documentado en el encabezado.

## Uso de inteligencia artificial

Trabajé con Claude (Anthropic) como asistente. Lo usé para revisar el código de la plantilla, proponer correcciones y escribir los scripts de verificación contra motores reales. Las soluciones las ejecuté en el editor de la plataforma antes de entregarlas y las notas son las que otorgó la plataforma. Lo dejo explícito por transparencia.

## Autor

Juan Elías Rodríguez · [LinkedIn](https://www.linkedin.com/in/juan-elias-rodriguez-in) · [GitHub](https://github.com/Juan-Elias-Rodriguez)
