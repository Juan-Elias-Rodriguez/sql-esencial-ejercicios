import random, json, subprocess
from decimal import Decimal, ROUND_HALF_UP, getcontext
getcontext().prec=40
random.seed(9)
def q(x,d): return str(x.quantize(Decimal(1).scaleb(-d),rounding=ROUND_HALF_UP))
def ref(l1,l2):
    out=[]; tots=[]
    for n,l in enumerate((l1,l2),1):
        plan=json.loads(l,parse_float=Decimal,parse_int=Decimal)
        out.append(f"Plan {n}:")
        if not plan: out.append("El plan no tiene operaciones."); tot=Decimal(0)
        else:
            mx=None; errs=[]; tot=Decimal(0)
            for nd in plan:
                tot+=nd["actual_time"]
                if mx is None or nd["estimated_cost"]>mx["estimated_cost"]: mx=nd
                e,a=nd["estimated_rows"],nd["actual_rows"]
                if (e==0 and a>0) or (e>0 and abs(e-a)/e>Decimal("0.2")): errs.append(nd)
            out.append(f"Operación con mayor costo estimado: {mx['operation']} (Costo: {q(mx['estimated_cost'],2)})")
            if errs:
                out.append("Nodos con estimación errónea (>20% diferencia filas):")
                for nd in errs:
                    e,a=nd["estimated_rows"],nd["actual_rows"]
                    out.append(f"- {nd['operation']}: estimado={e}, real={a}, diferencia={q(abs(e-a)/(e if e else 1)*100,1)}%")
            else: out.append("No se detectaron estimaciones erróneas significativas.")
        out.append(f"Tiempo real total: {q(tot,2)} ms"); out.append(""); tots.append(tot)
    out.append("Ambos planes tienen tiempos reales totales iguales." if tots[0]==tots[1] else ("El Plan 1 es más eficiente (menor tiempo real total)." if tots[0]<tots[1] else "El Plan 2 es más eficiente (menor tiempo real total)."))
    return "\n".join(out)
def node(i,tm=None):
    e=random.choice([0,5,10,20,50,100,1000]); r=random.choice([0.8,1,1.2,1.2,1.21,1.5,0]); 
    a=int(e*r) if random.random()<.8 else random.randint(0,60)
    return {"operation":f"Op{i}","estimated_cost":round(random.choice([random.uniform(1,500),random.randint(1,9)]),2),
            "actual_time":tm if tm is not None else round(random.uniform(0,300),random.choice([1,2])),"estimated_rows":e,"actual_rows":a}
def run(f,inp): 
    r=subprocess.run(["node",f],input=inp,capture_output=True,text=True); return (r.stdout+r.stderr).rstrip()
bn=0;N=400;iguales=0
for t in range(N):
    p1=[node(i) for i in range(random.randint(0,5))]
    if random.random()<.3:   # mismos tiempos agrupados distinto: totales exactamente iguales
        ts=[round(random.uniform(0,50),2) for _ in range(random.randint(2,5))]
        p1=[node(i,x) for i,x in enumerate(ts)]; random.shuffle(ts)
        p2=[node(i,x) for i,x in enumerate(ts)]
    else: p2=[node(i) for i in range(random.randint(0,5))]
    inp=json.dumps(p1)+"\n"+json.dumps(p2)+"\n"
    exp=ref(json.dumps(p1),json.dumps(p2))
    iguales+= "iguales" in exp
    n=run("../ejercicios/ej09_explain_analyze.js",inp)
    if n!=exp: bn+=1; print("DIF NUEVO\n",inp,"\n--esp\n",exp,"\n--got\n",n); break
print("escenarios",N,"con tiempos iguales",iguales,"| ej9 difiere:",bn)
