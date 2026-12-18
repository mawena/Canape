"""Génère toutes les icônes de Canapé (charte Graphite) à partir d'un seul dessin : un canapé vu de face.
Usage : python3 scripts/icones.py   (depuis la racine ; Playwright + Pillow)
Produit : client/static/icone.svg, icones/*, favicon.ico, demarrage/*.png, partage.png.
"""
import base64, io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

RACINE = pathlib.Path(__file__).resolve().parent.parent
STATIC = RACINE / "client/static"
NUIT, ENCRE_CLAIRE, PAPIER, ENCRE = "#0e0e10", "#ececee", "#f7f7f8", "#18181b"

# Le canapé sur une grille de 32 (boîte : x 2 à 30, y 7 à 27,5) : dossier, deux accoudoirs, deux coussins, deux pieds.
CANAPE = (
    '<rect x="6" y="7" width="20" height="10" rx="3.2"/>'
    '<rect x="2" y="13" width="6" height="12" rx="3"/><rect x="24" y="13" width="6" height="12" rx="3"/>'
    '<rect x="9" y="18" width="6.5" height="7" rx="1.6"/><rect x="16.5" y="18" width="6.5" height="7" rx="1.6"/>'
    '<rect x="3.6" y="23" width="2.6" height="4.5" rx="1"/><rect x="25.8" y="23" width="2.6" height="4.5" rx="1"/>'
)
# Variante pour les toutes petites tailles (16-32 px) : une seule assise, des jours plus larges.
CANAPE_PETIT = (
    '<rect x="6" y="7" width="20" height="9" rx="3"/>'
    '<rect x="2" y="12" width="7" height="13" rx="3.2"/><rect x="23" y="12" width="7" height="13" rx="3.2"/>'
    '<rect x="11" y="18" width="10" height="7" rx="1.4"/>'
    '<rect x="3.5" y="23" width="3" height="4.5" rx="1"/><rect x="25.5" y="23" width="3" height="4.5" rx="1"/>'
)

def icone(taille=1024, echelle=0.6, fond=NUIT, motif=ENCRE_CLAIRE, rayon=0, dessin=CANAPE):
    """SVG carré : le canapé centré, `echelle` = part de la largeur occupée par le motif (28 unités)."""
    s = taille * echelle / 28
    tx, ty = taille / 2 - 16 * s, taille / 2 - 17.25 * s
    r = f' rx="{rayon}"' if rayon else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {taille} {taille}" width="{taille}" height="{taille}">'
            f'<title>Canapé</title><rect width="{taille}" height="{taille}"{r} fill="{fond}"/>'
            f'<g fill="{motif}" transform="translate({tx:.2f} {ty:.2f}) scale({s:.4f})">{dessin}</g></svg>')

def uri(svg): return "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()

def main():
    (STATIC / "icones").mkdir(exist_ok=True)
    svg_app = icone(512, 0.62, rayon=0)
    (STATIC / "icones/icone.svg").write_text(icone(512, 0.66, rayon=112, dessin=CANAPE_PETIT))
    (STATIC / "icone.svg").write_text(icone(512, 0.66, rayon=112, dessin=CANAPE_PETIT))
    inter = (STATIC / "polices/inter-latin-opsz-normal.woff2").read_bytes()
    police = "data:font/woff2;base64," + base64.b64encode(inter).decode()
    with sync_playwright() as p:
        nav = p.chromium.launch()
        page = nav.new_page()
        def rendre(html, l, h, chemin):
            page.set_viewport_size({"width": l, "height": h})
            page.set_content(f'<style>@font-face{{font-family:Inter;src:url({police})}}html,body{{margin:0;background:transparent}}</style>{html}')
            page.evaluate("document.fonts.ready")
            page.wait_for_timeout(100)
            return page.screenshot(path=str(chemin) if chemin else None, type="png", omit_background=True)
        def png_svg(svg, px, chemin=None):
            return rendre(f'<img src="{uri(svg)}" style="width:{px}px;height:{px}px;display:block">', px, px, chemin)
        png_svg(svg_app, 512, STATIC / "icones/icone-512.png")
        png_svg(svg_app, 192, STATIC / "icones/icone-192.png")
        png_svg(svg_app, 180, STATIC / "icones/apple-touch-icon.png")
        png_svg(icone(512, 0.5), 512, STATIC / "icones/icone-maskable-512.png")   # zone sûre : cercle de 80 %
        # favicon.ico : 16, 32, 48 (dessin simplifié, coins arrondis)
        images = [Image.open(io.BytesIO(png_svg(icone(px, 0.74, rayon=px * 0.22, dessin=CANAPE_PETIT if px <= 32 else CANAPE), px))).convert("RGBA")
                  for px in (48, 32, 16)]
        images[0].save(STATIC / "favicon.ico", sizes=[(48, 48), (32, 32), (16, 16)], append_images=images[1:])
        # Écrans de démarrage iOS : papier clair, canapé à l'encre au centre
        for f in (STATIC / "demarrage").glob("demarrage-*.png"):
            l, h = map(int, f.stem.split("-")[1].split("x"))
            m = round(min(l, h) * 0.22)
            motif = icone(m, 1, fond="none", motif=ENCRE)
            rendre(f'<div style="width:{l}px;height:{h}px;background:{PAPIER};display:grid;place-items:center">'
                   f'<img src="{uri(motif)}" style="width:{m}px;height:{m}px"></div>', l, h, f)
        # Image de partage 1200 × 630
        motif = icone(200, 1, fond="none", motif=ENCRE_CLAIRE)
        rendre(f'''<div style="width:1200px;height:630px;background:{NUIT};color:{ENCRE_CLAIRE};font-family:Inter;box-sizing:border-box;
               padding:88px 96px;display:flex;flex-direction:column;justify-content:space-between">
               <img src="{uri(motif)}" style="width:132px;height:132px;margin-left:-10px">
               <div><div style="font:650 104px/1 Inter;letter-spacing:-0.035em">Canapé</div>
               <div style="font:450 34px/1.3 Inter;color:#a1a1aa;margin-top:22px;letter-spacing:-0.01em">Regarde un film ensemble, chacun chez soi.</div></div></div>''',
               1200, 630, STATIC / "partage.png")
        nav.close()
    print("icônes générées")

if __name__ == "__main__":
    main()
