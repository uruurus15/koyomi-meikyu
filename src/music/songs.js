// songs.js — 地下迷宮の曲。地の上の里は明るい五音、地の下は半音をふくむ暗い五音（レ ミ♭ ソ ラ シ♭）。
// 「こよみの節」（レ ソ ラ シ）は、里の曲と踏破の曲では明るいまま、地下では半音さげて遠くで鳴る。書き方は score.js
import { mel as M, arp as R, bas as B, pad as P, hit as H } from './score.js';
const AKA = { scale: [7, 9, 11, 2, 4], all: [7, 9, 11, 0, 2, 4, 6] }, KURO = { sig: 'b-e-', scale: [2, 3, 7, 9, 10], all: [7, 9, 10, 0, 2, 3, 5] };
export const SONGS = {};

SONGS.sato = { name: '里の昼', bpm: 88, g: 1.1, ...AKA, form: 'A A2', loop: 0,
  parts: { koto: { g: 0.34, pan: -0.28, rev: 0.35 }, shaku: { g: 0.48, pan: 0.1, rev: 0.45 }, bass: { g: 0.4, rev: 0.12 }, suzu: { g: 0.4, pan: 0.4, rev: 0.3 } },
  S: {
    A: { ch: 'G | Em | C9 | D', p: { koto: R('1.3.4.5.6.5.4.3.', 43, 5), bass: B('1-------2-------', 36, 5), shaku: M('o4 d8 g8 a8 b8 b4. a8 | g8 e8 g4 d2 | e8 g8 a4 b8 >d8< b8 a8 | a2. r4'), suzu: H('....3.......3...') } },
    A2: { ch: 'G | Em | C D | G', p: { koto: R('1.3.4.6.5.4.3.4.', 43, 5), bass: B('1-------2-------', 36, 5), shaku: M('o4 d8 g8 a4 b4. a8 | b8 >d8 e4 d4.< b8 | a8 b8 a8 g8 e8 g8 a4 | g2. r4'), suzu: H('....3.......3...') } },
  } };

SONGS.kizashi = { name: '底からの兆し', bpm: 60, g: 1.15, ...KURO, form: 'A B', loop: 0,
  parts: { soko: { g: 0.3, rev: 0.4 }, shaku: { g: 0.4, pan: 0.1, rev: 0.7 }, odaiko: { g: 0.4, rev: 0.5 }, suzu: { g: 0.3, pan: -0.4, rev: 0.6 }, koto: { g: 0.26, pan: -0.3, rev: 0.6 }, rin: { g: 0.2, pan: 0.35, rev: 0.7 } },
  S: {
    A: { ch: 'D5 | Eb', p: { soko: M('o2 d1 | e1'), odaiko: H('6...............|4...........3...'), shaku: M('o4 r2 d4 e4 | d2. r4'), suzu: H('................|....3...........') } },
    B: { ch: 'D5 | D5', p: { soko: M('o2 d1 | d1'), odaiko: H('6.......4.......'), koto: M('o3 d8 r8 e8 r8 r2 | r2 g8 e8 d4'), rin: H('5...............|................') } },
  } };

SONGS.halls = { name: '古い大広間', bpm: 80, g: 1, ...KURO, form: 'I A B A C', loop: 1,
  parts: { koto: { g: 0.28, pan: -0.3, rev: 0.55 }, shaku: { g: 0.4, pan: 0.12, rev: 0.7 }, bass: { g: 0.44, rev: 0.18 }, soko: { g: 0.2, rev: 0.25 }, moku: { g: 0.24, pan: 0.3, rev: 0.45 }, don: { g: 0.3, rev: 0.45 }, suzu: { g: 0.26, pan: -0.45, rev: 0.5 }, gen: { g: 0.09, pan: -0.1, rev: 0.5 } },
  S: {
    I: { ch: 'D5 | D5', p: { soko: M('o2 d1 | d1'), koto: M('o4 d8 r8 r4 a4 r4 | r2 b4 a4') } },
    A: { ch: 'D5 | Gm | Eb | D5', p: { koto: R('1...3...4..3....', 50, 4), bass: B('1-------2-------', 36, 5), moku: H('4.......3.......'), shaku: M('o4 d2 a4 g4 | b2 a2 | g4 e4 d4 e4 | d1') } },
    B: { ch: 'Gm | Eb | Cm | D5', p: { koto: R('1.2.3.4.3.2.....', 43, 4), bass: B('1-----1-2-------', 36, 5), don: H('5...........3...'), moku: H('......3.......3.'), shaku: M('o4 r4 g8 a8 b4 >d4 | e2 d4< b4 | >c4< a4 g4 e4 | d2. r4'), gen: P(3, 55, 72, 4) } },
    C: { ch: 'D5 | Eb | D5 | D5', p: { soko: M('o2 d1 | e1 | d1 | d1'), koto: M('o5 a8 b8 a8 r8 r2 | r2 e8 g8 e8 r8 | d4 r4 r2 | r1'), suzu: H('....3...........'), bass: B('1---------------', 36, 4) } },
  } };

