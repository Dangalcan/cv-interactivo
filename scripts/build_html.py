"""Junta la página en un solo archivo HTML, con estilos, scripts, fuente e imágenes dentro.

Se abre con doble clic, sin servidor y sin conexión. La página normal no puede,
porque los navegadores no cargan módulos ni fuentes sueltas desde el disco.
Deja el resultado en dist/, o en la ruta que se le pase.
"""

import base64
import re
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else WEB / "dist" / "cv.html"
MIME = {".woff2": "font/woff2", ".avif": "image/avif", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml"}
CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'"


def data(path):
    return f"data:{MIME[path.suffix]};base64,{base64.b64encode(path.read_bytes()).decode()}"


def sub(pattern, new, text, count=1):
    text, done = re.subn(pattern, lambda m: new(m) if callable(new) else new, text, flags=re.S)
    assert done == count, (pattern, done)
    return text


# ---------- scripts ----------
# Cada módulo pasa a ser una función que devuelve lo que exporta.
js = WEB / "assets/js"
IMPORT = re.compile(r"^import \{([^}]*)\} from '\./([\w]+)\.js';$", re.M)
order = []


def visit(name):
    if name in order:
        return
    for _, other in IMPORT.findall((js / f"{name}.js").read_text(encoding="utf-8")):
        visit(other)
    order.append(name)


visit("site")
parts = []
for name in order:
    code = (js / f"{name}.js").read_text(encoding="utf-8")
    code = IMPORT.sub(lambda m: f"const {{{m[1]}}} = m_{m[2]};", code)
    names = []
    for line in re.findall(r"^export (.*)$", code, re.M):
        kind, rest = line.split(" ", 1)
        names += re.findall(r"(\w+) = \d+", rest) if re.match(r"\w+ = \d+, ", rest) else [re.match(r"\w+", rest)[0]]
    code = re.sub(r"^export ", "", code, flags=re.M)
    assert "import " not in re.sub(r"//.*", "", code), name
    parts.append(code if name == "site" else f"const m_{name} = (() => {{\n{code}\nreturn {{ {', '.join(names)} }};\n}})();")
script = "\n".join(parts).replace("</script", "<\\/script")

# ---------- estilos ----------
css = "\n".join((WEB / f"assets/css/{name}.css").read_text(encoding="utf-8") for name in ("tokens", "base", "components"))
css = sub(r'url\("\.\./fonts/([^"]+)"\)', lambda m: f'url("{data(WEB / "assets/fonts" / m[1])}")', css)

# ---------- página ----------
html = (WEB / "index.html").read_text(encoding="utf-8")
html = sub(r'(http-equiv="Content-Security-Policy" content=")[^"]*', lambda m: m[1] + CSP, html)
html = sub(r'  <!-- Everything the page loads.*?-->\n', "", html)
html = sub(r'  <link rel="(?:apple-touch-icon|preload)"[^>]*>\n', "", html, 2)
html = sub(r'  <link rel="stylesheet"[^>]*tokens\.css">\n', lambda m: f"  <style>\n{css}\n  </style>\n", html)
html = sub(r'  <link rel="stylesheet"[^>]*>\n', "", html, 2)
html = sub(r'  <script type="module" src="[^"]*"></script>\n', lambda m: f'  <script type="module">\n{script}\n  </script>\n', html)
html = sub(r'(href|src|srcset)="((?:assets/img/|favicon)[^"]+)"', lambda m: f'{m[1]}="{data(WEB / m[2])}"', html, 4)
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(html, encoding="utf-8", newline="\n")
print(OUT.name, round(OUT.stat().st_size / 1024), "KB")
