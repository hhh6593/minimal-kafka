// 장비 정의의 직업별 작은 도구 (2026-12-11 리팩토링): capes·city·egg·region·sahyung·helms·armory.js가 따로 베껴 쓰던 것을 한 곳에.
// data.js만 읽음 (data.js는 아무것도 import하지 않음: 순환 없음).
import { CLASSES } from './data.js';

/** Every class's id, in CLASSES order (the order of the per-class tables' keys). */
export const CLS_IDS = CLASSES.map(c => c.id);
/** {cls: f(cls)} for every class. */
export const byClass = f => Object.fromEntries(CLS_IDS.map(c => [c, f(c)]));
/** {cls: [id]} for every class: the same picture id for all. */
export const each = id => Object.fromEntries(CLS_IDS.map(c => [c, [id]]));
/** The weapon each class's figure shows for a look-less weapon (a gun, a collab weapon): one table shared by those items (read only). */
export const WEAPON_LOOK = { warrior: '청룡의검', rogue: '진아광검', mage: '해룡의지팡이', poet: '백운장', archer: "극'흑일신궁", lancer: '천부연극', monk: '백운권갑', magus: '금홍비단봉', celestial: '금홍비포', dokkaebi: '금홍퇴', reaper: '바람홍옥명도' };