SONGS.cells = { name: '沈んだ牢', bpm: 72, g: 1.05, ...KURO, form: 'I A B A2', loop: 1,
  parts: { koto: { g: 0.3, pan: -0.34, rev: 0.75 }, koto2: { g: 0.22, pan: 0.42, rev: 0.85 }, shaku: { g: 0.36, pan: 0.08, rev: 0.75 }, bass: { g: 0.4, rev: 0.25 }, soko: { g: 0.22, rev: 0.3 }, rin: { g: 0.14, pan: 0.3, rev: 0.8 }, sho: { g: 0.06, pan: 0.2, rev: 0.6 } },
  S: {
    I: { ch: 'Gm | Gm', p: { soko: M('o2 g1 | g1'), koto2: M("o6 r4 d8' r8 r2 | r2 r8 a8' r4") } },
    A: { ch: 'Gm | Eb | Gm | D5', p: { koto: R('1...3...4...5...', 43, 4), koto2: M("o6 r2 d8' r8 r4 | r4 b8' r8 r2 | r2. g8' r8 | r2 a8' r8 r4"), bass: B('1---------------', 36, 5), sho: P(3, 62, 79, 4), shaku: M('o4 g2. a4 | b2 g2 | r4 g4 a4 b4 | a1') } },
    B: { ch: 'Cm | Gm | Eb | D5', p: { koto: R('1.3.4.5.........', 43, 4), bass: B('1-------2-------', 36, 5), rin: H('................|4...............'), shaku: M('o5 c2< b4 g4 | a2 g2 | e4 g4 b4 g4 | a2. r4') } },
    A2: { like: 'A', ch: 'Gm | Eb | Gm | D5', p: { shaku: M('o5 d2 e4 d4 |< b2 a4 g4 | b4 a4 g4 e4 | d1') } },
  } };

SONGS.crypt = { name: '骨の納骨堂', bpm: 66, g: 1.05, ...KURO, form: 'I A B A C', loop: 1,
  parts: { shami: { g: 0.24, pan: 0.24, rev: 0.6 }, shaku: { g: 0.4, pan: -0.1, rev: 0.75 }, bass: { g: 0.42, rev: 0.2 }, soko: { g: 0.24, rev: 0.3 }, moku: { g: 0.3, pan: -0.3, rev: 0.6 }, bonsho: { g: 0.14, pan: -0.2, rev: 0.7 }, gen: { g: 0.09, pan: 0.15, rev: 0.6 } },
  S: {
    I: { ch: 'D5 | D5', p: { soko: M('o2 d1 | d1'), bonsho: H('4...............|................') } },
    A: { ch: 'D5 | Eb | D5 | Cm', p: { soko: M('o2 d1 | e1 | d1 | c1'), moku: H('4..3........3...|........3..2....'), shami: M('o3 d4 r4 r8 e8 d4 | r1 | a4 r4 r8 b8 a4 | r2 g8 e8 r4'), shaku: M('o4 r2 a2 | b4. a8 g2 | d4 e4 d2 | r1') } },
    B: { ch: 'Gm | Cm | Eb | D5', p: { bass: B('1-------1---2---', 36, 4), gen: P(3, 50, 67, 4), shaku: M('o4 g4 b4 >d2 | c2< a2 | b4 g4 e4 g4 | a2. r4'), moku: H('4.......4.......') } },
    C: { ch: 'D5 | D5', p: { soko: M('o2 d1 | d1'), bonsho: H('3...............|................'), shami: M('o3 r2 d8 e8 g8 r8 | e4 d4 r2') } },
  } };

