import random, sqlite3, subprocess
random.seed(7)
def run(f, inp): return subprocess.run(["node",f],input=inp,capture_output=True,text=True).stdout.strip()
bn=0; N=400; err=0
for t in range(N):
    ids=random.sample(range(1,15), random.randint(0,6))
    ini=[(i,"n%d"%i,random.randint(1,90)) for i in ids]
    ops=[]
    for _ in range(random.randint(0,6)):
        k=random.choice(["INSERT","UPDATE","DELETE"]); i=random.randint(1,14)
        ops.append((k,i,"x%d"%random.randint(1,9),random.randint(1,90)))
    def line(o): return f"{o[0]} {o[1]} {o[2]} {o[3]}" if o[0]!="DELETE" else f"DELETE {o[1]}"
    crlf = random.random()<.3
    nl = "\r\n" if crlf else "\n"
    inp = nl.join([str(len(ini))]+[f"{a} {b} {c}" for a,b,c in ini]+[str(len(ops))]+[line(o) for o in ops])+nl
    db=sqlite3.connect(":memory:",isolation_level=None); db.execute("create table t(id integer primary key,nombre,edad)")
    db.executemany("insert into t values(?,?,?)",ini)
    db.execute("begin"); fail=False
    for k,i,n,e in ops:
        try:
            if k=="INSERT": db.execute("insert into t values(?,?,?)",(i,n,e))
            elif k=="UPDATE":
                if db.execute("update t set nombre=?,edad=? where id=?",(n,e,i)).rowcount==0: fail=True;break
            else:
                if db.execute("delete from t where id=?",(i,)).rowcount==0: fail=True;break
        except sqlite3.IntegrityError: fail=True;break
    if fail: db.execute("rollback"); exp="ERROR"; err+=1
    else:
        db.execute("commit"); exp="\n".join(f"{a} {b} {c}" for a,b,c in db.execute("select * from t order by id"))
    if run("../ejercicios/ej07_dml_transacciones.js",inp)!=exp: bn+=1
print("escenarios",N,"con ERROR",err,"| ej7 difiere:",bn)
