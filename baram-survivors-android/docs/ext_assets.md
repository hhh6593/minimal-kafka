# 외부 리소스 출처와 라이선스

게임에 넣는 외부 그림은 라이선스가 확인된 것만 쓴다(CC0 우선, CC-BY는 아래 표기를 지킨다). 원본 파일은 저장소에 넣지 않고
GEAR_DIR/ext_cc0/<팩>/ 에 둔다. 출처 페이지의 라이선스 문구를 직접 확인한 것만 적는다.

| 팩 (GEAR_DIR/ext_cc0/) | 제목, 만든 이 | 출처 | 라이선스 | 쓰는 곳 |
|---|---|---|---|---|
| aura_oga_soluna-aura38 | Explosion effects and more (Aura38.png), Soluna Software | https://opengameart.org/content/explosion-effects-and-more | CC0 (CC0 / CC-BY 3.0 중 CC0로 받음) | 무한장 발밑 빛 「푸른 기염」 (tools/muhancos.json gold) |
| aura_oga_auras (002_fire.gif) | Auras, Kutejnikov | https://opengameart.org/content/auras | CC0 | 격투가 9차 패시브 「기 폭발」의 금빛 기 (tools/passive9_fx.json p9_monk, 0.38배) |

## 콜라보 무기 참고 사진 (원본 파일은 저장소 밖 $S/ref, 곧게 편 것은 GEAR_DIR/collab_ref/)

사용자가 이 오프라인 게임에서 콜라보 그림을 원작에 맞춰 써도 된다고 허락받았다고 함 ("이런 오프라인 게임에서는 써도 된다고 모두 허락받음").
사진은 그대로 넣지 않고 줄여서 도트를 다시 찍는 바탕으로만 쓴다 (tools/collab_refs.py, tools/collab_px.py).

| 무기 | 사진 | 출처 |
|---|---|---|
| 탄지로, 젠이츠 | r1.png (귀멸의 칼날 일륜도 사진) | 사용자가 보낸 이미지 (gstatic) |
| 참월 | r2.png (블리치 참월) | 사용자가 보낸 이미지 (gstatic) |
| 철쇄아 | r3.png (이누야샤 철쇄아) | 사용자가 보낸 이미지 (gstatic) |
| 이노스케 | ino.jpg | https://d3524jlyu2md0e.cloudfront.net/a2/1648679419576.jpeg (truekatana 상품 사진) |
| 유운 | playful.png | http://swordslice.com/cdn/shop/files/Untitleddesign_126_1.png (무늬만 참고) |
| 풍마수리검 | 없음 | 쓸 만한 사진·도트를 못 찾아, 손에 든 그림은 원작 GM진'청월표창 그대로(색만 짙은 강철) |

## 콜라보 무기 오라와 전용 기술 (tools/collab_fx.py → GEAR_DIR/yfx_ext/ca_*, cs_*; 원본은 GEAR_DIR/ext_cc0/)

2026-12-10 사용자 "직접그리지말고 이것도 외부 리소스 참고", "원작이랑 잘 어울리는 이펙트를 더 찾아봐". 모두 opengameart 페이지에서 라이선스 확인 (Slash Hit 01만 CC-BY, 나머지 CC0).