SONGS.forge = { name: '残り火の鍛冶場', bpm: 96, g: 1, ...KURO, form: 'I A B A2 B', loop: 1,
  parts: { shami: { g: 0.3, pan: 0.2, rev: 0.3 }, bass: { g: 0.48, rev: 0.12 }, don: { g: 0.36, rev: 0.3 }, ka: { g: 0.22, pan: 0.32, rev: 0.3 }, kane: { g: 0.16, pan: -0.35, rev: 0.4 }, shaku: { g: 0.4, pan: -0.06, rev: 0.45 }, gen: { g: 0.11, pan: -0.15, rev: 0.4 }, soko: { g: 0.18, rev: 0.2 } },
  S: {
    I: { ch: 'D5 | D5', p: { don: H('6.....4.6...4...'), kane: H('....5.......5...') } },
    A: { ch: 'D5 | D5 | Eb | D5', p: { shami: M("o3 d8' d8' a8' d8' b8' a8' g8' e8' | d8' d8' a8' d8' g4 r4 | e8' e8' b8' e8' >e8' d8'< b8' a8' | d8' e8' g8' e8' d4 r4"), bass: B('1---1---2---1---', 36, 5), don: H('6.....4.6...4...'), ka: H('..3...3...3...33'), kane: H('....5.......5...') } },
    B: { ch: 'Gm | Eb | Cm | D5', p: { shaku: M('o4 g4 a8 b8 >d4< b4 | >e2 d4< b4 | >c4< a4 g4 a4 | a2. r4'), shami: R('1.3.4.3.1.3.5.3.', 43, 4), bass: B('1-----1-2---3---', 36, 5), don: H('6.......5.....4.'), gen: P(3, 52, 70, 5), kane: H('....4.......4...') } },
    A2: { like: 'A', ch: 'D5 | D5 | Eb | D5', p: { soko: M('o2 d1 | d1 | e1 | d1') } },
  } };

SONGS.nushi = { name: '主の間', bpm: 132, g: 1.05, ...KURO, form: 'I A B A2 C', loop: 1,
  parts: { shami: { g: 0.36, pan: 0.18, rev: 0.22 }, shami2: { g: 0.26, pan: -0.42, rev: 0.22 }, fue: { g: 0.27, pan: -0.14, rev: 0.4 }, bass: { g: 0.5, rev: 0.1 }, odaiko: { g: 0.46, rev: 0.32 }, don: { g: 0.4, rev: 0.25 }, shime: { g: 0.24, pan: 0.14, rev: 0.2 }, ka: { g: 0.26, pan: 0.3, rev: 0.28 }, gen: { g: 0.14, pan: -0.1, rev: 0.36, lv: 1 }, kai: { g: 0.16, pan: -0.22, rev: 0.4, lv: 1 }, chappa: { g: 0.2, pan: 0.3, rev: 0.35, lv: 1 } },
  S: {
    I: { ch: 'D5 | D5', p: { odaiko: H('9...6...9.6.9.66|9.66..9.66.69999'), shime: H('................|....3.3.4.5.6677') } },
    A: { ch: 'D5 | D5 | Eb | D5 | D5 | Gm | Eb D5 | D5', p: {
      shami: M("o4 d8' d8' e8 d8 a4 g8 e8 | d8' d8' e8 g8 a4 r4 | e8' e8' g8 e8 b4 a8 g8 | a8 g8 e8 g8 d4 r4 | d8' d8' e8 d8 a4 b8 >d8< | b8 a8 g8 a8 b4 r4 | >e8 d8< b8 g8 a4 g8 e8 | d4 r8 d8 d4 r4"),
      bass: B('1-1.1-1.2-1.3-1.|1-1.1-1.2-1.3-1.', 36, 6), don: H('7...4.7.7...4...'), shime: H('4.3.4.3.4.3.4.33'), ka: H('....5.......5...'), kai: P(2, 50, 64, 5), chappa: H('5...............|................') } },
    B: { ch: 'Gm | Gm | Eb | D5 | Cm | Cm | Eb | D5', p: {
      fue: M('o5 g4. a8 b4 >d4 |< b8 a8 g8 a8 g4 r4 | >e4. d8< b4 g4 | a2. r4 | >c4. d8 c4< a4 | g8 a8 >c8< a8 g4 r4 | e8 g8 b8 >e8 d4< b4 | a2. r4'),
      shami: R('1.3.4.3.5.3.4.3.', 43, 5), bass: B('1-1.2-1.3-1.2-1.', 36, 6), odaiko: H('8.......6.......'), don: H('....6.......6.6.'), shime: H('3.3.3.3.3.3.3.33'), gen: P(3, 55, 72, 6) } },
    A2: { like: 'A', ch: 'D5 | D5 | Eb | D5 | D5 | Gm | Eb D5 | D5', p: { fue: M("o5 r1 | r2 a8 b8 >d8 e8 | d2< r2 | r1 | r1 | o5 r2 d8 e8 g4 | r1 | o5 r4 r8 a8 d4 r4", { v: 0.9 }), shami2: R('3.3.3.3.4.4.3.3.', 55, 5), gen: P(3, 52, 70, 5) } },
    C: { ch: 'D5 | Eb | D5 | Eb', p: { odaiko: H('9.....9.....9...|9.....9...9.9999'), shami: M("o3 d8' r8 d8' r8 d8' e8' d4 | e8' r8 e8' r8 e8' g8' e4 | d8' r8 d8' r8 a8' b8' a4 | b8 a8 g8 e8 d8 e8 g8 b8"), bass: B('1-------2-------', 36, 7), gen: P(3, 50, 67, 6) } },
  } };

