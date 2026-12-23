import random, sqlite3, subprocess, psycopg2
from decimal import Decimal, ROUND_HALF_UP
random.seed(21)
pg = psycopg2.connect(host="/tmp", user="postgres", dbname="postgres"); pg.autocommit=True
Q = """SELECT vendedor_id, fecha, monto, rn, suma, media FROM (
  SELECT vendedor_id, fecha, monto, idx,
    ROW_NUMBER() OVER (PARTITION BY vendedor_id ORDER BY fecha, idx) rn,
    SUM(monto)  OVER (PARTITION BY vendedor_id ORDER BY fecha) suma,
    AVG(monto)  OVER (PARTITION BY vendedor_id ORDER BY fecha, idx ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) media
  FROM ventas) t ORDER BY vendedor_id, fecha, idx"""
def f2(v): return str(Decimal(str(v)).quantize(Decimal("0.01"), ROUND_HALF_UP))
def esperado_pg(filas):
    c=pg.cursor(); c.execute("DROP TABLE IF EXISTS ventas"); c.execute("CREATE TABLE ventas(vendedor_id INT, fecha DATE, monto NUMERIC(12,2), idx INT)")
    c.executemany("INSERT INTO ventas VALUES(%s,%s,%s,%s)", [(v,f,m,i) for i,(v,f,m) in enumerate(filas)])
    c.execute(Q); return [f"{r[0]} {r[1]} {f2(r[2])} {r[3]} {f2(r[4])} {f2(r[5])}" for r in c.fetchall()]
def esperado_sqlite(filas):   # importes en centavos enteros: exacto
    con=sqlite3.connect(":memory:"); con.execute("CREATE TABLE ventas(vendedor_id INT, fecha TEXT, monto INT, idx INT)")
    con.executemany("INSERT INTO ventas VALUES(?,?,?,?)", [(v,f,round(m*100),i) for i,(v,f,m) in enumerate(filas)])
    rows=con.execute(Q.replace("AVG(monto)","AVG(monto*1.0)")).fetchall()
    cent=lambda x: str(Decimal(str(x/100)).quantize(Decimal("0.01"), ROUND_HALF_UP))
    out=[]
    for v,f,m,rn,s,a in rows:
        out.append(f"{v} {f} {cent(m)} {rn} {cent(s)} {str(Decimal(repr(a))/100).__class__ and str((Decimal(repr(a))/100).quantize(Decimal('0.01'), ROUND_HALF_UP))}")
    return out
def run(js, ent): return subprocess.run(["node", js], input=ent, capture_output=True, text=True).stdout.split("\n")[:-1]
fallos = {"corregido_pg":0, "corregido_sqlite":0}; N=250; con_empates=0
for _ in range(N):
    n = random.randint(1, 300); dias = random.choice([4, 10, 28])
    filas = [(random.randint(1, 6), "2026-01-%02d" % random.randint(1, dias), round(random.uniform(0, 500), 2)) for _ in range(n)]
    ent = f"{n}\n" + "\n".join(f"{v} {f} {m:.2f}" for v,f,m in filas) + "\n"
    con_empates += len({(v,f) for v,f,_ in filas}) < n
    epg = esperado_pg(filas); esq = esperado_sqlite(filas)
    if run("../ejercicios/ej04_funciones_de_ventana.js", ent) != epg: fallos["corregido_pg"] += 1
    if run("../ejercicios/ej04_funciones_de_ventana.js", ent) != esq: fallos["corregido_sqlite"] += 1
print(f"{N} escenarios ({con_empates} con vendedor+fecha repetidos). Escenarios que difieren del motor real:", fallos)
