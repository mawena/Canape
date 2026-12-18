import sys, pathlib, base64
from playwright.sync_api import sync_playwright
d = pathlib.Path(sys.argv[1]); (d/"png").mkdir(exist_ok=True)
C = [("a-canape","A · Canapé"),("b-ecran-canape","B · Écran et canapé"),("c-c-seance","C · C séance")]
def uri(s,t): return "data:image/svg+xml;base64,"+base64.b64encode((d/f"{s}-{t}.svg").read_bytes()).decode()
def img(s,t,px,r=22.37,extra=""): return f'<img src="{uri(s,t)}" style="width:{px}px;height:{px}px;border-radius:{px*r/100}px;{extra}">'
def glyph(col, g): return f'<div class="ap" style="background:{col}"><span>{g}</span></div>'
AUTRES=[("#2f6df6","✉"),("#34c759","☎"),("#ff9f0a","★"),("#ff453a","▶"),("#8e8e93","⚙"),("#af52de","♪"),("#0a84ff","◉"),("#ffd60a","✎"),("#30b0c7","☁"),("#5e5ce6","▣"),("#ff375f","♥")]
def phone(s,t):
    wall = "linear-gradient(160deg,#7aa2c9,#c9b6d9 55%,#f0c9a8)" if t=="clair" else "linear-gradient(160deg,#101826,#1d1530 55%,#2a1a1a)"
    cells=[]
    for i in range(16):
        if i==6: cells.append(f'<div class="c">{img(s,t,60)}<i>Canapé</i></div>')
        else:
            c,g=AUTRES[i%len(AUTRES)]; cells.append(f'<div class="c">{glyph(c,g)}<i>App</i></div>')
    return f'<div class="ph" style="background:{wall}"><div class="grid">{"".join(cells)}</div></div>'
def bloc(s,nom):
    h=f'<section><h2>{nom}</h2><div class="row">'
    for t in ("sombre","clair"):
        bg="#8d8d93"
        h+=f'<div class="pan" style="background:{bg}"><div class="sz">'
        for px in (180,48,32,16): h+=f'<div>{img(s,t,px)}<b>{px}</b></div>'
        h+='</div></div>'
    h+='</div><div class="row">'
    # masque maskable (cercle) + zone sûre
    for t in ("sombre","clair"):
        h+=f'<div class="mk"><div style="position:relative;width:150px;height:150px">{img(s,t,150,50)}<div style="position:absolute;inset:15px;border:1px dashed #e5685c;border-radius:50%"></div></div><b>cercle + zone 80 %</b></div>'
    h+='</div><div class="row">'+phone(s,"sombre")+phone(s,"clair")+'</div></section>'
    return h
html=f'''<meta charset=utf-8><style>
body{{margin:0;background:#ddd;font:14px Inter,system-ui,sans-serif;padding:24px;width:2160px}}
h1{{margin:0 0 16px}} .wrap{{display:flex;gap:28px}} section{{background:#fff;padding:20px;border-radius:16px;width:680px}}
h2{{margin:0 0 12px}} .row{{display:flex;gap:16px;margin-bottom:16px}} .pan{{padding:14px;border-radius:12px;flex:1;border:1px solid #ccc}}
.sz{{display:flex;gap:12px;align-items:flex-end}} .sz div{{text-align:center}} .sz b,.mk b{{display:block;font:11px monospace;color:#222;margin-top:4px}}
.mk{{flex:1;display:flex;flex-direction:column;align-items:center;background:#eee;border-radius:12px;padding:10px}}
.ph{{flex:1;border-radius:30px;padding:26px 14px 14px;height:500px;box-sizing:border-box;border:6px solid #222}}
.grid{{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 4px}} .c{{text-align:center;color:#fff;font-size:9px}} .c img,.ap{{display:block;margin:0 auto}} .c i{{font-style:normal;text-shadow:0 0 3px #0008}}
.ap{{width:60px;height:60px;border-radius:13.4px;color:#fff;font-size:28px;display:flex;align-items:center;justify-content:center}}
</style><h1>Canapé · nouvelle icône : 3 candidates (sombre / clair, 180 · 48 · 32 · 16 px, masque, écran d'accueil)</h1><div class=wrap>{"".join(bloc(s,n) for s,n in C)}</div>'''
(d/"src"/"planche.html").write_text(html)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":2210,"height":1000},device_scale_factor=1)
    pg.set_content(html); pg.wait_for_timeout(500)
    pg.screenshot(path=str(d/"planche.png"),full_page=True)
    # PNG individuels
    for s,_ in C:
        for t in ("sombre","clair"):
            for px in (1024,180,48,32,16):
                pg.set_viewport_size({"width":px,"height":px})
                pg.set_content(f'<body style="margin:0"><img src="{uri(s,t)}" style="width:{px}px;height:{px}px;display:block">')
                pg.wait_for_timeout(60)
                pg.screenshot(path=str(d/"png"/f"{s}-{t}-{px}.png"))
    b.close()
