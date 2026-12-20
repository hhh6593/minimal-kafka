#!/usr/bin/env python3
"""연 배경 음악을 원본 음질에 가깝게 (화질 되살림 2026-12-05).

The game's BGM were made for the APK's size: loudness-normalised, folded to mono, 22050 Hz, Vorbis -q:a 1 (about 35 kbps,
prepare_assets.py and repack_from_apk.py yzone_add). The size limit is gone (the build ships as a split 7z) and the music is
streamed (audio.js: an Audio element, or the app's native player), not decoded whole into memory, so a higher bitrate costs
no memory and no lag. This re-encodes, from 연's own clips (Sounds.unity3d, decoded by UnityPy as WAV), only the tracks whose
source is clearly better than what ships: 44100 Hz stereo at 60 kbps or more. The others (22050 Hz, 25 to 45 kbps in 연
itself, and the nx_/bs_ tracks whose sources are not on disk) stay as they are: nothing is upsampled.

Each is kept at the source's own rate and channels, with the same loudness as before (loudnorm I=-18, so the mix with the
untouched tracks does not jump), at a Vorbis quality under the source's bitrate:
    source >= 100 kbps -> q3 (about 100 here), >= 88 -> q2 (about 90), >= 70 -> q1.5 (about 75), else q1 (about 65).

    bgm_hq.py SOUNDS_UNITY3D GEAR_DIR [clip ...]   -> GEAR_DIR/ybgm_hq/<clip>.ogg  (repack_from_apk.py ybgm_hq_add copies them over)
"""
import os
import subprocess
import sys
import tempfile

MIN_KBPS = 60


def main(bundle, gear, *only):
    import UnityPy
    out = os.path.join(gear, 'ybgm_hq')
    os.makedirs(out, exist_ok=True)
    env = UnityPy.load(bundle)
    n = 0
    with tempfile.TemporaryDirectory() as tmp:
        for o in env.objects:
            if o.type.name != 'AudioClip':
                continue
            d = o.read()
            name = d.m_Name
            if only and name not in only:
                continue
            if not only and not name.lower().startswith('bgm'):
                continue
            ln = getattr(d, 'm_Length', 0) or 0
            size = d.m_Resource.m_Size if hasattr(d, 'm_Resource') else 0
            kbps = size * 8 / ln / 1000 if ln else 0
            if d.m_Frequency < 44100 or d.m_Channels < 2 or kbps < MIN_KBPS:
                continue
            q = 3 if kbps >= 100 else 2 if kbps >= 88 else 1.5 if kbps >= 70 else 1
            for _, data in d.samples.items():
                wav = os.path.join(tmp, name + '.wav')
                open(wav, 'wb').write(data)
                dst = os.path.join(out, name + '.ogg')
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-af', 'loudnorm=I=-18:TP=-1.5:LRA=11',
                                '-ar', str(d.m_Frequency), '-ac', str(d.m_Channels), '-c:a', 'libvorbis', '-q:a', str(q), dst], check=True)
                os.remove(wav)
                print(f'{name}: {kbps:.0f} kbps {d.m_Frequency} Hz x{d.m_Channels} -> q{q} {os.path.getsize(dst) * 8 / ln / 1000:.0f} kbps')
                n += 1
                break
    print(n, 'tracks')


if __name__ == '__main__':
    main(*sys.argv[1:])
