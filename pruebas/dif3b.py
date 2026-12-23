import random, sqlite3, subprocess, psycopg2
from decimal import Decimal, ROUND_HALF_UP
random.seed(11)
pg = psycopg2.connect(host="/tmp", user="postgres", dbname="postgres"); pg.autocommit=True
cats=["Libros","Ropa","Tech","Hogar","Juguetes"]
q2=lambda v: str(Decimal(v).quantize(Decimal("0.01"), ROUND_HALF_UP))
mal=0; N=200
for _ in range(N):
    n=random.randint(1,400)
    filas=[(i,random.randint(1,25),random.choice(cats),random.randint(1,9),round(random.uniform(1,90),2)) for i in range(1,n+1)]
    ent=f"{n}\n"+"\n".join(" ".join(map(str,f)) for f in filas)+"\n"
    out=subprocess.run(["node","../ejercicios/ej03_agregacion_group_by_having.js"],input=ent,capture_output=True,text=True).stdout.split("\n")
    c=pg.cursor(); c.execute("DROP TABLE IF EXISTS ventas"); c.execute("CREATE TABLE ventas(id_venta INT, producto_id INT, categoria TEXT, cantidad INT, precio_unitario NUMERIC(10,2))")
    c.executemany("INSERT INTO ventas VALUES(%s,%s,%s,%s,%s)",filas)
    c.execute("SELECT categoria,COUNT(*),SUM(cantidad),SUM(cantidad*precio_unitario),AVG(precio_unitario),MIN(precio_unitario),MAX(precio_unitario) FROM ventas GROUP BY categoria ORDER BY categoria")
    e1=[" | ".join([r[0],str(r[1]),str(r[2]),q2(r[3]),q2(r[4]),q2(r[5]),q2(r[6])]) for r in c.fetchall()]
    c.execute("SELECT categoria,SUM(cantidad*precio_unitario) t FROM ventas GROUP BY categoria HAVING SUM(cantidad*precio_unitario)>100 ORDER BY t DESC,categoria")
    e2=[f"{r[0]} | {q2(r[1])}" for r in c.fetchall()]
    c.execute("SELECT producto_id,COUNT(*),SUM(cantidad),SUM(cantidad*precio_unitario) t FROM ventas GROUP BY producto_id HAVING SUM(cantidad*precio_unitario)>100 ORDER BY t DESC,producto_id")
    e3=[f"{r[0]} | {r[1]} | {r[2]} | {q2(r[3])}" for r in c.fetchall()]
    esperado=["-- Resumen por categoría (GROUP BY categoria)","categoria | ventas | unidades | total | precio_promedio | precio_min | precio_max"]+e1+["",f"-- Categorías con total > 100 (HAVING)","categoria | total"]+e2+["","-- Productos con total > 100 (GROUP BY producto_id + HAVING)","producto_id | ventas | unidades | total"]+e3+[""]
    if out!=esperado:
        mal+=1
        if mal<=2:
            for a,b in zip(out,esperado):
                if a!=b: print("JS :",a,"\nSQL:",b); break
print(f"{N-mal}/{N} escenarios idénticos a PostgreSQL (salida completa, línea por línea)")
