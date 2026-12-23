import json, random, sqlite3, subprocess
random.seed(5)
def run(emp, dep):
    js = ("const {innerJoin,leftJoin,rightJoin,fullJoin,crossJoin}=require('./../ejercicios/ej05_joins.js');"
          "const E=%s,D=%s;const k='DepartmentID';"
          "console.log(JSON.stringify({i:innerJoin(E,D,k,k),l:leftJoin(E,D,k,k),r:rightJoin(E,D,k,k),f:fullJoin(E,D,k,k),c:crossJoin(E,D)}))"
          % (json.dumps(emp), json.dumps(dep)))
    return json.loads(subprocess.check_output(["node","-e",js]))
def norm(rows): return sorted(json.dumps(r, sort_keys=True) for r in rows)
bad = 0; N = 300
for t in range(N):
    emp = [{"EmployeeID": i+1, "Name": "n%d"%i, "DepartmentID": random.choice([None,10,20,30,40,50])} for i in range(random.randint(0,8))]
    dep = [{"DepartmentID": random.choice([None,10,20,40,50,50]), "DepartmentName": "d%d"%i} for i in range(random.randint(0,6))]
    if not emp or not dep:   # tablas vacías: sin columnas conocidas; se prueban aparte
        continue
    db = sqlite3.connect(":memory:")
    db.execute("create table E(EmployeeID,Name,DepartmentID)"); db.execute("create table D(DepartmentID,DepartmentName)")
    db.executemany("insert into E values(?,?,?)", [(e["EmployeeID"],e["Name"],e["DepartmentID"]) for e in emp])
    db.executemany("insert into D values(?,?)", [(d["DepartmentID"],d["DepartmentName"]) for d in dep])
    res = run(emp, dep)
    for kind, jt in [("i","INNER"),("l","LEFT"),("r","RIGHT"),("f","FULL")]:
        cur = db.execute(f"select EmployeeID,Name,coalesce(E.DepartmentID,D.DepartmentID),DepartmentName from E {jt} JOIN D on E.DepartmentID=D.DepartmentID")
        exp = sorted(json.dumps({"EmployeeID":a,"Name":b,"DepartmentID":c,"DepartmentName":d}, sort_keys=True) for a,b,c,d in cur)
        if exp != norm(res[kind]): bad += 1; print("DIF", jt, emp, dep); break
    cur = db.execute("select EmployeeID,Name,E.DepartmentID,DepartmentName from E cross join D")
    # cross: la clave compartida es DepartmentID de la izquierda; la derecha se llama DepartmentID_right
    exp = sorted(json.dumps({"EmployeeID":a,"Name":b,"DepartmentID":c,"DepartmentName":d}, sort_keys=True) for a,b,c,d in cur)
    got = sorted(json.dumps({k:v for k,v in r.items() if k!="DepartmentID_right"}, sort_keys=True) for r in res["c"])
    if exp != got: bad += 1; print("DIF CROSS")
print("escenarios", N, "diferencias", bad)
