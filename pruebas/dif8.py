import random, json, subprocess, psycopg2
random.seed(8)
def pg(): 
    c=psycopg2.connect(host="/tmp",user="postgres",dbname="postgres"); c.autocommit=True; return c
adm=pg(); adm.cursor().execute("drop table if exists kv; create table kv(k text primary key, v text)")
def gen():
    nivel=random.choice(["READ_COMMITTED","REPEATABLE_READ"])
    T=random.randint(2,3); txs=[]
    for _ in range(T):
        ops=["BEGIN"]
        for _ in range(random.randint(1,4)):
            k=random.choice("abc")
            ops.append(f"READ {k}" if random.random()<.55 else f"WRITE {k} {random.randint(1,99)}")
        ops.append(random.choice(["COMMIT"]*3+["ROLLBACK"]))
        txs.append({"nivel":nivel,"operaciones":ops})
    return txs
def sim(txs):
    js="const {simular}=require('./../ejercicios/ej08_aislamiento_transacciones.js');console.log(JSON.stringify(simular(%s)))"%json.dumps(txs)
    return json.loads(subprocess.check_output(["node","-e",js]))
def run_pg(txs):
    adm.cursor().execute("truncate kv")
    conns=[pg() for _ in txs]; 
    for c in conns: c.cursor().execute("set lock_timeout='120ms'")
    reads=[[] for _ in txs]; fail=[None]*len(txs); out=[None]*len(txs)
    pos=[0]*len(txs); alive=True
    while any(pos[i]<len(t["operaciones"]) for i,t in enumerate(txs)):
        for i,t in enumerate(txs):
            if pos[i]>=len(t["operaciones"]): continue
            op=t["operaciones"][pos[i]]; pos[i]+=1; cur=conns[i].cursor(); p=op.split()
            if fail[i] is not None: continue
            try:
                if p[0]=="BEGIN":
                    lvl=t["nivel"].replace("_"," ")
                    cur.execute(f"begin isolation level {lvl}"); cur.execute("select 1; select count(*) from kv")   # fija la foto
                elif p[0]=="READ":
                    cur.execute("select v from kv where k=%s",(p[1],)); r=cur.fetchone(); reads[i].append(r[0] if r else None)
                elif p[0]=="WRITE":
                    cur.execute("insert into kv values(%s,%s) on conflict(k) do update set v=excluded.v",(p[1],p[2]))
                elif p[0]=="COMMIT": cur.execute("commit"); out[i]="committed"
                else: cur.execute("rollback"); out[i]="rolled"
            except psycopg2.errors.LockNotAvailable: return None
            except psycopg2.Error as e:
                fail[i]=len(reads[i]); out[i]="conflict"; 
                try: cur.execute("rollback")
                except Exception: pass
    for c in conns: c.close()
    return reads,out
bad=0;n=0;skipped=0;conf=0;nrr=0
for _ in range(500):
    txs=gen(); r=run_pg(txs)
    if r is None: skipped+=1; continue
    reads,out=r; s=sim(txs); n+=1
    for i,t in enumerate(txs):
        lim=len(reads[i]); 
        ok = s[i]["lecturas"][:lim]==reads[i][:lim]
        final=t["operaciones"][-1]
        if final=="COMMIT":
            esp = "conflict" if "WRITE_CONFLICT" in s[i]["resultado"] else "committed"
            ok = ok and out[i]==esp
            conf += esp=="conflict"
        # NON_REPEATABLE_READ <=> lecturas distintas de la misma clave sin escritura propia
        seen={};nr=False;wr=set()
        for op in t["operaciones"]:
            p=op.split()
        if not ok: bad+=1; print("DIF",json.dumps(txs),reads,out,s); break
    else: continue
    break
print("escenarios comparados",n,"descartados por bloqueo",skipped,"con conflicto",conf,"diferencias",bad)
