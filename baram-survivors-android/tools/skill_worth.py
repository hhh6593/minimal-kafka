#!/usr/bin/env python3
"""기술 값 실측표 (web/js/worth.js) 만들기.

측정: 테스트 서버에서 직업 × 진영(없음/정파/사파)마다 익힐 수 있는 공격 기술을 다섯씩 배치해(수동 배치) 레벨 32, 8단으로 세우고
허수아비 보스(죽지 않음) 20초, 몬스터 떼 24(체력 ×4, 매초 채움) 20초를 쳐서 기술마다 준 피해(G.dealt.byB / by)를 잰다.
한 줄 JSON씩: {cls, side, bby, bT, cby, cT, kit}. (scratchpad의 fx2.js가 그 측정기)

사용: python3 tools/skill_worth.py worth.txt [kit.txt ...] > web/js/worth.js
둘째 파일부터는 자동 추천 열두 칸 그대로 친 측정: 합격(이중공격+백호참 같은 짝)과 특성처럼 다른 기술과 어울려 나는 피해가 있어,
열두 칸 안에서 잰 값이 있으면 홀로 잰 값보다 그것을 쓴다 (이중공격: 홀로 초당 256, 열두 칸 안에서 1600).
"""
import json, sys, statistics as st

CLS = ['warrior', 'rogue', 'mage', 'poet', 'archer', 'lancer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper']
acc = {}  # (side, cls, id) -> [crowd dps list, boss dps list]
kitacc = {}
for fi, fn in enumerate(sys.argv[1:]):
  for line in open(fn):
    try:
        j = json.loads(line)
    except ValueError:
        continue
    if j.get('dead') or j.get('errs') or 'cby' not in j:
        continue
    side = '' if j['side'] == '-' else j['side']
    c = CLS[j['cls']]
    ids = [x.split(':')[0] for x in j['kit'].split()]
    for i in ids:
        a = (acc if fi == 0 else kitacc).setdefault((side, c, i), [[], []])
        a[0].append((j['cby'] or {}).get(i, 0) / max(1, j['cT']))
        a[1].append((j['bby'] or {}).get(i, 0) / max(1, j['bT']))
# 묶음 측정만 있는 기술은 같은 직업·진영에서 둘 다 잰 기술의 (열두 칸 / 묶음) 중앙값을 곱해 맞춘다 (0.5~3배)
ratio = {}
for (side, c, i), kv in kitacc.items():
    g = acc.get((side, c, i))
    if not g:
        continue
    for w in (0, 1):
        gm, km = st.mean(g[w]), st.mean(kv[w])
        if gm >= 5 and km >= 5:
            ratio.setdefault((side, c, w), []).append(km / gm)
for (side, c, i), v in list(acc.items()):
    if (side, c, i) in kitacc:
        continue
    acc[(side, c, i)] = [[x * min(3, max(0.5, st.median(ratio.get((side, c, w), [1])))) for x in v[w]] for w in (0, 1)]
for k, v in kitacc.items():
    acc[k] = v  # 열두 칸 안의 값이 먼저
out = {}
for (side, c, i), (cr, bo) in sorted(acc.items()):
    if max(st.mean(cr), st.mean(bo)) < 5:  # (허수아비 앞에서 못 쓰는 기술(돌진 등): 표에서 빼고 어림값으로)
        continue
    T = out.setdefault(side, {'v': {}, 'n': {}})
    key = f'{c}:{i}' if i.startswith('x_') else i
    T['v'][key] = [round(st.mean(cr)), round(st.mean(bo))]
for side, T in out.items():
    for c in CLS:
        mine = [v for k, v in T['v'].items() if (k.split(':')[1] if ':' in k else k) and (k.startswith(c + ':') or (':' not in k and k in {i for (s, cc, i) in acc if cc == c and s == side}))]
        cs = [v[0] for v in mine if v[0] > 0] or [1]
        bs = [v[1] for v in mine if v[1] > 0] or [1]
        T['n'][c] = [round(st.median(cs)) or 1, round(st.median(bs)) or 1]
print('// 기술 값 실측표: tools/skill_worth.py가 만든다 (레벨 32, 8단, 몬스터 떼 24와 허수아비 보스에 20초씩 홀로 친 초당 피해).')
print('// v: 기술 → [떼 피해, 보스 피해], n: 직업 → 그 직업 기술들의 중앙값 (game.js skillVal이 진영에 따라 섞는다).')
print('export const SKILL_WORTH = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';')