SONGS.hydra = { name: '奈落の八つ首', bpm: 146, g: 1.08, ...KURO, form: 'I A B C A2 B2', loop: 1,
  parts: { shami: { g: 0.36, pan: 0.2, rev: 0.22 }, shami2: { g: 0.3, pan: -0.4, rev: 0.2 }, shaku: { g: 0.48, pan: -0.02, rev: 0.42 }, fue: { g: 0.26, pan: 0.12, rev: 0.42 }, bass: { g: 0.52, rev: 0.1 }, odaiko: { g: 0.5, rev: 0.32 }, don: { g: 0.44, rev: 0.26 }, shime: { g: 0.27, pan: 0.16, rev: 0.2 }, kane: { g: 0.2, pan: 0.4, rev: 0.3 }, gen: { g: 0.17, pan: -0.1, rev: 0.42 }, kai: { g: 0.17, pan: -0.22, rev: 0.42 }, chappa: { g: 0.24, pan: 0.3, rev: 0.36, lv: 1 }, gen2: { g: 0.16, pan: 0.2, rev: 0.45, lv: 1, att: 0.06 }, soko: { g: 0.22, rev: 0.2 }, bonsho: { g: 0.22, rev: 0.5 } },
  S: {
    I: { ch: 'D5 | Eb | D5 | Eb', p: { bonsho: H('7...............|................|7...............|................'), soko: M('o2 d1 | e1 | d1 | e1'), odaiko: H('9...............|9.......9.......|9...9...9...9...|9.9.9.9.99999999'), kai: M('o3 d1 | e1 | a1 | b1') } },
    A: { ch: 'D5 | D5 | Eb | D5 | Gm | Eb | Cm | D5', p: {
      shami: M("o4 d8' a8' d8' b8' a8' g8' e8' g8' | d8' a8' d8' >d8'< b8' a8' g8' a8' | e8' b8' e8' >e8' d8'< b8' a8' b8' | a8 g8 e8 g8 d4 r4 | g8' >d8'< g8' >e8' d8'< b8' a8' b8' | >e4 d8< b8 a8 g8 e4 | >c8< a8 g8 a8 >c8 d8 e8 c8 | d4< r8 a8 d4 r4"),
      bass: B('1.1.1.2.1.1.3.2.', 36, 6), odaiko: H('9.....5.9.......'), don: H('....7..6....7.66'), shime: H('4343434343434344'), kane: H('..4...4...4...4.'), gen: P(3, 50, 69, 6) } },
    B: { ch: 'Gm | Gm | Eb | Eb | Cm | Cm | D5 | D5', p: {
      shaku: M('o5 g2 a4 b4 | >d2< b4 a4 | b2 g4 e4 | g2. r4 | >c2 d4 e4 | d4 c4< a4 g4 | a1 | a2 r2'),
      shami2: R('1.3.4.5.6.5.4.3.', 43, 5), bass: B('1-1.2-1.3-1.2-1.', 36, 6), odaiko: H('8...8...8...8...'), don: H('....6.......6.66'), gen: P(3, 55, 74, 7), kai: P(2, 48, 62, 5), chappa: H('6...............|................'), gen2: M('o4 d1 | g1 | e1 | b1 | g1 | >c1< | a1 | a1') } },
    C: { ch: 'D5 | Eb | D5 | Eb', p: { soko: M('o2 d1 | e1 | d1 | e1'), bonsho: H('8...............|................'), fue: M('o5 a8 b8 a8 g8 a2 | b8 >d8< b8 a8 b2 | >d8 e8 d8< b8 >d4 e4 | g2 e2'), odaiko: H('9.......9.......'), shime: H('2.2.3.3.4.4.5566') } },
    A2: { like: 'A', ch: 'D5 | D5 | Eb | D5 | Gm | Eb | Cm | D5', p: { fue: M('o5 d2 r2 | r2 a8 b8 >d4 | e2 r2 | r1 | o5 g4 a4 b4 >d4< | b2 g2 | >c4 d4 e4 g4 | d2 r2', { v: 0.9 }), chappa: H('5...............|................') } },
    B2: { like: 'B', ch: 'Gm | Gm | Eb | Eb | Cm | Cm | D5 | D5', p: { fue: M('o6 d2 e4 g4 | a2 g4 e4 | g2 e4 d4 | e2. r4 | g2 a4 >c4< | a4 g4 e4 d4 | e1 | d2 r2') } },
  } };

