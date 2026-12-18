# Génère les SVG des candidates (sombre + clair). Grille 1024, zone sûre = cercle r 410 (80 %).
import sys, pathlib
out = pathlib.Path(sys.argv[1])
TH = {"sombre": ("#0e0e10", "#ececee"), "clair": ("#f7f7f8", "#18181b")}
def svg(bg, fg, corps, nom, desc):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" role="img" aria-label="{desc}"><title>{nom}</title><rect width="1024" height="1024" fill="{bg}"/><g fill="{fg}">{corps}</g></svg>
'''
def A(bg, fg):  # Canapé : dossier, deux assises, deux accoudoirs
    return ('<rect x="262" y="286" width="500" height="236" rx="96"/>'
            '<rect x="172" y="400" width="124" height="312" rx="62"/>'
            '<rect x="728" y="400" width="124" height="312" rx="62"/>'
            '<rect x="324" y="552" width="182" height="160" rx="40"/>'
            '<rect x="518" y="552" width="182" height="160" rx="40"/>'
            '<rect x="236" y="732" width="40" height="42" rx="14"/><rect x="748" y="732" width="40" height="42" rx="14"/>')
def B(bg, fg):  # Séance : un écran au trait au-dessus d'un petit canapé plein
    return (f'<rect x="232" y="226" width="560" height="270" rx="52" fill="none" stroke="{fg}" stroke-width="44"/>'
            '<rect x="268" y="572" width="488" height="116" rx="56"/>'
            '<rect x="268" y="712" width="488" height="80" rx="36"/>'
            '<rect x="172" y="600" width="72" height="192" rx="36"/><rect x="780" y="600" width="72" height="192" rx="36"/>')
def C(bg, fg):  # C-séance : un C épais dont le vide accueille un triangle de lecture
    import math
    r, a = 268, math.radians(46)
    x1, y1 = 512 + r*math.cos(-a), 512 + r*math.sin(-a)
    x2, y2 = 512 + r*math.cos(a), 512 + r*math.sin(a)
    return (f'<path d="M{x1:.1f} {y1:.1f}A{r} {r} 0 1 0 {x2:.1f} {y2:.1f}" fill="none" stroke="{fg}" stroke-width="128" stroke-linecap="round"/>'
            f'<path d="M458 408L610 512L458 616Z" stroke="{fg}" stroke-width="44" stroke-linejoin="round"/>')
CANDS = [
 ("a-canape", "Canapé", "Un canapé vu de face, réduit à son dossier, deux assises et deux accoudoirs", A),
 ("b-ecran-canape", "Écran et canapé", "Un écran au trait au-dessus d'un canapé plein", B),
 ("c-c-seance", "C séance", "Un C épais autour d'un triangle de lecture", C),
]
for slug, nom, desc, f in CANDS:
    for th, (bg, fg) in TH.items():
        (out / f"{slug}-{th}.svg").write_text(svg(bg, fg, f(bg, fg), nom, desc))
