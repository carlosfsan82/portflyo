"""Build static/logos.svg: one <symbol> per tech logo, from Simple Icons, for the skill chips.

Runs offline only; commit what it writes. The build never runs Python.
"""

import argparse
import re
import urllib.request
from pathlib import Path

VERSION = "16.39.0"
URL = f"https://unpkg.com/simple-icons@{VERSION}/index.mjs"
OUT = Path(__file__).resolve().parent.parent / "static" / "logos.svg"

# Every slug used by src/lib/content/logos.ts.
SLUGS = """
python typescript javascript html5 css cplusplus ruby claude
angular react fastapi flask nodedotjs nestjs express svelte vuedotjs gsap dotnet
docker googlecloud cloudflare postgresql snowflake mysql celery jest robotframework
git github gitlab bitbucket jira confluence figma wordpress stripe grafana modelcontextprotocol
""".split()

# Brand colors too dark to see on the dark-scheme chip; these use the chip's text color.
INK = {"angular", "express", "robotframework", "github", "modelcontextprotocol", "confluence"}


def field(entry: str, name: str) -> str | None:
    m = re.search(name + r':"((?:[^"\\]|\\.)*)"', entry)
    return m.group(1) if m else None


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", help="local copy of simple-icons index.mjs; downloaded if left out")
    a = p.parse_args()
    src = Path(a.input).read_text() if a.input else urllib.request.urlopen(URL).read().decode()
    # index.mjs is one `export const siA={...},siB={...};` statement.
    icons = {field(e, "slug"): e for e in re.split(r"\bsi[A-Z0-9]\w*=\{", src)[1:]}

    out = [
        '<svg xmlns="http://www.w3.org/2000/svg">',
        f"<!-- Built by utils/build_logo_sprite.py from Simple Icons {VERSION}."
        " Logos are trademarks of their owners. Licences other than CC0 are noted per logo. -->",
    ]
    for slug in SLUGS:
        e = icons[slug]
        lic = re.search(r'license:\{type:"([^"]+)"', e)
        if lic:
            out.append(f"<!-- {field(e, 'title')}: {lic.group(1)}, {field(e, 'source')} -->")
        fill = "currentColor" if slug in INK else "#" + field(e, "hex")
        out.append(f'<symbol id="{slug}" viewBox="0 0 24 24"><path fill="{fill}" d="{field(e, "path")}"/></symbol>')
    out.append("</svg>")
    OUT.write_text("\n".join(out) + "\n")
    print(f"Wrote {len(SLUGS)} logos to {OUT}")


if __name__ == "__main__":
    main()
