from pathlib import Path
from collections import Counter
import json, re, sys

root = Path("docs/experience")
def require(condition, error):
    if not condition:
        raise SystemExit(error)

def read_table(name, prefix, allowed, col, size):
    lines = (root / name).read_text(encoding="utf-8").splitlines()
    rows = [[x.strip() for x in line.split("|")] for line in lines
            if re.match(r"^\|\s*"+prefix+r"\d",line)]
    require(all(len(row)==size for row in rows), f"Colonnes invalides dans {name}")
    ids = [row[1] for row in rows]
    require(len(ids)==len(set(ids)) and set(ids)==allowed,
            f"Doublon ou divergence dans {name} : {set(ids)^allowed}")
    result = {row[1]:row[col] for row in rows}
    print(name, len(result), dict(Counter(result.values())))
    return result

uxids = {f"UX{i:02}.{n:02}" for i, count in enumerate(
    (10,13,18,18,21,26,20,17),1) for n in range(1,count+1)}
cv = read_table("UX09_CV01_CV21.md","CV",{f"CV{i:02}" for i in range(1,22)},7,11)
ux = read_table("UX_143_TRACEABILITY.md","UX",uxids,9,13)
require(set(cv.values()) <= {"vérifié","déjà conforme et vérifié","implémenté à vérifier","partiel","bloqué"}, "Statut CV inconnu")
verified = {"IMPLÉMENTÉ ET VÉRIFIÉ","CONFORME EXISTANT"}
require(set(ux.values()) <= verified | {"IMPLÉMENTÉ À VÉRIFIER","PARTIEL","BLOQUÉ","NON COMMENCÉ"}, "Statut UX inconnu")
if sys.argv[1:] == ["--baseline"]:
    sys.exit(0)
data = json.loads((root/"UX10_EVIDENCE.json").read_text(encoding="utf-8"))
pages = {f"W{i:02}" for i in range(1,31)}
page_ok = {"MIGRÉE ET VÉRIFIÉE","CONFORME VÉRIFIÉE"}
for key,expected in (("pages",pages),("ux",uxids)):
    records = data[key]
    ids = [r["id"] for r in records]
    require(len(ids)==len(set(ids)), f"Doublons {key}")
    require(expected <= set(ids), f"Manquants {expected-set(ids)}")
    if key=="ux":
        require(set(ids)==expected,"Identifiant UX en trop")
    else:
        require(all(re.fullmatch(r"WX\d{2,}",x) for x in set(ids)-expected),"ID WX invalide")
    for r in records:
        ident, state = r["id"],r["status"]
        if key=="ux":
            require(ux[ident]==state, "Statut incohérent "+ident)
        else:
            require(state in page_ok | {"À VÉRIFIER","PARTIELLE","BLOQUÉE"}, "Statut page inconnu "+ident)
            require(bool(r.get("route","").strip()), "Route absente "+ident)
        if state in verified | page_ok:
            for field in ("test","proof","scope","sha"):
                require(bool(r.get(field,"").strip()), f"{ident} sans {field}")
            require(re.fullmatch(r"[0-9a-f]{40}",r["sha"]), "SHA non complet "+ident)
        else:
            require(bool(r.get("reserve","").strip()), "Réserve absente "+ident)
    print(key,dict(Counter(r["status"] for r in records)))
print("Intégrité documentaire vérifiée. Vérifier aussi les résultats des tests.")

web = Path(__file__).resolve().parents[1]
routes = json.loads((web/"tests/ux10-routes.json").read_text())
source = {"/"+str(p.parent.relative_to(app)).replace(".","")
          for app in (web/"app",web/"src/app") for p in app.rglob("page.*")
          if p.suffix in {".tsx",".js",".jsx",".ts",".mdx"}}
manifest = web/".next/server/app-paths-manifest.json"
if manifest.exists():
    built = {p[:-5] or "/" for p in json.loads(manifest.read_text())
             if p.endswith("/page") and not p.startswith("/_")}
    require(source==built, f"Manifeste Next {source ^ built}")
registered = {re.sub(r"^/profile/[^/]+$", "/profile/[section]", path)
              for path in routes.values() if path!="/__absent"}
require(source==registered, f"Routes non rapprochées {source ^ registered}")
expected_grid = {(w,p) for w in [320,360,375,390,414,768,820,1023,1024,1280,1440,1920] for p in [100,200]}
def check_pages(items):
    require(len(items)==len(routes) and {r["id"]:r["route"] for r in items}==routes,"Inventaire incorrect")
    for item in items:
        require(item.get("proof","").strip(),"Preuve absente")
        rows=item["measurements"]
        require(len(rows)==24 and {(w,p) for w,p,_ in rows}==expected_grid,"Matrice incomplète")
        require(all(type(ok)==bool for _,_,ok in rows),"Résultat absent")
        if item["status"] in page_ok:
            require(all(ok for _,_,ok in rows) and not item["errors"],"Échec non déclaré")
        if len(sys.argv)==3 and sys.argv[1]=="--captures":
            capture=json.loads((Path(sys.argv[2])/item["proof"]).read_text())
            require(capture["route"]==item["route"] and capture["id"]==item["id"] and
                    capture["errors"]==item["errors"] and rows==[[m["width"],m["scale"],m["ok"]] for m in capture["records"]],"Divergence capture")
items=data["pages"]
check_pages(items)
for invalid in (items[:-1],items+[items[0]],[dict(items[0],proof="")]+items[1:]):
    try:
        check_pages(invalid)
    except SystemExit:
        continue
    raise AssertionError("Anomalie non détectée")
print(len(source),"routes Next,",len(items),"vues, trois cas négatifs détectés")
