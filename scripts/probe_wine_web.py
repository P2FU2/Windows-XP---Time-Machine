import json
import os
import re
import urllib.request

BASE = "https://developer.puter.com/labs/wine-web"
TEMP = os.environ["TEMP"]


def head(path: str) -> None:
    req = urllib.request.Request(f"{BASE}/{path}", method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            print(path, res.status, res.headers.get("Content-Length"), res.headers.get("Content-Type"))
    except Exception as exc:
        print(path, "ERR", exc)


def fetch(path: str, dest: str) -> str:
    urllib.request.urlretrieve(f"{BASE}/{path}", dest)
    return dest


for item in [
    "project/build/web/rest.bin",
    "project/build/web/rest.bin.zst",
    "project/build/web/rootfs.tar.zst",
    "rt/index.mjs",
    "rt/fs.mjs",
    "rt/windows-host.mjs",
    "rt/windows-compositor.mjs",
    "rt/gl.mjs",
    "rt/drop.mjs",
    "rt/net-wisp.mjs",
]:
    head(item)

index = fetch("rt/index.mjs", os.path.join(TEMP, "gex-index.mjs"))
lazy = fetch("site/lazy-source.mjs", os.path.join(TEMP, "lazy-source.mjs"))
text = open(index, encoding="utf-8").read()
print("INDEX REFS")
for ref in sorted(set(re.findall(r"""['"]([^'"]+\.(?:mjs|wasm|js|json|bin))['"]""", text))):
    print(" ", ref)
text = open(lazy, encoding="utf-8").read()
print("LAZY REFS")
for ref in sorted(set(re.findall(r"""['"]([^'"]+\.(?:mjs|wasm|js|json|bin))['"]""", text))):
    print(" ", ref)

pack = json.load(open(os.path.join(TEMP, "wine-pack.json"), encoding="utf-8"))
print("PACK FILES", len(pack.get("files", {})))
print("PACK ZSIZE", sum(v.get("zsize", 0) for v in pack.get("files", {}).values()))
