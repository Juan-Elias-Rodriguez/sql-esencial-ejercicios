import subprocess, psycopg2, mysql.connector, json
# (sgbd, línea de entrada, SQL equivalente en el motor real)
casos = [
 ("MySQL",'MySQL LENGTH "Hola Mundo"',"SELECT LENGTH('Hola Mundo')"),
 ("MySQL",'MySQL LENGTH "Canción"',"SELECT LENGTH('Canción')"),
 ("MySQL",'MySQL CHAR_LENGTH "Canción"',"SELECT CHAR_LENGTH('Canción')"),
 ("PostgreSQL",'PostgreSQL LENGTH "Canción"',"SELECT LENGTH('Canción')"),
 ("PostgreSQL",'PostgreSQL CHAR_LENGTH "Canción"',"SELECT CHAR_LENGTH('Canción')"),
 ("MySQL",'MySQL UPPER "hola Mundo"',"SELECT UPPER('hola Mundo')"),
 ("PostgreSQL",'PostgreSQL LOWER "HOLA Mundo"',"SELECT LOWER('HOLA Mundo')"),
 ("MySQL",'MySQL TRIM "  hola  "',"SELECT CONCAT('[',TRIM('  hola  '),']')"),
 ("MySQL",'MySQL LTRIM "  hola  "',"SELECT CONCAT('[',LTRIM('  hola  '),']')"),
 ("PostgreSQL",'PostgreSQL RTRIM "  hola  "',"SELECT '['||RTRIM('  hola  ')||']'"),
 ("MySQL",'MySQL SUBSTRING "Hola Mundo" 6 5',"SELECT SUBSTRING('Hola Mundo',6,5)"),
 ("PostgreSQL",'PostgreSQL SUBSTRING "Hola Mundo" 6 5',"SELECT SUBSTRING('Hola Mundo',6,5)"),
 ("MySQL",'MySQL SUBSTRING "Hola Mundo" 6',"SELECT SUBSTRING('Hola Mundo',6)"),
 ("PostgreSQL",'PostgreSQL SUBSTRING "Hola Mundo" 6',"SELECT SUBSTRING('Hola Mundo',6)"),
 ("PostgreSQL",'PostgreSQL SUBSTRING "Hola Mundo" 0 3',"SELECT SUBSTRING('Hola Mundo',0,3)"),
 ("PostgreSQL",'PostgreSQL SUBSTRING "Hola Mundo" -1 4',"SELECT SUBSTRING('Hola Mundo',-1,4)"),
 ("PostgreSQL",'PostgreSQL SUBSTRING "Hola Mundo" 20 3',"SELECT SUBSTRING('Hola Mundo',20,3)"),
 ("MySQL",'MySQL LEFT "Hola Mundo" 4',"SELECT LEFT('Hola Mundo',4)"),
 ("PostgreSQL",'PostgreSQL RIGHT "Hola Mundo" 5',"SELECT RIGHT('Hola Mundo',5)"),
 ("PostgreSQL",'PostgreSQL RIGHT "Hola" 0',"SELECT RIGHT('Hola',0)"),
 ("MySQL",'MySQL REPLACE "Hola Mundo" o 0',"SELECT REPLACE('Hola Mundo','o','0')"),
 ("PostgreSQL",'PostgreSQL REVERSE "Hola"',"SELECT REVERSE('Hola')"),
 ("MySQL",'MySQL CONCAT "Hola" " " "Mundo"',"SELECT CONCAT('Hola',' ','Mundo')"),
 ("MySQL",'MySQL ABS -7.5',"SELECT ABS(-7.5)"),
 ("PostgreSQL",'PostgreSQL CEIL 1.2',"SELECT CEIL(1.2)"),
 ("PostgreSQL",'PostgreSQL FLOOR -1.2',"SELECT FLOOR(-1.2)"),
 ("MySQL",'MySQL ROUND 3.14159 2',"SELECT ROUND(3.14159,2)"),
 ("MySQL",'MySQL ROUND 2.5',"SELECT ROUND(2.5)"),
 ("PostgreSQL",'PostgreSQL ROUND 2.5',"SELECT ROUND(2.5)"),
 ("PostgreSQL",'PostgreSQL ROUND -2.5',"SELECT ROUND(-2.5)"),
 ("PostgreSQL",'PostgreSQL ROUND 1.005 2',"SELECT ROUND(1.005,2)"),
 ("MySQL",'MySQL POWER 2 10',"SELECT POWER(2,10)"),
 ("PostgreSQL",'PostgreSQL SQRT 144',"SELECT SQRT(144)"),
 ("MySQL",'MySQL MOD 10 3',"SELECT MOD(10,3)"),
 ("PostgreSQL",'PostgreSQL MOD -10 3',"SELECT MOD(-10,3)"),
 ("MySQL",'MySQL YEAR 2023-05-15',"SELECT YEAR('2023-05-15')"),
 ("MySQL",'MySQL MONTH 2023-05-15',"SELECT MONTH('2023-05-15')"),
 ("MySQL",'MySQL DAY 2023-05-15',"SELECT DAY('2023-05-15')"),
 ("PostgreSQL",'PostgreSQL YEAR 2023-05-15',"SELECT EXTRACT(YEAR FROM DATE '2023-05-15')"),
 ("PostgreSQL",'PostgreSQL MONTH 2024-02-29',"SELECT EXTRACT(MONTH FROM DATE '2024-02-29')"),
]
pg = psycopg2.connect(host="/tmp", user="postgres", dbname="postgres"); pg.autocommit=True
my = mysql.connector.connect(user="lab", password="lab", database="lab", unix_socket="/run/mysqld/mysqld.sock", charset="utf8mb4")
entrada = "\n".join(c[1] for c in casos)+"\n"
salida = subprocess.run(["node","../ejercicios/ej02_funciones_escalares.js"],input=entrada,capture_output=True,text=True).stdout.split("\n")
def norm(v):
    s=str(v)
    return s[:-2] if s.endswith(".0") and "." not in s[:-2] else s
bad=0
for (motor,linea,sql),got in zip(casos,salida):
    try:
        if motor=="PostgreSQL": c=pg.cursor(); c.execute(sql); v=c.fetchone()[0]
        else: c=my.cursor(); c.execute(sql); v=c.fetchone()[0]; c.fetchall() if c.with_rows else None
        exp=norm(v)
    except Exception as e:
        exp="ERROR motor: "+str(e).splitlines()[0]
    ok = (got==exp) or (got.replace(".0","")==exp) 
    try: ok = ok or abs(float(got)-float(exp))<1e-9
    except: pass
    if not ok: bad+=1
    print(("ok  " if ok else "DIFF"), linea, "| JS:",repr(got),"| motor:",repr(exp))
print(f"\n{len(casos)-bad}/{len(casos)} coinciden con el motor real")
