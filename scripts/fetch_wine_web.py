"""Baixa o runtime GEX + Wine Web publicado em developer.puter.com/labs/wine-web.

Não baixa instaladores de terceiros. Os arquivos ficam em public/gex-wine/.
"""

from __future__ import annotations

import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE = "https://developer.puter.com/labs/wine-web"
ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "public" / "gex-wine"
UA = "InternetTimeMachine-WineFetch/1.0"

FILE_RE = re.compile(
    r"""(?:from|import)\s*\(?\s*['"`](\./[^'"`]+)['"`]|"""
    r"""new URL\(\s*['"`](\./[^'"`]+)['"`]|"""
    r"""['"`](\./[A-Za-z0-9._@+-]+\.(?:mjs|js|wasm|json))['"`]"""
)


def url_for(rel: str) -> str:
    return f"{BASE}/{rel.lstrip('/')}"


def download(rel: str) -> Path:
    target = DEST / rel.lstrip("/")
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and target.stat().st_size > 0:
        print(f"keep {rel} ({target.stat().st_size} bytes)")
        return target
    req = urllib.request.Request(url_for(rel), headers={"User-Agent": UA})
    print(f"get  {rel}")
    with urllib.request.urlopen(req, timeout=180) as res, open(target, "wb") as out:
        while True:
            chunk = res.read(1024 * 256)
            if not chunk:
                break
            out.write(chunk)
    print(f"ok   {rel} ({target.stat().st_size} bytes)")
    return target


def try_download(rel: str) -> Path | None:
    try:
        return download(rel)
    except urllib.error.HTTPError as exc:
        print(f"skip {rel}: {exc.code}")
        if (DEST / rel).exists() and (DEST / rel).stat().st_size == 0:
            (DEST / rel).unlink()
        return None


def refs_in(path: Path) -> set[str]:
    text = path.read_text(encoding="utf-8", errors="ignore")
    found: set[str] = set()
    for match in FILE_RE.finditer(text):
        raw = next(group for group in match.groups() if group)
        clean = raw.split("?")[0]
        if clean.startswith("./"):
            found.add(clean[2:])
    return found


def walk_rt() -> None:
    pending = [
        "index.mjs",
        "fs.mjs",
        "windows-host.mjs",
        "windows-compositor.mjs",
        "gl.mjs",
        "drop.mjs",
        "net-wisp.mjs",
        "audio.mjs",
        "input.mjs",
    ]
    seen: set[str] = set()
    while pending:
        name = pending.pop()
        if name in seen:
            continue
        seen.add(name)
        path = try_download(f"rt/{name}")
        if not path:
            continue
        if path.suffix not in {".mjs", ".js"}:
            continue
        for ref in refs_in(path):
            if "/" in ref:
                continue
            if ref not in seen:
                pending.append(ref)


def main() -> int:
    DEST.mkdir(parents=True, exist_ok=True)
    for rel in [
        "pack.json",
        "project/build/web/nt.json",
        "project/build/web/pieces.json",
        "project/build/web/lazy.json",
        "project/build/web/rootfs.tar.zst",
        "project/build/web/rest.bin",
        "project/build/web/rest.bin.json",
        "site/windemo.mjs",
        "site/lazy-source.mjs",
        "vendor/zstddec-stream.mjs",
    ]:
        download(rel)

    pack = json.loads((DEST / "pack.json").read_text(encoding="utf-8"))
    for packed in pack.get("files", {}):
        download(f"{packed.lstrip('/')}.zst")

    walk_rt()
    try_download("vendor/zstddec-stream.mjs")

    notice = DEST / "NOTICE.txt"
    notice.write_text(
        "GEX runtime: AGPL-3.0-only (HeyPuter / @gexemu/runtime).\n"
        "Wine: LGPL-2.1-or-later.\n"
        "Arquivos obtidos de https://developer.puter.com/labs/wine-web/ e https://github.com/HeyPuter/gex.\n"
        "Instaladores de terceiros do demo não são redistribuídos aqui.\n",
        encoding="utf-8",
    )
    print("done", DEST)
    return 0


if __name__ == "__main__":
    sys.exit(main())
