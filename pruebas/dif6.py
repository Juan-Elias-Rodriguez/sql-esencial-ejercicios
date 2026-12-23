import random, sqlite3, subprocess
random.seed(6)
bad=0; N=300
for t in range(N):
    nc=random.randint(1,6); npd=random.randint(1,6); nv=random.randint(1,12)
    regs=["Norte","Sur","Este"]; cats=["A","B","C"]
    cl=[(i+1,"c%d"%(i+1),random.choice(regs)) for i in range(nc)]
    pr=[(i+1,"p%d"%(i+1),random.choice(cats)) for i in range(npd)]
    ve=[(i+1,random.randint(1,nc+1),random.randint(1,npd+1),"2026-01-%02d"%random.randint(1,28),random.randint(1,9)) for i in range(nv)]
    inp=f"{nv}\n"+"\n".join(" ".join(map(str,v)) for v in ve)+f"\n{nc}\n"+"\n".join(" ".join(map(str,c)) for c in cl)+f"\n{npd}\n"+"\n".join(" ".join(map(str,p)) for p in pr)+"\n"
    out=subprocess.run(["node","../ejercicios/ej06_subconsultas_cte_vistas.js"],input=inp,capture_output=True,text=True).stdout.strip()
    db=sqlite3.connect(":memory:")
    db.execute("create table ventas(venta_id,cliente_id,producto_id,fecha_venta,cantidad)");db.execute("create table clientes(cliente_id,nombre,region)");db.execute("create table productos(producto_id,nombre_producto,categoria)")
    db.executemany("insert into ventas values(?,?,?,?,?)",ve);db.executemany("insert into clientes values(?,?,?)",cl);db.executemany("insert into productos values(?,?,?)",pr)
    db.execute("create view resumen as select c.cliente_id,c.nombre,p.categoria,sum(v.cantidad) t from ventas v join clientes c on c.cliente_id=v.cliente_id join productos p on p.producto_id=v.producto_id group by c.cliente_id,c.nombre,p.categoria")
    qs=["select producto_id,nombre_producto,categoria from productos where producto_id in (select producto_id from ventas) order by producto_id",
        "select c.cliente_id,c.nombre,coalesce((select sum(v.cantidad) from ventas v where v.cliente_id=c.cliente_id),0) from clientes c order by c.cliente_id",
        "with d as (select c.region,p.categoria,v.cantidad from ventas v join clientes c on c.cliente_id=v.cliente_id join productos p on p.producto_id=v.producto_id) select region,categoria,sum(cantidad) from d group by region,categoria order by region,categoria",
        "select * from resumen order by cliente_id,categoria"]
    exp="\n---\n".join("\n".join(" ".join(map(str,r)) for r in db.execute(q)) for q in qs)
    if exp.strip()!=out: bad+=1; print("DIF",inp,"\n--esp\n",exp,"\n--got\n",out); break
print("escenarios",N,"diferencias",bad)
