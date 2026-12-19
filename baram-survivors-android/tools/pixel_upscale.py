#!/usr/bin/env python3
"""작은 도트 그림을 키우는 셈 (2026-12-19, 사용자 "레이드 보스무기도 너무 이미지가 깨진다 이거 업스케일링 필요할거같은데").
옛 바람 아이템 그림(20~45px)을 영웅 손에 돌려 쥐일 때, 그림 크기 그대로 최근접으로 돌리고 0.5~1.1배로 줄이면 1px 자루가 끊기고
빛깔이 섞여 덩어리가 된다. 먼저 도트를 아는 방식으로 키워(크게 돌리고) 다시 줄이면 선이 이어진다 (RotSprite와 같은 생각).
손으로 그린 픽셀 없음: 모두 셈으로 키우고 줄일 뿐.

  scale2x(a) / scale3x(a)   EPX(AdvMAME2x/3x): 같은 빛깔 이웃만 보고 모서리를 깎음 (원작 빛깔만 씀)
  xbrz(a, f)                xBRZ f배 (2~6): 외부 공유 라이브러리 (XBRZ_LIB, 기본 /tmp/claude-0/xb/libxbrz.so; docs/ext_assets.md)
  esrgan(a, model)          Real-ESRGAN x4plus anime 6B (ONNX, onnxruntime CPU; BSD-3): 빛깔 RGB만, 알파는 xBRZ 4배
  up(a, how)                위 셋을 이어 4배로 ('nearest', 'scale2x', 'xbrz', 'esrgan')
  palette_snap(a, pal)      불투명 픽셀을 원작 빛깔 표(pal)의 가장 가까운 빛깔로 (섞인 빛깔을 원작 빛깔로 되돌림)

libxbrz.so 만들기 (저장소에 넣지 않음, GPL-3/AGPL-3 빌드 도구):
    git clone --depth 1 https://github.com/ioistired/xbrz.py && cd xbrz.py/lib
    c++ -fPIC -shared -std=gnu++17 -O2 $(python3-config --includes) -o libxbrz.so xbrz.cpp   → XBRZ_LIB=그 경로
ESRGAN(비교용만): pip install onnxruntime, huggingface.co/RekluzLabs/realesrgan_anime6b.onnx → ESRGAN_MODEL=그 경로
"""
import ctypes
import os

import numpy as np
from PIL import Image

XBRZ_LIB = os.environ.get("XBRZ_LIB", "/tmp/claude-0/xb/libxbrz.so")
ESRGAN_MODEL = os.environ.get("ESRGAN_MODEL", "/tmp/claude-0/esr/anime6b.onnx")


def _eq(a, b):
    return np.all(a == b, -1)


def scale2x(a):
    """EPX 2배 (RGBA, 알파 0은 모두 같은 빈칸으로 봄)."""
    a = a.copy()
    a[a[..., 3] == 0] = 0
    p = np.pad(a, ((1, 1), (1, 1), (0, 0)), mode="edge")
    P = p[1:-1, 1:-1]
    A, B, C, D = p[:-2, 1:-1], p[1:-1, 2:], p[1:-1, :-2], p[2:, 1:-1]  # 위, 오른, 왼, 아래
    h, w = a.shape[:2]
    out = np.zeros((h * 2, w * 2, 4), np.uint8)
    e0 = np.where((_eq(C, A) & ~_eq(C, D) & ~_eq(A, B))[..., None], A, P)
    e1 = np.where((_eq(A, B) & ~_eq(A, C) & ~_eq(B, D))[..., None], B, P)
    e2 = np.where((_eq(D, C) & ~_eq(D, B) & ~_eq(C, A))[..., None], C, P)
    e3 = np.where((_eq(B, D) & ~_eq(B, A) & ~_eq(D, C))[..., None], D, P)
    out[0::2, 0::2], out[0::2, 1::2], out[1::2, 0::2], out[1::2, 1::2] = e0, e1, e2, e3
    return out


def scale3x(a):
    """AdvMAME3x."""
    a = a.copy()
    a[a[..., 3] == 0] = 0
    p = np.pad(a, ((1, 1), (1, 1), (0, 0)), mode="edge")
    A, B, C = p[:-2, :-2], p[:-2, 1:-1], p[:-2, 2:]
    D, E, F = p[1:-1, :-2], p[1:-1, 1:-1], p[1:-1, 2:]
    G, H, I = p[2:, :-2], p[2:, 1:-1], p[2:, 2:]
    ok = ~_eq(B, H) & ~_eq(D, F)
    e = [[None] * 3 for _ in range(3)]

    def pick(cond, x):
        return np.where((ok & cond)[..., None], x, E)
    e[0][0] = pick(_eq(D, B), D)
    e[0][1] = pick((_eq(D, B) & ~_eq(E, C)) | (_eq(B, F) & ~_eq(E, A)), B)
    e[0][2] = pick(_eq(B, F), F)
    e[1][0] = pick((_eq(D, B) & ~_eq(E, G)) | (_eq(D, H) & ~_eq(E, A)), D)
    e[1][1] = E
    e[1][2] = pick((_eq(B, F) & ~_eq(E, I)) | (_eq(H, F) & ~_eq(E, C)), F)
    e[2][0] = pick(_eq(D, H), D)
    e[2][1] = pick((_eq(D, H) & ~_eq(E, I)) | (_eq(H, F) & ~_eq(E, G)), H)
    e[2][2] = pick(_eq(H, F), F)
    h, w = a.shape[:2]
    out = np.zeros((h * 3, w * 3, 4), np.uint8)
    for i in range(3):
        for j in range(3):
            out[i::3, j::3] = e[i][j]
    return out


