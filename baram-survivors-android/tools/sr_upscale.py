#!/usr/bin/env python3
"""외부 리소스 화질 점검 (2026-11-28, docs/9cha_rules.md): 바깥 땅 그림(JPG 원본)을 AI로 네 배 키워 SR_DIR에 둔다.
city_assets.py grounds·extras, abyss_assets.py grounds·extras는 환경 변수 SR_DIR이 있으면 그 그림에서 땅을 게임 px(px 1)로 만든다.

    sr_upscale.py MODEL OUT_DIR SUFFIX FILE...      FILE마다 OUT_DIR/<이름><SUFFIX>.png (있으면 건너뜀)

MODEL: Real-ESRGAN의 ONNX (onnxruntime, CPU) — 쓴 것:
  x4plus (SUFFIX _x4): huggingface.co/bukuroo/RealESRGAN-ONNX real-esrgan-x4plus-128.onnx (입력 128 px 고정, 사진·그린 지도에)
  general-x4v3 (SUFFIX _g4): huggingface.co/vlad-grig/realesr-general-x4v3-onnx onnx/model.onnx (크기 자유, 빠름 — 픽셀 아트 도심 city_a·b)
city_assets.src_img는 _x4를 먼저, 없으면 _g4를 쓴다. 그림·모델은 저장소에 넣지 않는다.
타일 128(또는 256) px, 겹침 8 px(가장자리 반사로 채움, 가운데만 씀).
"""
import os
import sys
import time

import numpy as np
from PIL import Image


def sr4(im, model, T=None, O=8):
    import onnxruntime as ort
    T = T or (128 if '128' in os.path.basename(model) else 256)
    so = ort.SessionOptions()
    so.intra_op_num_threads = os.cpu_count() or 4
    s = ort.InferenceSession(model, so, providers=['CPUExecutionProvider'])
    iname = s.get_inputs()[0].name
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    H, W = a.shape[:2]
    pad = np.pad(a, ((O, O + T), (O, O + T), (0, 0)), mode='reflect')
    out = np.zeros((H * 4, W * 4, 3), np.float32)
    step = T - 2 * O
    for y in range(0, H, step):
        for x in range(0, W, step):
            t = np.ascontiguousarray(pad[y:y + T, x:x + T].transpose(2, 0, 1)[None])
            r = s.run(None, {iname: t})[0][0].transpose(1, 2, 0)
            core = r[O * 4:(O + step) * 4, O * 4:(O + step) * 4]
            hh, ww = min(step, H - y) * 4, min(step, W - x) * 4
            out[y * 4:y * 4 + hh, x * 4:x * 4 + ww] = core[:hh, :ww]
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8))


def main(model, out, suf, *files):
    os.makedirs(out, exist_ok=True)
    for f in files:
        o = os.path.join(out, os.path.splitext(os.path.basename(f))[0] + suf + '.png')
        if os.path.exists(o):
            continue
        t = time.time()
        sr4(Image.open(f), model).save(o + '.tmp.png')
        os.rename(o + '.tmp.png', o)
        print(o, f'{time.time() - t:.0f}s', flush=True)


if __name__ == '__main__':
    main(*sys.argv[1:])