| 팩 (GEAR_DIR/ext_cc0/) | 제목, 만든 이 | 출처 | 쓰는 곳 |
|---|---|---|---|
| aura_oga_auras (001_fire, 002_fire, 003_blue, 004_purple) | Auras, Kutejnikov | https://opengameart.org/content/auras | 젠이츠 전기 고리(003 노랑), 이노스케 날 선 고리(001 강철빛), 철쇄아(004 금빛), 참월(002 검붉은), 유운(003 검붉은), 풍마수리검(004 은빛) |
| more/para-fx1 (particlefx_09) | Animated Particle Effects 1, para | https://opengameart.org/content/animated-particle-effects-1 | 탄지로 불꽃 고리 오라 (원본 아래쪽 연두빛을 불꽃 색 띠로 다시 칠함) |
| more/para-fx2 (fire_01) | Animated Particle Effects 2, para (받은 묶음 이름 para_CC0_particlefx-2.zip, CC0) | https://opengameart.org/content/animated-particle-effects-2 | 렌고쿠 연옥: 돌진한 길에 솟는 불길 (끝의 초승달은 Slash Effect Collection Circular를 불꽃 띠로) |
| more/water-magic-effect (03, 04) | Water Magic Effect, Cethiel | https://opengameart.org/content/water-magic-effect | 물의 호흡 일의 형 |
| fx_oga_electric (electric.png) | Electric | https://opengameart.org/content/electric | 벽력일섬 번개 줄기(노랑) |
| more/radial-lightning (spark_radial_spritesheet_13rice_0) | Radial Lightning Effect, 13rice | https://opengameart.org/content/radial-lightning-effect | 흑섬(검은 심에 붉은 테) |
| more/gothicvania-magic9 (spritesheets/Lightning.png) | Gothicvania Magic Pack 9, ansimuz | https://opengameart.org/content/gothicvania-magic-pack-9 | 벽력일섬 끝: 내리꽂히는 번개와 땅 튐(푸른 끝도 노랗게); 정파 무공 천뢰신공 xt_cheonroe (두 배로 키우고 금빛 번짐과 곁가지 번개를 더함, 연의 거목 k_p_geomok 대신) |
| more/elec-disintegrate (disintegrate03~06) | Electrical Disintegration Animation, superjoe | https://opengameart.org/content/electrical-disintegration-animation | 젠이츠 몸을 감싸는 전기 (오라 두 번째 겹 ca_spark, 노랗게) |
| fx_oga_slashcoll (Lunge Thrust, Circular) | Slash Effect Collection | https://opengameart.org/content/slash-effect-collection | 바람의 상처 금빛 줄기, 월아천충 초승달 |
| more/slash-hit-gustavo (vfx_slash1~6) | Slash Hit 01 animation vfx, gustavoplima (**CC-BY 4.0**, web/CREDITS.txt 에 이름 표기, APK assets/www 에 들어감) | https://opengameart.org/content/slash-hit-01-animation-vfx | 짐승의 호흡: 톱니 이빨 자국 둘(쪽빛 은빛) |
| more/light-magic-effect (LightEffect_16~20) | Light Magic Effect, Cethiel | https://opengameart.org/content/light-magic-effect | 풍마수리검 회전 바람개비(은빛) |
| more/kenney-particle (trace_07, light_01) | Particle Pack, Kenney | https://opengameart.org/content/particle-pack-80-sprites (팩 안 License.txt: CC0) | 졸트라크 흰 빛줄기(눕혀 늘임), 프리렌 발밑 흰 푸른 마법진(돌림) |
| more/kenney-particle (magic_03, star_06·07·08, scratch_01, twirl_01·02, circle_05, flame_01~06) | Particle Pack, Kenney | 위와 같음 (CC0) | 아카자 파괴살 나침(눈꽃 나침반)·주먹 자국, 시노부 독침, 조로 삼도류 세 줄, 리바이 회전, 이타치 만화경 사륜안(붉은 눈동자에 소용돌이 셋을 곡옥처럼), 아마테라스 검은 불꽃(검게 칠하고 검붉은 테) |
| more/pvfx-reticle (telegraphs/lock-on-reticle) | PVFX Foundry 1.3.0, nerijs (https://nerijs.itch.io, 팩 안 LICENSE.txt: CC0 1.0) | itch.io nerijs PVFX Foundry | 나나미 칠 대 삼: 몸의 칠 대 삼 자리를 겨누는 금빛 조준선 (cs_reticle, 금빛으로 칠하고 도트 두 배). 2026-12-11 사용자 "금빛 균열이랑 조준선 합치면" — 균열은 xe_crack |
| holy/holy-sword-fall, holy/sanctuary, holy/holy-nova, status/power-up-aura → fz_cheongang, fz_cheongblade(떨어지는 칼 한 칸, 도트 세 배), fz_jungring, fz_jungnova, fz_jungaura | PVFX Foundry 1.3.0, nerijs (팩 안 LICENSE.txt: CC0 1.0) | https://nerijs.itch.io/pvfx-foundry | 정파 진영 무공 (web/js/faction.js): 떨어지는 금빛 천강검, 발밑 정기진, 금빛 기의 고리, 정기 충만의 기. tools/faction_fx.py 가 lit/grid 시트를 잘라 도트 두 배로 (2026-12-19) |
| shadow/blood-nova, shadow/blood-slash, status/berserk, shadow/crimson-mist → fz_hyeolpok, fz_saslash, fz_saaura, fz_crimson | 같음 (CC0 1.0) | 같음 | 사파 진영 무공: 혈폭, 혈흔 베기, 붉은 마기, 핏빛 안개. 갈색 땅에 묻히지 않게 빛만 1.6~1.9배 (tools/faction_fx.py) |
| ext_anime/kny/Tanjiro_using_Tenth_Form.gif (216~236번 칸) | 귀멸의 칼날 애니 10형 생생유전 장면 (원작사 허락: 개인 로컬 게임, 사용자 전언 2026-12-11; **git 밖, 로컬 빌드에만**) | https://static.wikia.nocookie.net/kimetsu-no-yaiba/images/5/5f/Tanjiro_using_Tenth_Form.gif | 탄지로 생생유전: 사람 손이 안 찍힌 휘감는 물줄기 → 용 머리 (cs_seisei, 밝기로 바탕 빼고 채도·알파 올림) |
| more/explosion-effects-and-more (Effect95, Explosion03) | Explosion effects and more, Soluna Software (CC0로 받음) | https://opengameart.org/content/explosion-effects-and-more | 익스플로전 붉은 마법진과 큰 불덩이; 붉은 마법진 고리(cs_circle_r, Effect95)는 2026-12-14부터 요리이치 해의 호흡 오라(발밑에서 퍼지는 붉은 해무리, 금빛 쪽으로 조금 물들임, 렌고쿠의 불꽃 혀 g_china와 나눠 쓰지 않게) |
| (연 자체) o_r_swaefly | 연 도적 묵마수리검'쇄 | 원작 | 풍마수리검이 날아갔다 돌아옴 |

## 진영 오라 (tools/collab_fx.py → GEAR_DIR/yfx_ext/sd_*; 2026-12-12 사용자 후보 중 정파 2, 사파 3, 9차 솟는 기운)

**2026-12-17 바뀜**: 사파 오라는 연 원본 기술 그림으로 (game.js SIDE_AURA, SIDE_RISE: o_mk_yeonok, 9차 o_w_heukaura), sd_aura_sa와 sd_rise_sa는 쓰지 않음.
정파 오라는 전후 비교 뒤 사용자 "정파 오라는 기존걸로 유지"로 **sd_aura_jung, sd_rise_jung을 계속 씀** (아래 표 첫째 줄과 셋째 줄의 정파 몫).

| 팩 (GEAR_DIR/ext_cc0/) | 제목, 만든 이 | 출처 | 쓰는 곳 |
|---|---|---|---|
| more/cosmic-time (2번 묶음 마지막 칸) | Cosmic Time Magic Effect, Cethiel (CC0) | https://opengameart.org/content/cosmic-time-magic-effect | 정파 오라 sd_aura_jung: 금빛 나침 문양진을 바닥에 눕혀 돌림 |
| more/fire-wrath (SD 5번 묶음 셋째·넷째 칸) | Fire Wrath Magic Effect, Cethiel (CC0) | https://opengameart.org/content/fire-wrath-magic-effect | 사파 오라 sd_aura_sa: 핏빛 불고리 |
| aura_oga_soluna-aura38 (Aura38) | Explosion effects and more, Soluna Software (CC0) | https://opengameart.org/content/explosion-effects-and-more | 9차 솟는 기운 sd_rise_jung (금빛), sd_rise_sa (핏빛) |

## 진영 무공 직업 계열별 그림 (tools/collab_fx.py → yfx_ext/sm_<무공>_<계열>; 2026-12-12 사용자 "무공 이펙트 후보" 16안)

검(전사·도적·무사·차사) 권(격투가·도깨비) 술(주술사·도사·마도사·천인) 궁(궁사). 2026-12-12 opengameart 페이지에서 라이선스 다시 확인.

| 팩 (GEAR_DIR/ext_cc0/) | 제목, 만든 이, 라이선스 | 출처 | 쓰는 곳 |
|---|---|---|---|
| fx_oga_weaponslash (Classic/1, Alternative 3/5) | Weapon Slash - Effect, Cethiel, CC0 | https://opengameart.org/content/weapon-slash-effect | 천강진기 검 (세 갈래 금빛 칼기), 흡성대법 검 (여섯 줄기 칼기가 빨려 듦) |
| more/earth-impact (x/2, x/3) | Earth Impact - Magic Effect, Cethiel, CC0 | https://opengameart.org/content/earth-impact-magic-effect | 천강진기 권 (금빛 문양 땅울림), 흡성대법 권 (핏빛 가시) |
| more/light-magic-effect | Light Magic Effect, Cethiel, CC0 | (위 표) | 천강진기 술 (빛의 별 폭발) |
| more/pure-projectile | Pure Projectile - Magic Effect, Cethiel, CC0 | https://opengameart.org/content/pure-projectile-magic-effect | 천강진기 궁 (팔방 빛화살) |
| more/elemental-weapons (Light) | Elemental Weapons - Effect, Cethiel, CC0 | https://opengameart.org/content/elemental-weapons-effect | 천뢰신공 검 (내리꽂히는 빛의 검) |
| more/radial-lightning (spark_03) | Radial Lightning Effect, CC0 | https://opengameart.org/content/radial-lightning-effect | 천뢰신공 권 (금빛 번개 회오리) |
| more/pixel-lightning-marco (Lightning_Yellow_0) | Pixel Lightning, marco-l (**CC-BY 4.0**, web/CREDITS.txt 에 이름 표기) | https://opengameart.org/content/pixel-lightning | 천뢰신공 궁 (꺾여 내리치는 벼락) |
| more/arcane (06) | Arcane Magic Effect, Cethiel, CC0 | https://opengameart.org/content/arcane-magic-effect | 흡성대법 술 |
| more/cosmic-time (5) | Cosmic Time Magic Effect, Cethiel, CC0 | (위 표) | 흡성대법 궁, 흡성대법 검 끝의 감김 |
| more/fire-wrath (SD/1, SD/2) | Fire Wrath Magic Effect, Cethiel, CC0 | (위 표) | 혈마강림 검 (혈마의 날개), 궁 (핏빛 불바다) |
| aura_oga_auras (002_fire) | Auras, Kutejnikov, CC0 | (위 표) | 혈마강림 권 |
| fx_oga_plasma (Plasma Giga Shockwave) | RC Art Plasma Electric Animations, CC0 | https://opengameart.org/content/plasma-electric-effect-animations | 혈마강림 술 (핏빛 충격파) |

### 강화 무공 (금강불괴, 천마신공) 와 진영 오의 (sd_ougi_jung, sd_ougi_sa; 진영 오의 쪽은 아래 계열별 오의 참고)

2026-12-12 opengameart 페이지에서 라이선스 확인.

| 팩 (GEAR_DIR/ext_cc0/) | 제목, 만든 이, 라이선스 | 출처 | 쓰는 곳 |
|---|---|---|---|
| fx_oga_weaponslash (Classic/3) | Weapon Slash - Effect, Cethiel, CC0 | (위 표) | 금강불괴 검 (도는 금빛 칼기) |
| more/cosmic-time (1, 3) | Cosmic Time Magic Effect, Cethiel, CC0 | (위 표) | 금강불괴 권, 궁 |
| aura_oga_auras (003_blue 금빛 물들임, 001_fire 핏빛) | Auras, Kutejnikov, CC0 | (위 표) | 금강불괴 술, 혈마오의 |
| more/fire-wrath (SD/3) | Fire Wrath Magic Effect, Cethiel, CC0 | (위 표) | 천마신공 검 |
| more/magic-flame | magic flame, CC0 | https://opengameart.org/content/magic-flame | 천마신공 권 |
| more/blood-magic-effect | Blood - Magic Effect, Cethiel, CC0 | https://opengameart.org/content/blood-magic-effect | 천마신공 술 |
| more/fire-fx-mikodrak (fire_1_40_black) | Fire FX - Burning Fire Animation, mikodrak, CC0 | https://opengameart.org/content/fire-fx-burning-fire-animation | 천마신공 궁 |
| more/hires-slashes (Fumiko mockup wings) | High resolution slash effects, metashinryu, CC0 | https://opengameart.org/content/high-resolution-slash-effects | 천강오의 날개 (후보 1) |

### 계열별 오의 (sd_ougi_<진영>_<계열>, 2026-12-12)

**2026-12-17 바뀜**: 전후 비교 뒤 사용자 "전사, 도적, 궁사, 마도사, 주술사, 도깨비 오의는 기존걸로 유지"로 **아래 그림을 계속 씀**:
sd_ougi_jung_sword_b/_f, sd_ougi_sa_sword, sd_ougi_jung_magic, sd_ougi_sa_magic, sd_ougi_jung_bow, sd_ougi_sa_bow (game.js OUGI_OLD). sd_ougi_sa_fist는 2026-12-17부터 쓰지 않음 (연 k_dk_punish로 바꿈).
정파 권(격투가 등) sd_ougi_jung_fist만 쓰지 않고 연 원본 k_mk_resonance (OUGI_FX). 오의가 열리는 순간은 연 원본 (OUGI_RISE: 정파 k_w_howl, 사파 k_a_inferno).

정파 금빛 (보통 섞기): 검 어검술 (fx_oga_ninja Katana_Pixel, 뒤쪽 반 _b 와 앞쪽 반 _f), 권 호신강기 (fire-fx-mikodrak), 술 금빛 후광 (cosmic-time 2), 궁 금빛 날개 (hires-slashes 날개).
사파 검은 마기 (tools/collab_fx.py sa_ougi): 검 혈마검륜 (카타나를 땅에 눕혀 칼끝 바깥으로 돌림), 권 마기, 술 혈월 (cosmic-time 2 원판을 검붉게), 궁 마익 (날개를 검게, 테만 붉게).
검은 연기는 모두 아래 팩에서 가져와 겹쳐 놓았다.

| 팩 (GEAR_DIR/ext_cc0/) | 제목, 만든 이, 라이선스 | 출처 | 쓰는 곳 |
|---|---|---|---|
| fx_oga_ninja (Katana_Pixel) | Ninja Throwing Items Kit, CC0 | https://opengameart.org/content/ninja-throwing-items-kit-32x32 | 어검술, 혈마검륜 칼 |
| more/spring-vfx (springvfxpack.zip, 20250519bloomingSakura-Sheet 앞 10칸) | Spring VFX Pack, Gabriel "tiopalada" Lima, CC0 (팩 안 README.html) | OpenGameArt (tiopalada) | 화산파 이십사수매화검법 꽃잎 sx_sakura (꽃송이 칸은 뺌); 콜라보 청명 이십사수매화검법 매화 송이 cs_maehwa (같은 시트 10~27칸, 꽃송이 칸) |
| more/kenney-particle (smoke_01·02·04·05·07, spark_01) | Particle Pack, Kenney, CC0 (팩 안 License.txt) | (위 표) | 사파 오의 검은 마기 연기, 붉은 불씨 |

### 9차 문파 절기 22개 (tools/collab_fx.py sx_*, tools/fx_ext_sheets.py xs_*)

2026-12-12 사용자 "이런 겹치는 상황 안 나오게 잘 검토해": 절기마다 다른 기술, 격, 레이드 기믹, 이스터에그가 쓰지 않는 제 그림만 쓴다 (남의 그림을 물들인 것도 겹침으로 친다).
라이선스 문구를 팩 안 파일이나 받아 둔 출처 페이지에서 직접 확인한 팩만 썼다.

| 팩 (GEAR_DIR/ext_cc0/) | 제목, 만든 이, 라이선스 | 출처 | 쓰는 곳 |
|---|---|---|---|
| more/free-pixel-fx-codemanu (01·03·04·07·08·10·12·13·14·16·17·18·20) | Free Pixel FX, CodeManu, 퍼블릭 도메인 (팩 안 README.txt) | itch.io CodeManu | 운룡 구름, 영사장 독기, 백보 기 모음, 항룡 장풍, 태극 원, 백보 고리, 구음 내상, 혈하 소용돌이, 만천 표창, 사양 지는 해, 합마공 독기, 탈명 넋불, 만천 독 |
| more/explosion-effects-and-more (Explosion21) | Explosion effects and more, Soluna Software (CC0) | (위 표) | 후예사일 떨어지는 해 |
| more/earth-impact (x/1, x/5) | Earth Impact, Cethiel, CC0 | (위 표) | 구음백골조 내리찍은 금, 석병팔진 돌 |
| more/elemental-weapons (Nature·Fire·Blood·Ice) | Elemental Weapons, Cethiel, CC0 | (위 표) | 만고 독시, 후예 해살, 규화침 바늘, 만천 비수 (2026-12-17부터 은빛 그대로와 독빛으로 물들인 것을 섞어 암기비로, 사천당가 네 날 표창 sx_phantom 과 함께), 태극 창; 도적 정파 6차 정심어검의 날아가는 검 (같은 비수를 정파 청백으로 물들여) |
| more/arcane (01·03·04·05) | Arcane Magic Effect, Cethiel, CC0 | (위 표) | 천마 마기·군림보, 강시 넋, 만고 고독 터짐 |
| more/cosmic-time (4) | Cosmic Time Magic Effect, Cethiel, CC0 | (위 표) | 항룡 금빛 충격 고리 |
| more/pixel-art-sword-slash | Pixel art sword slash effect, tbbk, CC0 (출처 페이지 라이선스 그림 cc0) | https://opengameart.org/content/pixel-art-sword-slash-effect | 구음백골조 할큄 |
| more/kenney-particle (light_03) | Particle Pack, Kenney, CC0 | (위 표) | 불광보조 부처 빛 |
| more/kenney-particle (twirl_03, slash_01, slash_04) | Particle Pack, Kenney, CC0 | (위 표) | 사파 파생 혈풍돌격의 칸마다 도는 피바람 (sx_bloodwhirl), 혈월일섬의 붉은 초승달 (sx_bloodmoon), 혈풍일섬의 피 베기 (sx_bloodslash): 기술마다 하나 |
| ext_df/xoxd (p1355_1·4·5·6·8, p1365_3·4·7) | 사용자가 상호 사용허락을 받아 가져온 효과 GIF (git 밖) | 사용자 전달 | 혈하 창·핏자국, 탈명 혼, 혈도 칼날, 소요 기둥, 벽력 폭발·갈래, 오뢰 법진 |
| (연 자체) o_w_heukryong, y_suhyo, rx_skyring | 연 원본 중 쓰지 않던 그림 | 원작 | 천마 검은 급류, 사양 붉은 찌르기, 규화침 터짐 |

## 외부 효과음 (2026-12-14, 원본은 GEAR_DIR/ext_cc0/snd/, 잘라서 ogg로 assets/audio/sfx/ext_*.ogg)

연 원본에 없는 순간(개전 뿔나팔, 시상 팡파르, 징)만 채운다. 모두 opengameart 페이지에서 CC0 확인. 자른 구간은 ffmpeg로 끝을 흐리게 하고 소리 크기를 -16 LUFS로 맞춤.

| 키 | 원본 파일, 자른 구간 | 제목, 만든 이 | 출처 | 라이선스 | 쓰는 곳 |
|---|---|---|---|---|---|
| ext_horn | war_horns.wav 0~6초 | War Horns, Eldritch Grim | https://opengameart.org/content/war-horns | CC0 | 쟁, 대항전 셈이 0이 될 때 |
| ext_drums | horde_war_drums_by_william_hector.wav 0~7.4초 | Horde War Drums loop, William Hector | https://opengameart.org/content/horde-war-drums-loop | CC0 | 쟁, 대항전 셈 2에서 전고 |
| ext_fanfare1 | 10 fanfares.ogg 0~5초 | 10 Fanfares, Spring Spring | https://opengameart.org/content/10-fanfares | CC0 (CC-BY, CC-BY-SA, OGA-BY와 함께 걸린 것 중 CC0로 받음) | 우승 시상 (금메달) |
| ext_fanfare2 | 같은 파일 20.5~25초 | 같음 | 같음 | 같음 | 준우승, 4강 시상, 레이드 클리어 |
| ext_gong | gong_01.ogg | 100 CC0 SFX, rubberduck | https://opengameart.org/content/100-cc0-sfx | CC0 | 시상 끝, 승급 알림 |
| ext_bell | bell_03.ogg | 같음 | 같음 | CC0 | 칭호 획득, 명예 등급 상승 |
| ext_fz_jung | bell_02.ogg(0.78배 느리게) + metal_04.ogg | 100 CC0 SFX, rubberduck | https://opengameart.org/content/100-cc0-sfx | CC0 | 정파 진영 기술의 정기진 (ffmpeg로 섞음, 2026-12-19) |
| ext_fz_cheongang | gong_02.ogg + slam_02.ogg + bell_01.ogg 꼬리 | 같음 | 같음 | CC0 | 천강검이 땅에 박힐 때 |
| ext_fz_sa | metal_02.ogg + splash_02.ogg | 같음 | 같음 | CC0 | 사파 진영 기술의 마기 |
| ext_fz_hyeolpok | splash_01.ogg + slam_03.ogg + weird_05.ogg | 같음 | 같음 | CC0 | 혈폭 |

## 무사·격투가 타격음 (2026-12-19, 직업 매력 개편; 원본 $S/classes/melee/dl, ffmpeg로 앞 무음을 자르고 끝을 흐리게, 소리 크기 맞춤 → assets/audio/sfx/ext_l_*, ext_mk_*.ogg, 표 web/js/melee.js)

두 팩 모두 opengameart 페이지에서 CC0 확인. 원본 둘을 섞은 것은 섞은 원본을 함께 적는다.

| 키 | 원본 | 팩, 만든 이 | 출처 | 라이선스 | 쓰는 곳 |
|---|---|---|---|---|---|
| ext_l_stab1 | hit15 + swish-13 (고역만) | 37 hits/punches, Independent.nu / Swishes Sound Pack, artisticdude | https://opengameart.org/content/37-hitspunches , https://opengameart.org/content/swishes-sound-pack | CC0 | 무사 타격 틱 |
| ext_l_stab2 | hit23 + swish-12 (고역만) | 같음 | 같음 | CC0 | 무사 타격 틱 |
| ext_l_thrust | swish-11 (1.12배 높게) | Swishes Sound Pack | 같음 | CC0 | 무사 찌르기 |
| ext_l_sweep | swish-7 + swish-9 | Swishes Sound Pack | 같음 | CC0 | 무사 휘두르기, 돌진 |
| ext_mk_jab1, 2, 3 | hit10, hit28, hit31 | 37 hits/punches | 같음 | CC0 | 격투가 타격 틱 |
| ext_mk_heavy | hit37 + swish-3 (0.8배 낮게) | 두 팩 | 같음 | CC0 | 격투가 마지막 한 방 |
| ext_mk_palm | hit22 (0.9배) + swish-7 (0.85배) | 두 팩 | 같음 | CC0 | 격투가 장풍, 땅 치기 |

## 끝판 갈래 무기 (2026-12-15, tools/route_weapon_assets.py → GEAR_DIR/yroute_add/; 설정 tools/route_weapons.json)

원작 바람의나라 스타일룸(넥슨 아바타 서버 https://avatar.baram.nexon.com 의 Coordi/RenderAvatar 착용 렌더와 Item/Render 아이템 그림)의 무기.
명품의, 패자의 황금과 같은 길(원작 렌더에서 맨몸과 다른 픽셀을 연 영웅의 손에, 도트 줄임과 갈래 색의 빛)이고 그림은 저장소에 넣지 않는다.
연 무기 가운데 다른 장비가 쓰지 않는 것은 전사, 도적, 주술사, 도사 말고는 용무기의 치장용 사본(용무기 단계와 같은 그림)뿐이라 쓰지 않았다.
고른 기준: 원작 카탈로그(tools/item_catalog.json) 무기 가운데 이름과 같은 그림(별, 각, GM, 행사판)이 게임의 어떤 장비, 연 코디, 원작 그림에도
쓰이지 않은 것(고대마령의적혈명도와 같은 그림인 마령의적화혈명도, 환웅천주와 같은 흑영패주, 연의 암흑지옥도와 같은 지옥도 줄은 뺌).

| 갈래 | 직업 | 게임 이름 | 원작 아이템 | 레이어 |
|---|---|---|---|---|
| 금강불괴 | 전사 | 금강천왕검 | 마하데바의검 | s_mp_rt_kg_w |
| 금강불괴 | 도적 | 금강인왕도 | 인왕산금장환도 | s_mp_rt_kg_r |
| 금강불괴 | 주술사 | 금강항마봉 | 마신금봉 | s_mp_rt_kg_m |
| 금강불괴 | 도사 | 금강천룡장 | 천룡신장9성 | s_mp_rt_kg_p |
| 금강불괴 | 궁사 | 금강대붕노 | 대붕지옥구노 | s_mp_rt_kg_a |
| 금강불괴 | 무사 | 금강수미극 | 삼차극 | s_mp_rt_kg_l |
| 금강불괴 | 격투가 | 금강나한곤 | 금강진곤 | s_mp_rt_kg_mk |
| 금강불괴 | 마도사 | 금강신위봉 | 환웅천단봉'9각 | s_mp_rt_kg_md |
| 금강불괴 | 천인 | 금강진천포 | 금강진포 | s_mp_rt_kg_cl |
| 금강불괴 | 도깨비 | 금강법륜 | 환웅천륜'9각 | s_mp_rt_kg_dk |
| 금강불괴 | 차사 | 금강염라도 | 환웅천명도'9각 | s_mp_rt_kg_rp |
| 천살성 | 전사 | 천살혈익검 | 할로윈천마적혈검 | s_mp_rt_cs_w |
| 천살성 | 도적 | 천살적월도 | 첩홍매화적월도 | s_mp_rt_cs_r |
| 천살성 | 주술사 | 천살마영봉 | 할로윈천마암흑봉 | s_mp_rt_cs_m |
| 천살성 | 도사 | 천살귀면장 | 암령지옥구신장 | s_mp_rt_cs_p |
| 천살성 | 궁사 | 천살암익궁 | 할로윈천마암흑궁 | s_mp_rt_cs_a |
| 천살성 | 무사 | 천살염룡창 | 길림용창 | s_mp_rt_cs_l |
| 천살성 | 격투가 | 천살쇄골곤 | 파천진곤 | s_mp_rt_cs_mk |
| 천살성 | 마도사 | 천살흑우봉 | [달성]천마단봉 | s_mp_rt_cs_md |
| 천살성 | 천인 | 천살혈겸 | 적영구겸9성 | s_mp_rt_cs_cl |
| 천살성 | 도깨비 | 천살쇄혼퇴 | 코뿔소대왕의철퇴 | s_mp_rt_cs_dk |
| 천살성 | 차사 | 천살쌍혼도 | 샤인차사명도 | s_mp_rt_cs_rp |
| 풍운조화 | 전사 | 풍운빙룡검 | GM빙룡검 | s_mp_rt_pw_w |
| 풍운조화 | 도적 | 풍운언월도 | [탐험]오구타이의언월도 | s_mp_rt_pw_r |
| 풍운조화 | 주술사 | 풍운백학봉 | 환인천봉'1각 | s_mp_rt_pw_m |
| 풍운조화 | 도사 | 풍운운학장 | 환인천신장'1각 | s_mp_rt_pw_p |
| 풍운조화 | 궁사 | 풍운비천궁 | 환인천궁'1각 | s_mp_rt_pw_a |
| 풍운조화 | 무사 | 풍운뇌정창 | 쌍극천창 | s_mp_rt_pw_l |
| 풍운조화 | 격투가 | 풍운질풍곤 | 바람태자곤 | s_mp_rt_pw_mk |
| 풍운조화 | 마도사 | 풍운우익봉 | 환인천단봉'1각 | s_mp_rt_pw_md |
| 풍운조화 | 천인 | 풍운월겸 | 환인천구겸'1각 | s_mp_rt_pw_cl |
| 풍운조화 | 도깨비 | 풍운천고 | 환인천주'1각 | s_mp_rt_pw_dk |
| 풍운조화 | 차사 | 풍운요월도 | 풍월요괴고신명도 | s_mp_rt_pw_rp |

## 끝판 갈래 장비 (2026-12-16, tools/route_gear_assets.py → GEAR_DIR/yroute_gear_add/; 설정 tools/route_gear.json)

끝판 갈래 무기와 같은 원작 스타일룸(넥슨 아바타 서버)의 투구, 의상, 방패, 등 아이템. 새 바깥 출처는 없다. 그림은 저장소에 넣지 않는다.
처음 그림(연 코디 하나씩: 작은 머리 장식, 어깨 각반, 손의 기운)이 18등급에 견주어 조잡하다는 말에 바꿨다(web/js/routes.js 머리글).
의상, 투구, 등은 명품의와 같은 길(--hd=2 두 배 장도), 방패는 tools/baram_shield_worn.py의 길(방패 든 맨몸 렌더에서 방패만, 연 사각방패의 손 자리에).
고른 기준: 원작 카탈로그 약 4400개(이름 뿌리마다 하나)의 아이템 그림을 받아 화려함(그린 넓이와 색 수)으로 줄 세우고, 이름과 그림(24×24로 줄여 견줌)이
게임의 장비, 연 코디, 원작 그림 어느 것과도 겹치지 않는 것만. 같은 그림의 색만 바꾼 것(금린효월갑 = 금린천화갑, 멋진극용아천관 = 용아천관,
붉은깃털날개장식 = 좌평대장군날개, 바람청옥방패 = 바람홍옥방패)과 연 코디의 원작(청연신투구 = 쇄자황금투구)은 뺐다.

| 갈래 | 부위 | 게임 이름 | 원작 아이템 | 레이어 |
|---|---|---|---|---|
| 금강불괴 | 투구 | 금강용문투구 | 인왕산용문투구 | s_mp_rt_kg_helm |
| 금강불괴 | 갑옷 | 금강불괴갑 | 태광천신신복10성 | s_mp_rt_kg_armor |
| 금강불괴 | 방패 | 금강호신패 | 고구려상급전투방패 | s_mp_rt_kg_shield |
| 금강불괴 | 망토 | 금강수호익 | 천사날개 | s_mp_rt_kg_cape |
| 천살성 | 투구 | 천살흉각 | 암흑룡인의투구 | s_mp_rt_cs_helm |
| 천살성 | 갑옷 | 천살흑포 | [점핑]부여영웅갑옷(여) | s_mp_rt_cs_armor |
| 천살성 | 방패 | 천살마수 | 귀룡신부 | s_mp_rt_cs_shield |
| 천살성 | 망토 | 천살흑익 | 암흑룡의망토 | s_mp_rt_cs_cape |
| 풍운조화 | 투구 | 풍운익관 | 인어전사투구 | s_mp_rt_pw_helm |
| 풍운조화 | 갑옷 | 풍운백운의 | 환인신의'1성 | s_mp_rt_pw_armor |
| 풍운조화 | 방패 | 풍운기 | 대양의깃발 | s_mp_rt_pw_shield |
| 풍운조화 | 망토 | 풍운비익 | 천사의날개 | s_mp_rt_pw_cape |

## 전장 각인 장비와 사신수 공용 무기 (2026-12-16, tools/perk_look_assets.py → GEAR_DIR/yperk_look_add/, 설정 tools/perk_look.json; tools/seorabeol_weapon_assets.py --set=wp → GEAR_DIR/yperk_wpn_add/, 표 web/js/warperks.js PERK_WEAPON_ART)

끝판 갈래 장비와 같은 원작 스타일룸(넥슨 아바타 서버)의 사신수 아이템과 연 원본 코디·이펙트. 새 바깥 출처는 없다. 그림은 저장소에 넣지 않는다.
사용자 "전장 각인 장비가 또 조잡해 보인다", "사신수 무기는 전 직업 공용", "청룡은 검, 주작은 지팡이처럼 계열 고유의 특징"에 바꿨다.
투구와 현무불괴갑은 명품의와 같은 길(--hd=2), 무기는 한 자루를 열한 직업의 무기 동작에 (칸마다 원작 손을 연의 주먹에: mp.yeon_hands, 치기 칸도 claw).
발밑 오라는 연 원본 이펙트(k_a_thunder, g_china, k_l_wind, o_w_heukaura)를 css 칠로 물들임(items.js SINSU_WEAPON_AURA). 손으로 그린 픽셀은 없다.
후보와 고른 까닭: S/warplan/look/cand_*.png, cand_weapon_type.png (계열마다 2~3개, 실제 게임 렌더).

| 계열 | 부위 | 게임 이름 | 그림 | 레이어 |
|---|---|---|---|---|
| 청룡 | 투구 | 청룡비운투구 | 원작 바람청옥투구 | s_mp_pk_cheong_helm |
| 백호 | 투구 | 백호맹아투구 | 원작 백호모자 | s_mp_pk_baekho_helm |
| 주작 | 투구 | 주작염익투구 | 원작 주작투구(남) | s_mp_pk_jujak_helm |
| 현무 | 투구 | 현무철벽투구 | 원작 흑선투구 | s_mp_pk_hyeonmu_helm |
| 현무 | 갑옷 | 현무불괴갑 | 원작 진'현무불괴갑 | s_mp_pk_hyeonmu_armor |
| 주작 | 망토 | 주작무신의날개 | 연 코디 검붉은 주작 날개(9988244) | (연 코디) |
| 청룡 | 무기(검) | 청룡신검 | 원작 청룡신검 (전사는 원래의 s_cheong) | s_wp_cheong_<직업> |
| 주작 | 무기(지팡이) | (2026-12-16 되돌림) 주작선장 | 연 주작선장 309203 그대로 | 쓰지 않음 |
| 백호 | 무기(창) | (2026-12-16 뺌) 백호무신의창 | 원작 백호무신의창 | 쓰지 않음 |
| 현무 | 무기(둔기) | (2026-12-16 뺌) 현무금봉 | 원작 현사금봉 | 쓰지 않음 |

## 영웅의 무기 줄 (2026-12-15, tools/route_weapon_assets.py --set=yw → GEAR_DIR/yhero_wpn_add/; 설정 tools/hero_weapons.json)

원작 스타일룸의 일만X, 백인X, 천인X, 백만X, [점핑]영웅X 무기(끝판 갈래 무기와 같은 서버, 같은 길). 그림은 저장소에 넣지 않는다.
단마다 그림을 그려 견주어 같은 그림(백만X의영혼)과 색만 조금 바꾼 단, 다른 장비가 이미 쓰는 그림(백만위령선, 백만베기창)은 뺐다(web/js/heroline.js 머리글).
이 줄이 생겨 끝판 갈래 무기 둘의 그림을 바꿨다: 궁사 천살성 [점핑]영웅도살궁 → 할로윈천마암흑궁, 천인 금강불괴 백만멸화포 → 금강진포.

| 직업 | 종류 | 단 (게임 이름 = 원작 이름, 영웅 단은 [점핑]영웅X) | 레이어 |
|---|---|---|---|
| 전사 | 살태도 | 천인살태도, 백만살태도, 영웅살태도 | s_mp_yw_w_3, s_mp_yw_w_4, s_mp_yw_w_5 |
| 도적 | 절단도 | 일만절단도, 백인절단도, 천인절단도, 영웅절단도 | s_mp_yw_r_1, s_mp_yw_r_2, s_mp_yw_r_3, s_mp_yw_r_5 |
| 주술사 | 형벌장 | 일만형벌장, 백인형벌장, 천인형벌장, 백만형벌장, 영웅형벌장 | s_mp_yw_m_1, s_mp_yw_m_2, s_mp_yw_m_3, s_mp_yw_m_4, s_mp_yw_m_5 |
| 도사 | 신령제 | 천인신령제, 백만신령제, 영웅신령제 | s_mp_yw_p_3, s_mp_yw_p_4, s_mp_yw_p_5 |
| 궁사 | 도살궁 | 일만도살궁, 백인도살궁, 천인도살궁, 백만도살궁, 영웅도살궁 | s_mp_yw_a_1, s_mp_yw_a_2, s_mp_yw_a_3, s_mp_yw_a_4, s_mp_yw_a_5 |
| 무사 | 베기창 | 일만베기창, 백인베기창, 천인베기창, 영웅베기창 | s_mp_yw_l_1, s_mp_yw_l_2, s_mp_yw_l_3, s_mp_yw_l_5 |
| 격투가 | 위령선 | 일만위령선, 백인위령선, 천인위령선, 영웅위령선 | s_mp_yw_mk_1, s_mp_yw_mk_2, s_mp_yw_mk_3, s_mp_yw_mk_5 |
| 마도사 | 천구의 | 일만천구의, 백인천구의, 천인천구의, 백만천구의 | s_mp_yw_md_1, s_mp_yw_md_2, s_mp_yw_md_3, s_mp_yw_md_4 |
| 천인 | 멸화포 | 일만멸화포, 천인멸화포, 백만멸화포, 영웅멸화포 | s_mp_yw_cl_1, s_mp_yw_cl_3, s_mp_yw_cl_4, s_mp_yw_cl_5 |
| 도깨비 | 매화도 | 일만매화도, 백인매화도, 천인매화도, 백만매화도 | s_mp_yw_dk_1, s_mp_yw_dk_2, s_mp_yw_dk_3, s_mp_yw_dk_4 |
| 차사 | 대구겸 | 천인대구겸, 백만대구겸 | s_mp_yw_rp_3, s_mp_yw_rp_4 |

## 레이드 보스 장비 (2026-12-19, tools/boss_gear_assets.py → GEAR_DIR/ybossgear_add/)

셋째 판 (사용자 "보스무기인데 이미 기존 무기랑 겹치는것들이 보임"): 예전 바탕(연 코디 무기 레이어, web/js/bossgear_base.js)은 진품, 사냥터 무기, 조합 무기가
이미 쓰는 그림이었다. 이제 보스마다 옛 바람의나라 아이템 그림(imgs/oldbaram_images/itemImage, 구바람 무기와 같은 출처: 옛 바람 원작 그림) 한 장을 고르고,
11직업 연 영웅이 그 직업 무기를 쥐는 손과 무기 선(tools/sinsu_worn.py class_poses)에 칸마다 줄이고 돌려 쥐였다 (weapon_layers의 picture 길).
일부는 보스 빛깔로 옅게 물들임 (표의 ts). 손으로 그린 픽셀은 없다. 구바람 무기 열한 자루와 prepare_assets.py ITEMS가 쓰는 번호(OLD_TAKEN)는 고르지 않았다.
아이콘(gicon "보스장비:<레이드>:<직업>")은 그 레이어의 서기, 걷기 칸 하나를 그대로 오려 키운 것이라 입은 모습과 같은 픽셀이다.
스타일룸 그림도 살폈지만(GEAR_DIR/sinsu_worn/raw) 직업마다 보스와 이어지는 꼴을 고르기 어려워 이번에는 쓰지 않았다.

넷째 판 (사용자 "레이드 보스무기도 너무 이미지가 깨진다 이거 업스케일링 필요할거같은데"): 옛 그림(20~45px)을 그 크기에서 최근접으로 돌리고
0.4~1.1배로 섞어 줄이던 것이 깨짐의 원인이었다 (1px 자루가 계단으로 끊기고, 빛깔이 섞여 덩이가 됨). 이제 tools/pixel_upscale.py로 먼저 xBRZ 4배로
키우고, 큰 그림을 돌린 뒤 칸마다 원작 빛깔 하나를 고르는 줄임(myeongpum_assets.pixel_down)과 원작 빛깔 표로 되돌림(palette_snap)을 거쳐,
연처럼 어두운 테두리 한 겹을 두른다. 화질 높음용 3배 그림(meta.hd, n 3: 휴대폰 Z 3에서 그대로 찍힘)도 같이 굽는다.
초우황의 형광 초록은 그림 전체의 빛깔 진하기만 0.6배로 (표 sat). 키우고 줄이는 셈만 썼고 손으로 그린 픽셀은 없다.
도깨비 방망이만 옛 그림을 쇠가시 박힌 645로 바꾸고 Scale2x로 키움 (1309는 가시 없는 민 방망이라 어느 길로 키워도 갈색 덩이였다).
손 자리 (사용자 "손위치 또 다 안맞네 새로 추가하는애들"): 직업마다 연 원작 기본 무기 레이어 하나(boss_gear_assets.py REF: 목도, 철도, 영혼마령봉, 대모홍접선,
바람홍옥단봉, 용주제사도, 뼈방망이, 나무백도, 용섬제일궁, 나무창, 가람권갑)를 칸마다 따라, 그 칸 알파의 긴 축, 손 쪽 끝, 길이, 앞뒤에 새 무기의 자루 끝을 맞춘다
(휘두름 자국은 테두리 없는 띠라 빼고 셈). ref_check가 칸마다 자루 끝 거리와 각을 잰다.
비교한 길: 예전 길, Scale2x 두 번, xBRZ, Real-ESRGAN anime(테두리 있음/없음). 결과 그림에 들어가는 것은 셈의 결과 픽셀뿐이고 도구와 모델은 앱에 들어가지 않는다.

| 도구 / 모델 | 만든 이 | 받은 곳 | 라이선스 | 쓴 곳 |
|---|---|---|---|---|
| xBRZ (xbrz.py 판 C 소스, libxbrz.so로 빌드) | Zenju; Python 판 io mintz | https://github.com/ioistired/xbrz.py | xBRZ 본체 GPL-3.0, xbrz.py AGPL-3.0 (빌드 도구로만 씀, 저장소와 앱에 넣지 않음) | 보스 무기 그림 4배 키움 (채택) |
| Real-ESRGAN x4plus anime 6B (ONNX 변환본) | Xintao Wang 외; ONNX 변환 RekluzLabs | https://huggingface.co/RekluzLabs/realesrgan_anime6b.onnx | BSD-3-Clause | 비교만 (채택 안 함: 줄인 뒤 xBRZ와 거의 같고 느림) |
| onnxruntime 1.29 (pip) | Microsoft | PyPI | MIT | 위 모델 돌림 (비교만) |
| Scale2x / Scale3x (EPX, AdvMAME) | Andrea Mazzoleni의 공개 알고리즘, tools/pixel_upscale.py에 직접 구현 | - | 알고리즘 (코드는 저장소 것) | 비교만 |

## 글꼴 (web/fonts/, 앱에 그대로 들어간다; 인터넷에서 받지 않는다)

| 파일 | 글꼴, 만든 이 | 출처 | 라이선스 | 쓰는 곳 |
|---|---|---|---|---|
| Galmuri7, Galmuri9, Galmuri11(-Bold).woff2 | Galmuri, Minseo Lee (quiple) | https://github.com/quiple/galmuri | SIL OFL 1.1 (OFL.md) | 본문, 메뉴, 화면 위 글자 전부 |
| EastSeaDokdo.woff2 | East Sea Dokdo (동해 독도), YoonDesign Inc. | Google Fonts, npm @fontsource/east-sea-dokdo 5.3.1 | SIL OFL 1.1 (OFL-EastSeaDokdo.txt) | 보스 등장 이름패의 보스 이름 (레이드 등장, 사냥터 보스, 비경 주인) |

fontsource는 한 글꼴을 유니코드 구간마다 수십 개 파일로 나눠 준다. 그 woff2를 모두 읽어 ASCII, 한글 자모, 한글 음절(글꼴에 있는 것 전부)만
한 파일로 다시 묶었다(fontTools, 글리프 모양은 그대로). 동해 독도는 KS X 1001 2,350자 남짓만 있어 그 밖의 글자는 Galmuri로 나온다.
OFL이라 고쳐 묶은 파일도 같은 라이선스로 배포한다. 두 글꼴 모두 Reserved Font Name 지정이 없어 이름은 그대로 두었다. 묶는 스크립트는 tools/font_pack.py.

bossgear_base.js의 연 코디 바탕은 구운 그림이 없는 빌드에서만 쓰인다.

| 보스 무기 | 레이드 | 옛 그림 | 꼴 |
|---|---|---|---|
| 멧돼지왕의 엄니 | raid_boar | itemImage/1142.png | 휘어진 엄니 |
| 산군의 발톱 | raid_tiger | itemImage/2349.png | 흰 바탕 금빛 톱날 칼 |
| 도깨비대장의 방망이 | raid_goblin | itemImage/645.png | 쇠가시 박힌 방망이 (넷째 판에서 1309 민 방망이를 바꿈, Scale2x로 키움) |
| 삼두룡의 세 머리 | raid_hydra | itemImage/1181.png | 세 갈래 머리 갈고리 |
| 흑술사의 혼부림 | raid_sorcerer | itemImage/1174.png | 눈알 박힌 검은 지팡이 |
| 해왕의 물결창 | raid_sea | itemImage/1103.png | 푸른 삼지창 |
| 화령의 불씨 | raid_fire | itemImage/1964.png | 불 켠 횃대 |
| 제천대성의 금고봉 | raid_wukong | itemImage/1457.png | 금테 두른 붉은 봉 |
| 태염무신의 불칼 | raid_musin | itemImage/59.png | 불꽃 칼 |
| 괴수의 송곳니 | raid_gwoe | itemImage/1123.png | 큰 뼈 |
| 바루나의 물고리 | raid_varuna | itemImage/1585.png | 물빛 갈고리 |
| 브리트라의 봉인 | raid_brit | itemImage/926.png | 검푸른 날개 칼 |
| 아그니의 불기둥 | raid_agni | itemImage/796.png | 붉고 노란 칼 |
| 아이라바타의 상아 | raid_airavata | itemImage/790.png | 상아빛 가지 칼 |
| 불가살의 산호가시 | raid_yonggung | itemImage/789.png | 산호 가지 |
| 지하국대적의 뼈낫 | raid_hell | itemImage/30018.png | 검은 낫 |
| 백두선인의 천뢰선 | raid_heaven | itemImage/1963.png | 번개 칼 |
| 기계 군주의 광선포 | raid_igye | itemImage/1617.png | 과녁 박힌 광선대 |
| 혼돈의 사흉검 | raid_sahyung | itemImage/639.png | 붉은 장식 칼 |
| 아수라의 여섯 팔 | raid_asura | itemImage/929.png | 여러 날 묶음 |
| 암흑왕의 일식 | raid_amheuk | itemImage/773.png | 검은 휜 칼 |
| 제단 주인의 피칼 | raid_abyss | itemImage/2352.png | 피 묻은 칼 |
| 오타케마루의 세 명검 | raid_otake | itemImage/1966.png | 곧은 흰 칼 |
| 구미호의 아홉 꼬리 | raid_gumiho | itemImage/1604.png | 꼬리 같은 휜 날 |
| 초우황의 꽃가시 | raid_choou | itemImage/2100.png | 초록 가시 가지 |
| 바수키의 독니 | raid_vasuki | itemImage/2344.png | 뱀 머리 지팡이 |
| 진여왕지주의 독거미침 | raid_jiju | itemImage/1998.png | 가는 독침 |
| 용마의 바람갈기 | raid_yongma | itemImage/1969.png | 붉은 술 단 극 |
| 수화 늑대왕의 만월발톱 | raid_suhwa | itemImage/2009.png | 초승달 지팡이 |
| 청린 용장의 수옥창 | raid_cheongrin | itemImage/1160.png | 푸른 창 |
| 수호천장의 천창 | raid_svarga | itemImage/2357.png | 금빛 수정 창 |

## 차사 칼 그림과 칼 소리 (2026-12-19 차사 개편, tools/reaper_fx.py, tools/reaper_sfx.sh)

사용자 "차사는 전사랑 스킬 겹치는게 많고 ... 효과음도 다 거기서 거기고 날카로운 느낌은 하나도 없네". 전사가 쓰는 h_ml_slash 칼자국과 차사의 모든 기술에 같던
혼 타격음(SFX_Reaper_Redemption_Hit)을 갈음한다. 다른 직업은 쓰지 않는다. 라이선스는 출처 페이지와 팩 안 파일에서 직접 확인.

| 키 | 원본 | 제목, 만든 이, 라이선스 | 출처 | 쓰는 곳 |
|---|---|---|---|---|
| rpx_iai | effects/melee/quickdraw-slash (lit/grid) | PVFX Foundry 1.3.0, nerijs, CC0 1.0 (팩 안 LICENSE.txt) | https://nerijs.itch.io/pvfx-foundry | 차사 칼자국, 납도에 늦게 터지는 흰 칼선 (흰 심 그대로, 잔광은 검붉게) |
| rpx_reap | effects/melee/scythe-reap (lit/grid) | 같음 | 같음 | 차사 근접 휘두름의 칼바람 (검보라 초승달) |
| rpx_soul | effects/shadow/soul-harvest (lit/grid) | 같음 | 같음 | 차사가 쓰러뜨린 몬스터의 넋 거두기 |
| ext_rp_cut1~3 | sword.3, sword.6, sword.4 | 20 Sword Sound Effects (Attacks and Clashes), StarNinjas, CC0 | https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes | 차사 칼 기술의 연타 타격음 (앞 무음 자르고 highpass 500Hz, -16 LUFS) |
| ext_rp_draw | knife-unsheathe-03.wav | Fantasy Weapons and Apparel SFX Library, Jan Schupke (Vehicle), CC0 (팩 안 readme.txt) | https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library | 발도: 진섬'연, 살극, 분쇄섬, 풍혼일섬, 수라마검을 쓸 때 칼 뽑는 '스릉' |
| ext_rp_iai | knife-sheathe-02.wav + sword-knife-clash-13.wav (55ms 뒤 1.12배) | 같음 | 같음 | 납도: 칼집에 꽂히는 '착'과 늦게 터지는 베기의 '칭' |

받은 팩 원본: 20 Sword Sound Effects(sword_-_starninjas_1.zip), Tinysized SFX(tinysized.zip, CC0, https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx: 후보로만 받음),
weapons-apparel.zip. GEAR_DIR/ext_cc0/snd/reaper/ 에 두고 `tools/reaper_sfx.sh GEAR_DIR/ext_cc0/snd/reaper GEAR_DIR/ext_sfx` → repack(ext_sfx)이 assets/audio/sfx 로.
그림은 `tools/reaper_fx.py <PVFX effects> GEAR_DIR` → GEAR_DIR/yfx_ext/rpx_*.png.
(2026-12-19 확인: 그때까지 GEAR_DIR에 ext_sfx 폴더가 없어 repack의 ext_sfx()가 아무것도 넣지 않았다. assets/audio/sfx의 ext_*.ogg 30개 — 군악·진영 무공(ext_fz_*)·무사(ext_l_*)·격투가(ext_mk_*)·궁사(ext_bow_*, ext_arrow_*)·도깨비(ext_club_hit)·차사(ext_rp_*) — 를 모두 GEAR_DIR/ext_sfx에 두었고, rpx_* 세 장과 아이콘은 GEAR_DIR/yfx_ext와 그 index.json에.)

## 궁사 시위·화살, 도깨비 방망이 효과음 (2026-12-19, 원본은 $S/dl_ranged, 잘라서 ogg로 assets/audio/sfx/ext_*.ogg)

연 원본에 날카로운 시위 소리, 화살이 박히는 소리, 나무 방망이 소리가 없어 채운다. 자른 구간은 ffmpeg로 앞 4ms·끝 120ms를 흐리고 60Hz 아래를 자른 뒤
최고 -1dB로 맞춤(시위 소리와 화살 박힘은 압축기 5:1로 짧은 소리를 키움). 매니페스트 audio.sfx에 키를 더해야 들린다(assets는 git 밖).

| 키 | 원본 파일, 자른 구간 | 제목, 만든 이 | 출처 | 라이선스 | 쓰는 곳 |
|---|---|---|---|---|---|
| ext_bow_a | Scythian Recurve Shoot.wav 0.19~0.55초 | Medieval sound effects - Weapon Textures, Ben Jaszczak & Brian Nelson | https://opengameart.org/content/medieval-sound-effects-weapon-textures | CC0 | 궁사 활쏘기, 연사 화살마다 |
| ext_bow_b | 같은 파일 3.39~3.75초 | 같음 | 같음 | CC0 | 연사, 활쏘기의 둘째 소리 |
| ext_bow_heavy | English Longbow Shoot.wav 1.23~1.73초 | 같음 | 같음 | CC0 | 조준 활쏘기의 강화 화살 |
| ext_arrow_whiz | Crossbow Bolt Pass.wav 0.48~0.93초 | 같음 | 같음 | CC0 | (예비) |
| ext_arrow_hit | hit_03.ogg | 100 CC0 SFX, rubberduck | https://opengameart.org/content/100-cc0-sfx | CC0 | 궁사 타격음 (YEON_TICKS) |
| ext_club_hit | wooden_01.ogg | 같음 | 같음 | CC0 | 도깨비 타격음 (YEON_TICKS) |

그림: 궁사의 강철 화살 ar_arrow, 조준 화살 ar_arrow_aim은 sx_sunarrow(Elemental Weapons, Cethiel, CC0, 위 표)를 CSS 필터로 물들인 둘째 이름(web/js/ranged.js). 새 그림 파일 없음.
