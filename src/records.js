// records.js — 踏破にかかった時間の記録(この端末に残す)
const KEY = 'torchlight-koyomi.records';
export const fmt = sec => { const s = Math.floor(sec); return `${Math.floor(s / 60)}分${String(s % 60).padStart(2, '0')}秒`; };
export function list() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(r => r && r.sec > 0) : []; } catch { return []; } }
// 速い順に 10 件。返すのは、今回と、自己最速を更新したかどうか
export function add(sec, slain) {
  const a = list(), best = !a.length || sec < a[0].sec;
  a.push({ sec, slain, at: Date.now() }); a.sort((x, y) => x.sec - y.sec);
  try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 10))); } catch { /* 覚えられなくても遊べる */ }
  return { sec, isBest: best, best: a[0].sec };
}
