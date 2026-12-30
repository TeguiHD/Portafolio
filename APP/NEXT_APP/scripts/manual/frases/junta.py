"""Junta las traducciones de cada frase hechas por hablantes nativos (nivel 5 declarado en Tatoeba). Salida: candidatas.json, para revisar a mano."""
import bz2, csv, io, json, pathlib, re, sys, tarfile, collections
R = pathlib.Path(__file__).parent; C = R / "crudo"
LENG = "eng por fra deu ita cmn jpn kor rus ukr ara".split()
F = json.load(open(R / "frases.json", encoding="utf8"))
nativo = collections.defaultdict(set)
with tarfile.open(C / "user_languages.tar.bz2") as t:
    for m in t.getmembers():
        if not m.isfile(): continue
        for l in io.TextIOWrapper(t.extractfile(m), encoding="utf8"):
            p = l.rstrip("\n").split("\t")
            if len(p) >= 3 and p[1] == "5": nativo[p[0]].add(p[2])
print("autores nativos:", {l: len(nativo[l]) for l in ["spa", *LENG]})
def frases(l):
    with bz2.open(C / f"{l}.tsv.bz2", "rt", encoding="utf8", newline="") as f:
        for x in f:
            p = x.rstrip("\n").split("\t")
            if len(p) >= 4: yield int(p[0]), p[2], p[3]
norm = lambda s: re.sub(r"[¡!¿?.,…'’\"]", "", s).strip().lower()
busca = {"spa": collections.defaultdict(list), "eng": collections.defaultdict(list)}
for c in F:
    for l in ("spa", "eng"):
        for t in c[l]: busca[l][norm(t)].append(c["id"])
sem = {"spa": collections.defaultdict(set), "eng": collections.defaultdict(set)}
texto = {}
for l in ("spa", "eng"):
    for i, t, a in frases(l):
        for c in busca[l].get(norm(t), ()):
            sem[l][i].add(c)
            texto[i] = (l, t, a)
print("semillas", {l: len(v) for l, v in sem.items()})
def pares(a, b):
    f = C / f"{a}-{b}.bz2"
    if not f.exists(): return
    with bz2.open(f, "rt") as h:
        for x in h:
            p = x.split("\t"); yield int(p[0]), int(p[1])
sal = {c["id"]: {"es": c["es"]} for c in F}
def ordena(d, l):
    # nativo primero; después, la que sale de más frases de origen; después, la más corta
    return sorted(d.items(), key=lambda k: (k[1]["a"] not in nativo[l], -k[1]["n"], len(k[1]["t"])))
for l in LENG:
    de = collections.defaultdict(lambda: collections.Counter())
    for s in ("spa", "eng"):
        if s == l: continue
        for a, b in pares(s, l) or ():
            if a in sem[s]:
                for c in sem[s][a]: de[b][c] += 1
    if l == "eng":
        for i, cs in sem["eng"].items():
            for c in cs: de[i][c] += 2
    quien = {}
    for i, t, a in frases(l):
        if i in de: quien[i] = (t, a)
    por = collections.defaultdict(dict)
    for i, cs in de.items():
        if i in quien:
            for c, n in cs.items(): por[c][i] = {"t": quien[i][0], "a": quien[i][1], "n": n, "nat": quien[i][1] in nativo[l]}
    for c in sal: sal[c][l] = [{"id": i, **v} for i, v in ordena(por.get(c, {}), l)[:80]]
    print(l, "con nativo:", sum(any(x["nat"] for x in sal[c][l]) for c in sal), "con alguna:", sum(bool(sal[c][l]) for c in sal), "de", len(sal))
json.dump(sal, open(R / "candidatas.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
