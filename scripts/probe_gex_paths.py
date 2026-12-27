import urllib.request

BASE = "https://developer.puter.com/labs/wine-web"
PATHS = [
    "rt/gex_kernel.x86-DQTUJq1S.wasm",
    "rt/gex_browser.x86.shared-BYzNpdga.wasm",
    "rt/gex_browser.x86.m64.shared-6uehfzqQ.wasm",
    "rt/seed.x86.shared-B-MfWhlo.wasm",
    "rt/seed.x86.m64.shared-DmJApwrW.wasm",
    "rt/gex-wgpu-replay-BWIsC2Ha.wasm",
    "rt/gex-wgpu-replay-Ds1TUydd.js",
    "rt/gex-wgpu-replay.deferred-B28FSwv_.wasm",
    "rt/glibc_math-252e7a146351d0fe-C0DlKNAn.wasm",
    "rt/glibc_mem-4228b37339bbdeb0-D9hhIVjw.wasm",
    "rt/glibc_printf-850673a44fffe2fb-B6jMYASZ.wasm",
    "rt/page-env-Bkjw4Hkh.mjs",
    "rt/runtime-DTcSQ82e.mjs",
    "rt/tar-C3KKWUH8.mjs",
    "rt/compositor-B1ytv7FO.mjs",
    "rt/zfetch-Xor087Eb.mjs",
    "rt/lazy-cache-D8IGh6M0.mjs",
    "rt/page-globals-DN380SLJ.mjs",
]


def head(path: str) -> None:
    req = urllib.request.Request(f"{BASE}/{path}", method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            print(path, res.status, res.headers.get("Content-Length"))
    except Exception as exc:
        print(path, "ERR", exc)


if __name__ == "__main__":
    for item in PATHS:
        head(item)
