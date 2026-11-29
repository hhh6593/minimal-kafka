#!/usr/bin/env python3
"""Lossless PNG recompression for the APK build (2026-11-29): every PNG under a www folder is
re-encoded with oxipng (pip pyoxipng) — same pixels, about a quarter smaller — so the sounds fit back
in the APK under the 400 MiB the files can be sent at. Results are cached by content hash, so
only new or changed pictures cost time on the next build.
    png_squeeze.py WWW_DIR [CACHE_DIR]"""
import hashlib, os, shutil, sys, threading
from concurrent.futures import ThreadPoolExecutor
try:
    import oxipng
except ImportError:
    print("png_squeeze: pyoxipng missing (pip install pyoxipng) — PNGs left as they are")
    sys.exit(0)

www = sys.argv[1]
cache = sys.argv[2] if len(sys.argv) > 2 else os.path.expanduser("~/.cache/baram_png")
os.makedirs(cache, exist_ok=True)
files = [os.path.join(d, f) for d, _, fs in os.walk(www) for f in fs if f.lower().endswith(".png")]

def one(p):
    data = open(p, "rb").read()
    key = os.path.join(cache, hashlib.sha1(data).hexdigest() + ".png")
    if not os.path.exists(key):
        try:
            out = oxipng.optimize_from_memory(data, level=4)
        except Exception:
            out = data
        if len(out) >= len(data):
            out = data
        tmp = key + ".tmp%d_%d" % (os.getpid(), threading.get_ident())
        open(tmp, "wb").write(out)
        os.replace(tmp, key)
    before = len(data)
    shutil.copyfile(key, p)
    return before, os.path.getsize(p)

with ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as ex:
    res = list(ex.map(one, files))
b = sum(r[0] for r in res); a = sum(r[1] for r in res)
print(f"png_squeeze: {len(files)} PNGs {b/2**20:.1f} MiB -> {a/2**20:.1f} MiB")