SONGS.akatsuki = { name: '踏破の灯', bpm: 80, g: 1.2, ...AKA, form: 'A B C', loop: 2,
  parts: { koto: { g: 0.34, pan: -0.28, rev: 0.45 }, shaku: { g: 0.52, pan: 0.08, rev: 0.55 }, bass: { g: 0.44, rev: 0.14 }, gen: { g: 0.18, pan: -0.12, rev: 0.45 }, sho: { g: 0.12, pan: 0.2, rev: 0.55 }, suzu: { g: 0.45, pan: 0.4, rev: 0.4 }, fue: { g: 0.26, pan: 0.2, rev: 0.5 }, rin: { g: 0.3, rev: 0.6 } },
  S: {
    A: { ch: 'G | Em | C9 | D', p: { rin: H('6...............|................|................|................'), koto: R('1.3.4.5.6.5.4.3.', 43, 5), sho: P(3, 67, 83, 5), shaku: M('o4 d8 g8 a8 b8 b4. a8 | g8 e8 g4 d2 | e8 g8 a4 b8 >d8< b8 a8 | a2. r4') } },
    B: { ch: 'G | Em | C D | G', p: { koto: R('1.3.4.6.5.4.3.4.', 43, 5), bass: B('1-------2-------', 36, 6), gen: P(3, 52, 71, 6), sho: P(3, 67, 83, 5), suzu: H('....4.......4...'), shaku: M('o4 d8 g8 a4 b4. a8 | b8 >d8 e4 d4.< b8 | a8 b8 a8 g8 e8 g8 a4 | g2. r4'), fue: M('o5 r1 | r2 g8 a8 b4 | >d2< a2 | b2. r4', { v: 0.8 }) } },
    C: { ch: 'C9 | G/B | Am7 D4 | G', p: { koto: R('1...3...4...5...', 43, 4), bass: B('1---------------', 36, 5), sho: P(3, 67, 83, 5), gen: P(3, 50, 69, 4), shaku: M('o5 e2 d4< b4 | >d2< b4 g4 | a4 b4 a4 g4 | g1') } },
  } };

SONGS.kieru = { name: '灯が消える', bpm: 60, g: 1.1, once: true, ...KURO, form: 'A', loop: 0,
  parts: { shaku: { g: 0.44, rev: 0.75 }, bonsho: { g: 0.22, rev: 0.7 }, koto: { g: 0.28, pan: -0.3, rev: 0.6 } },
  S: { A: { ch: 'D5 | D5', p: { shaku: M('o4 a4 b8 a8 g4 e4 | d1'), bonsho: H('6...............|................'), koto: M('o3 r2 r8 e8 r4 | d4 r4 r2') } } } };
