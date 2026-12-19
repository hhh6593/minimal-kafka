#!/bin/bash
# 차사 개편 (2026-12-19) 효과음: CC0 칼 소리를 잘라 ext_rp_*.ogg 로 (docs/ext_assets.md '차사 칼 소리').
#   reaper_sfx.sh SRC OUT
# SRC: 받은 팩을 푼 곳 (sw20/a/'sword - StarNinjas'/sword.N.ogg, sw20/b/sword_clash.N.ogg,
#      tinysized/sfx-cc0/*.wav, weapons-apparel/sfx/*.wav). OUT: 만들 곳 (GEAR_DIR/ext_sfx, 그 뒤 repack이 assets/audio/sfx/ 로).
# 앞 무음은 잘라 바로 터지게, 낮은 웅웅거림은 걷어 날카롭게(highpass), 끝은 흐리게, 소리 크기는 -16 LUFS (다른 ext_* 와 같음).
set -e
SRC="$1"; OUT="$2"; mkdir -p "$OUT"
SN="$SRC/sw20/a/sword - StarNinjas"; TS="$SRC/tinysized/sfx-cc0"; WA="$SRC/weapons-apparel/sfx"
cut() { # in start len hp rate out
  ffmpeg -v error -y -i "$1" -af "atrim=start=$2:duration=$3,asetpts=N/SR/TB,highpass=f=$4,asetrate=44100*$5,aresample=44100,afade=t=out:st=$(python3 -c "print(round($3/$5-0.06,3))"):d=0.06,loudnorm=I=-16:TP=-1.5:LRA=7" -ac 1 -c:a libvorbis -q:a 4 "$6"
}
# 휘두름이 몬스터를 가르는 짧은 쇳소리 셋 (연타 타격음, 번갈아)
cut "$SN/sword.3.ogg" 0.025 0.26 500 1.06 "$OUT/ext_rp_cut1.ogg"
cut "$SN/sword.6.ogg" 0.005 0.24 500 1.12 "$OUT/ext_rp_cut2.ogg"
cut "$SN/sword.4.ogg" 0.04 0.24 500 1.0 "$OUT/ext_rp_cut3.ogg"
# 발도: 칼집에서 뽑히는 '스릉'
cut "$WA/knife-unsheathe-03.wav" 0.09 0.36 350 1.08 "$OUT/ext_rp_draw.ogg"
# 납도와 늦게 터지는 베기: 칼집에 꽂히는 '착' 뒤에 쇠가 우는 '칭'
# (짧은 딸깍 소리라 -16 LUFS로 맞추면 평균이 -29dB로 묻혀서, 맞춘 뒤 7dB 올리고 봉우리는 -1dB에서 누름: 기술 소리처럼 크기 맞춤을 받지 않는 키)
T=$(mktemp -d)
ffmpeg -v error -y -i "$WA/knife-sheathe-02.wav" -af "atrim=start=0.12:duration=0.2,asetpts=N/SR/TB,highpass=f=400" -ac 1 -ar 44100 "$T/a.wav"
ffmpeg -v error -y -i "$WA/sword-knife-clash-13.wav" -af "atrim=start=0.01:duration=0.42,asetpts=N/SR/TB,highpass=f=900,asetrate=44100*1.12,aresample=44100,adelay=55,volume=0.8" -ac 1 -ar 44100 "$T/b.wav"
ffmpeg -v error -y -i "$T/a.wav" -i "$T/b.wav" -filter_complex "amix=inputs=2:duration=longest:normalize=0,afade=t=out:st=0.36:d=0.1,loudnorm=I=-16:TP=-1.5:LRA=7,volume=7dB,alimiter=limit=0.89:level=false" -ac 1 -c:a libvorbis -q:a 4 "$OUT/ext_rp_iai.ogg"
rm -rf "$T"
ls -la "$OUT"/ext_rp_*.ogg