_XB = None


def xbrz(a, f):
    """xBRZ f배 (외부 라이브러리 libxbrz.so: Zenju의 xBRZ, GPL-3; xbrz.py 판의 C 함수 xbrz_scale_defaults)."""
    global _XB
    if _XB is None:
        _XB = ctypes.CDLL(XBRZ_LIB)
        u32 = ctypes.POINTER(ctypes.c_uint32)
        _XB.xbrz_scale_defaults.argtypes = [ctypes.c_size_t, u32, u32, ctypes.c_int, ctypes.c_int, ctypes.c_int]
        _XB.xbrz_scale_defaults.restype = None
    a = np.ascontiguousarray(a, np.uint8).copy()
    a[a[..., 3] == 0] = 0
    h, w = a.shape[:2]
    src = (ctypes.c_uint32 * (w * h)).from_buffer(bytearray(a.tobytes()))
    dst = (ctypes.c_uint32 * (w * h * f * f))()
    _XB.xbrz_scale_defaults(f, src, dst, w, h, 2)
    return np.frombuffer(bytes(dst), np.uint8).reshape(h * f, w * f, 4).copy()


_ORT = {}


def _fill_clear(a):
    """빈칸(알파 0)의 빛깔을 가장 가까운 불투명 픽셀 빛깔로 (ESRGAN이 테두리에 검은 번짐을 만들지 않게)."""
    from scipy.ndimage import distance_transform_edt
    m = a[..., 3] > 0
    if m.all() or not m.any():
        return a[..., :3]
    _, (iy, ix) = distance_transform_edt(~m, return_indices=True)
    return a[iy, ix, :3]


def esrgan(a, model=None):
    """Real-ESRGAN x4plus anime 6B 4배 (ONNX). 빛깔만 모델로, 알파는 xBRZ 4배의 알파."""
    import onnxruntime as ort
    model = model or ESRGAN_MODEL
    if model not in _ORT:
        _ORT[model] = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
    s = _ORT[model]
    pad = 4
    rgb = np.pad(_fill_clear(a), ((pad, pad), (pad, pad), (0, 0)), mode="edge").astype(np.float32) / 255
    x = rgb.transpose(2, 0, 1)[None]
    y = s.run(None, {s.get_inputs()[0].name: x})[0][0].transpose(1, 2, 0)
    y = np.clip(y * 255 + 0.5, 0, 255).astype(np.uint8)[pad * 4:-pad * 4, pad * 4:-pad * 4]
    al = xbrz(a, 4)[..., 3]
    out = np.zeros(y.shape[:2] + (4,), np.uint8)
    out[..., :3] = y
    out[..., 3] = np.where(al > 127, 255, 0)
    return out


def up(a, how):
    """4배로 키운 그림."""
    if how == "nearest":
        return a.repeat(4, 0).repeat(4, 1)
    if how == "scale2x":
        return scale2x(scale2x(a))
    if how == "xbrz":
        o = xbrz(a, 4)
        o[..., 3] = np.where(o[..., 3] > 127, 255, 0)
        return o
    if how == "esrgan":
        return esrgan(a)
    raise ValueError(how)


def palette(a, n=48):
    """그림의 불투명 빛깔 표 (자주 쓰인 차례로 n개까지)."""
    c = a[a[..., 3] > 0][:, :3]
    if not len(c):
        return np.zeros((1, 3), np.uint8)
    u, k = np.unique(c, axis=0, return_counts=True)
    return u[np.argsort(-k)][:n]


def palette_snap(a, pal):
    """불투명 픽셀을 pal의 가장 가까운 빛깔로 (밝기에 무게를 둔 거리)."""
    out = a.copy()
    m = out[..., 3] > 0
    if not m.any():
        return out
    c = out[m][:, :3].astype(np.int32)
    p = pal.astype(np.int32)
    wgt = np.array([3, 4, 2])
    d = (((c[:, None, :] - p[None, :, :]) ** 2) * wgt).sum(-1)
    out[..., :3][m] = pal[d.argmin(1)]
    return out
