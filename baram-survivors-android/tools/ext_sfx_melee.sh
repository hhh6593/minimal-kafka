#!/bin/bash
# 무사·격투가 외부 타격음 (docs/ext_assets.md 「무사·격투가 타격음」): CC0 원본 두 팩에서 ext_l_*, ext_mk_*.ogg 를 만든다.
#   tools/ext_sfx_melee.sh SRC OUT
# SRC: 37 hits/punches (independent_nu_ljudbank-hits_and_punches.7z 를 푼 hits/) 와 swishes.zip 을 푼 swishes/ 가 있는 폴더
# OUT: 오디오 원본의 sfx 폴더 (prepare_assets.py 가 그대로 manifest 에 올린다)
set -e
SRC=$1; O=$2; H=$SRC/hits; W=$SRC/swishes; mkdir -p "$O"
S0="silenceremove=start_periods=1:start_threshold=-36dB"
mk() { out=$1; fg=$2; shift 2; a=(); for i in "$@"; do a+=(-i "$i"); done
  ffmpeg -v error -y "${a[@]}" -filter_complex "$fg" -ac 1 -ar 44100 -c:a libvorbis -q:a 4 "$O/$out.ogg"; }
mk ext_l_stab1 "[0]$S0,highpass=f=700,atrim=0:0.22[a];[1]$S0,highpass=f=900,volume=0.6[b];[a][b]amix=inputs=2:normalize=0,afade=t=out:st=0.12:d=0.1,alimiter=limit=0.89,loudnorm=I=-14:TP=-1" $H/hit15.mp3.flac $W/swish-13.wav
mk ext_l_stab2 "[0]$S0,highpass=f=700,atrim=0:0.22[a];[1]$S0,highpass=f=900,volume=0.6[b];[a][b]amix=inputs=2:normalize=0,afade=t=out:st=0.12:d=0.1,alimiter=limit=0.89,loudnorm=I=-14:TP=-1" $H/hit23.mp3.flac $W/swish-12.wav
mk ext_l_thrust "[0]$S0,asetrate=44100*1.12,aresample=44100,highpass=f=500,afade=t=out:st=0.08:d=0.06,loudnorm=I=-15:TP=-1" $W/swish-11.wav
mk ext_l_sweep "[0]$S0[a];[1]$S0,adelay=40,volume=0.8[b];[a][b]amix=inputs=2:normalize=0,highpass=f=180,afade=t=out:st=0.18:d=0.08,loudnorm=I=-15:TP=-1" $W/swish-7.wav $W/swish-9.wav
for p in "ext_mk_jab1 hit10" "ext_mk_jab2 hit28" "ext_mk_jab3 hit31"; do set -- $p
  mk $1 "[0]$S0,highpass=f=90,atrim=0:0.2,afade=t=out:st=0.1:d=0.1,alimiter=limit=0.89,loudnorm=I=-14:TP=-1" $H/$2.mp3.flac; done
mk ext_mk_heavy "[0]$S0,atrim=0:0.4,bass=g=5:f=110,afade=t=out:st=0.22:d=0.18[a];[1]$S0,asetrate=44100*0.8,aresample=44100,volume=0.7[b];[a][b]amix=inputs=2:normalize=0,alimiter=limit=0.89,loudnorm=I=-13:TP=-1" $H/hit37.mp3.flac $W/swish-3.wav
mk ext_mk_palm "[0]$S0,asetrate=44100*0.9,aresample=44100,atrim=0:0.45,bass=g=6:f=90,afade=t=out:st=0.25:d=0.2[a];[1]$S0,asetrate=44100*0.85,aresample=44100,volume=0.9[b];[b][a]amix=inputs=2:normalize=0,alimiter=limit=0.89,loudnorm=I=-13:TP=-1" $H/hit22.mp3.flac $W/swish-7.wav
