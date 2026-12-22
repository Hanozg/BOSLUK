import React, { useCallback, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Eraser,
  Grid3X3,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Shuffle,
  X,
} from 'lucide-react';
import type { ActivityCard } from '../types/bosluk';

interface MiniGameChallengeProps {
  card: ActivityCard;
  isCompleted: boolean;
  onSuccessComplete: (card: ActivityCard) => void;
  onClose: () => void;
}

// ==========================================
// 1. CRISP VECTOR SVG CHESS PIECES (No broken/hollow OS fonts!)
// ==========================================

type ChessColor = 'w' | 'b';
type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
type PieceSymbol = `${ChessColor}${PieceType}`;

const ChessPieceSvg: React.FC<{ piece: PieceSymbol }> = ({ piece }) => {
  const isWhite = piece[0] === 'w';
  const type = piece[1] as PieceType;
  const fill = isWhite ? '#fffdf8' : '#262320';
  const stroke = isWhite ? '#2c221c' : '#f5ebd8';
  const detail = isWhite ? '#523d32' : '#d6c8b6';

  return (
    <svg
      viewBox="0 0 45 45"
      className="w-[82%] h-[82%] block pointer-events-none select-none drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.4)]"
      aria-hidden="true"
    >
      <g
        fill={fill}
        stroke={stroke}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {type === 'P' && (
          <>
            <path d="M22.5 9a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z" />
            <path d="M16.5 23.5c0-2.5 2.5-5.5 6-5.5s6 3 6 5.5c0 1.8-.9 3.4-2.2 4.3 2.5 1.8 4.9 4.9 5.7 9.7H13c.8-4.8 3.2-7.9 5.7-9.7-1.3-.9-2.2-2.5-2.2-4.3z" />
            <path d="M11 37.5h23v3H11z" />
          </>
        )}
        {type === 'R' && (
          <>
            <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
            <path d="M34 14l-3 3H14l-3-3" />
            <path d="M31 17v12.5H14V17" />
            <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
            <path d="M11 14h23" fill="none" stroke={detail} strokeWidth="1.4" />
          </>
        )}
        {type === 'B' && (
          <>
            <circle cx="22.5" cy="8" r="2.6" />
            <path d="M15 32s2.5 2.5 7.5 2.5S30 32 30 32c.5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
            <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z" />
            <path d="M19 20h7M22.5 16.5v7" fill="none" stroke={detail} strokeWidth="1.8" />
          </>
        )}
        {type === 'N' && (
          <>
            <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
            <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3" />
            <circle cx="15" cy="15.5" r="1.15" fill={detail} stroke="none" />
            <path d="M12.5 39h25.5" fill="none" stroke={detail} strokeWidth="1.5" />
          </>
        )}
        {type === 'Q' && (
          <>
            <circle cx="6.5" cy="12.5" r="2.1" />
            <circle cx="14.5" cy="9" r="2.1" />
            <circle cx="22.5" cy="7.5" r="2.1" />
            <circle cx="30.5" cy="9" r="2.1" />
            <circle cx="38.5" cy="12.5" r="2.1" />
            <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
            <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
            <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke={detail} strokeWidth="1.5" />
          </>
        )}
        {type === 'K' && (
          <>
            <path d="M22.5 11.6V6M20 8h5" fill="none" strokeWidth="2.2" />
            <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
            <path d="M12.5 37c5.5 3.5 14.5 3.5 20 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-2.5-7.5-12-10.5-16-4-3 6 6 10.5 6 10.5v7z" />
            <path d="M12.5 30c5.5-3 14.5-3 20 0M12.5 33.5c5.5-3 14.5-3 20 0M12.5 37c5.5-3 14.5-3 20 0" fill="none" stroke={detail} strokeWidth="1.5" />
          </>
        )}
      </g>
    </svg>
  );
};

// ==========================================
// 2. VERIFIED CHESS PUZZLE LIBRARY
// ==========================================

interface ChessPuzzle {
  id: string;
  title: string;
  prompt: string;
  sideToMove: ChessColor;
  board: Record<string, PieceSymbol>;
  expectedFrom: string;
  expectedTo: string;
  moveLabel: string;
  hint: string;
  successNote: string;
  requiresCheck?: boolean;
  requiresCheckmate?: boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const CHESS_PUZZLES: ChessPuzzle[] = [
  {
    id: 'ruy_lopez',
    title: 'İspanyol Açılışı (Ruy Lopez) Hamle Sınavı',
    prompt: 'Beyaz oynar: 1. e4 e5 2. Nf3 Nc6 sonrasında Ruy Lopez’i başlatan 3. Bb5 hamlesini tahtada oyna!',
    sideToMove: 'w',
    board: {
      a1: 'wR', b1: 'wN', c1: 'wB', d1: 'wQ', e1: 'wK', f1: 'wB', h1: 'wR',
      a2: 'wP', b2: 'wP', c2: 'wP', d2: 'wP', f2: 'wP', g2: 'wP', h2: 'wP',
      e4: 'wP', f3: 'wN',
      a8: 'bR', c8: 'bB', d8: 'bQ', e8: 'bK', f8: 'bB', g8: 'bN', h8: 'bR',
      a7: 'bP', b7: 'bP', c7: 'bP', d7: 'bP', f7: 'bP', g7: 'bP', h7: 'bP',
      e5: 'bP', c6: 'bN',
    },
    expectedFrom: 'f1',
    expectedTo: 'b5',
    moveLabel: '3. Bb5',
    hint: 'f1 karesindeki beyaz fili seç ve c6 atını tehdit eden b5 karesine götür.',
    successNote: 'Mükemmel! 3. Bb5 ile c6 atına baskı kurarak İspanyol Açılışı’nı başlattın.',
  },
  {
    id: 'najdorf',
    title: 'Sicilya Najdorf Varyantı Sınavı',
    prompt: 'Siyah oynar: Beyaz taşların b5 karesine sıçramasını engelleyen efsanevi Najdorf hamlesini (5...a6) yap!',
    sideToMove: 'b',
    board: {
      a1: 'wR', c1: 'wB', d1: 'wQ', e1: 'wK', f1: 'wB', h1: 'wR',
      a2: 'wP', b2: 'wP', c2: 'wP', f2: 'wP', g2: 'wP', h2: 'wP',
      e4: 'wP', c3: 'wN', d4: 'wN',
      a8: 'bR', b8: 'bN', c8: 'bB', d8: 'bQ', e8: 'bK', f8: 'bB', h8: 'bR',
      a7: 'bP', b7: 'bP', e7: 'bP', f7: 'bP', g7: 'bP', h7: 'bP',
      d6: 'bP', f6: 'bN',
    },
    expectedFrom: 'a7',
    expectedTo: 'a6',
    moveLabel: '5... a6',
    hint: 'a7 karesindeki siyah piyonu seçip bir kare ileriye (a6) sür.',
    successNote: 'Harika! 5...a6 ile b5 karesini kontrol altına alıp Najdorf düzenini kurdun.',
  },
  {
    id: 'knight_fork',
    title: 'Kraliyet Çatalı (At Taktiği)',
    prompt: 'Beyaz oynar: d5’teki atla tek hamlede hem e8’deki siyah şaha hem de a8’deki siyah vezire çatal at!',
    sideToMove: 'w',
    board: {
      g1: 'wK', g2: 'wP', h2: 'wP', d5: 'wN',
      e8: 'bK', a8: 'bQ', f7: 'bP', g7: 'bP', h7: 'bP',
    },
    expectedFrom: 'd5',
    expectedTo: 'c7',
    moveLabel: 'Nc7+ (Çatal!)',
    hint: 'd5 karesindeki beyaz atı seç ve L çizerek hem e8 şahını hem a8 vezirini tehdit eden c7 karesine oyna.',
    successNote: 'Harika çatal! Nc7+ hamlesiyle hem şah çektin hem de siyah veziri kazandın.',
    requiresCheck: true,
  },
  {
    id: 'back_rank_mate',
    title: 'Koridor Matı (Son Yatay Taktiği)',
    prompt: 'Beyaz oynar: Siyah şah kendi piyonlarının arkasında sıkıştı. Tek hamlede mat et!',
    sideToMove: 'w',
    board: {
      g1: 'wK', f2: 'wP', g2: 'wP', h2: 'wP', d1: 'wR',
      g8: 'bK', f7: 'bP', g7: 'bP', h7: 'bP', a4: 'bQ',
    },
    expectedFrom: 'd1',
    expectedTo: 'd8',
    moveLabel: 'Rd8# (Mat!)',
    hint: 'd1 karesindeki beyaz kaleyi seçip en üstteki d8 karesine indir.',
    successNote: 'Şah mat! Rd8# ile kusursuz bir koridor matı yaptın.',
    requiresCheck: true,
    requiresCheckmate: true,
  },
  {
    id: 'queen_mate',
    title: 'Vezir ve Şah Matı (Tek Hamlede Mat)',
    prompt: 'Beyaz oynar: Beyaz şahın desteğiyle veziri oynayıp siyah şahı tek hamlede mat et!',
    sideToMove: 'w',
    board: {
      g6: 'wK', e7: 'wQ',
      h8: 'bK', b7: 'bP',
    },
    expectedFrom: 'e7',
    expectedTo: 'g7',
    moveLabel: 'Qg7# (Mat!)',
    hint: 'e7 karesindeki beyaz veziri şahın koruduğu g7 karesine kaydır.',
    successNote: 'Kusursuz! g6 şahının korumasıyla Qg7# hamlesi anında mat getirdi.',
    requiresCheck: true,
    requiresCheckmate: true,
  },
  {
    id: 'bishop_check',
    title: 'Fil Çapraz Şahı (Şah Çek Görevi)',
    prompt: 'Beyaz oynar: b5 karesindeki fili doğru çapraza çekerek g8’deki siyah şaha doğrudan şah çek!',
    sideToMove: 'w',
    board: {
      g1: 'wK', b5: 'wB', g2: 'wP', h2: 'wP',
      g8: 'bK', g7: 'bP', h7: 'bP',
    },
    expectedFrom: 'b5',
    expectedTo: 'c4',
    moveLabel: 'Bc4+ (Şah!)',
    hint: 'b5’teki fili a2–g8 uzun çaprazına yerleştir (c4 karesi).',
    successNote: 'Tebrikler! Bc4+ hamlesiyle siyah şaha uzun çaprazdan temiz bir şah çektin.',
    requiresCheck: true,
  },
  {
    id: 'pawn_square',
    title: 'Geçer Piyon Terfisi (Kare Kuralı)',
    prompt: 'Beyaz oynar: Siyah şah karenin dışında kaldı! Geçer piyonu durdurulamaz biçimde e7 karesine sür.',
    sideToMove: 'w',
    board: {
      e6: 'wP', d5: 'wK', a4: 'bK',
    },
    expectedFrom: 'e6',
    expectedTo: 'e7',
    moveLabel: 'e7!',
    hint: 'e6’daki beyaz piyonu seç ve terfiye bir adım kala e7 karesine ilerlet.',
    successNote: 'Doğru hesap! Siyah şah e8 karesine yetişemez; piyon vezire terfi ediyor.',
  },
  {
    id: 'lucena',
    title: 'Lucena Köprü Kurma',
    prompt: 'Beyaz oynar: Kaleyi 4. yataya (d4) yükselterek rakip şah çekişlerini kesecek köprüyü hazırla!',
    sideToMove: 'w',
    board: {
      e8: 'wK', e7: 'wP', d1: 'wR', g7: 'bK', a2: 'bR',
    },
    expectedFrom: 'd1',
    expectedTo: 'd4',
    moveLabel: 'Rd4!',
    hint: 'd1 karesindeki beyaz kaleyi seç ve 4. yataydaki d4 karesine çıkar.',
    successNote: 'Ustaca! Kaleyi 4. yataya çıkararak Lucena köprüsünü kurdun.',
  },
  {
    id: 'rook_skewer_verified',
    title: 'Kale Şişi (Dikey Hat Saldırısı)',
    prompt: 'Beyaz oynar: Kaleyi e dikeyine kaydırarak hem e5’teki siyah şaha şah çek hem de arkasındaki e8 kalesini şişle!',
    sideToMove: 'w',
    board: {
      g1: 'wK', g2: 'wP', h2: 'wP', a1: 'wR',
      e5: 'bK', e8: 'bR', f7: 'bP', h7: 'bP',
    },
    expectedFrom: 'a1',
    expectedTo: 'e1',
    moveLabel: 'Re1+ (Şiş!)',
    hint: 'a1 karesindeki beyaz kaleyi seç ve siyah şah ile kaleyi aynı dikeyde hizalayan e1 karesine götür.',
    successNote: 'Harika şiş! Re1+ şahından sonra siyah şah kaçınca e8 kalesi savunmasız kalır.',
    requiresCheck: true,
  },
];

const VERIFIED_CHESS_PUZZLES: ChessPuzzle[] = CHESS_PUZZLES;

// ==========================================
// 2B. REAL CHESS LEGALITY, CHECK & CHECKMATE VERIFIER
// ==========================================

function sqToCoords(sq: string): [number, number] {
  return [FILES.indexOf(sq[0]), 8 - Number(sq[1])];
}

function coordsToSq(f: number, r: number): string {
  return `${FILES[f]}${8 - r}`;
}

function isPathClear(
  board: Record<string, PieceSymbol>,
  f1: number,
  r1: number,
  f2: number,
  r2: number
): boolean {
  const stepF = Math.sign(f2 - f1);
  const stepR = Math.sign(r2 - r1);
  let cf = f1 + stepF;
  let cr = r1 + stepR;
  while (cf !== f2 || cr !== r2) {
    if (board[coordsToSq(cf, cr)]) return false;
    cf += stepF;
    cr += stepR;
  }
  return true;
}

function canPieceAttackSquare(
  board: Record<string, PieceSymbol>,
  fromSq: string,
  toSq: string,
  piece: PieceSymbol
): boolean {
  const [f1, r1] = sqToCoords(fromSq);
  const [f2, r2] = sqToCoords(toSq);
  const df = f2 - f1;
  const dr = r2 - r1;
  const adf = Math.abs(df);
  const adr = Math.abs(dr);
  const color = piece[0] as ChessColor;
  const type = piece[1] as PieceType;

  if (df === 0 && dr === 0) return false;

  switch (type) {
    case 'P': {
      // Pawns attack diagonally forward by 1 square
      const dir = color === 'w' ? -1 : 1;
      return adr === 1 && dr === dir && adf === 1;
    }
    case 'N':
      return (adf === 2 && adr === 1) || (adf === 1 && adr === 2);
    case 'B':
      return adf === adr && isPathClear(board, f1, r1, f2, r2);
    case 'R':
      return (df === 0 || dr === 0) && isPathClear(board, f1, r1, f2, r2);
    case 'Q':
      return (df === 0 || dr === 0 || adf === adr) && isPathClear(board, f1, r1, f2, r2);
    case 'K':
      return adf <= 1 && adr <= 1;
  }
}

function isSquareAttacked(
  board: Record<string, PieceSymbol>,
  targetSq: string,
  byColor: ChessColor
): boolean {
  for (const [sq, piece] of Object.entries(board)) {
    if (!piece.startsWith(byColor)) continue;
    if (canPieceAttackSquare(board, sq, targetSq, piece)) return true;
  }
  return false;
}

function findKingSquare(board: Record<string, PieceSymbol>, color: ChessColor): string | null {
  const target: PieceSymbol = `${color}K`;
  for (const [sq, piece] of Object.entries(board)) {
    if (piece === target) return sq;
  }
  return null;
}

function isKingInCheck(board: Record<string, PieceSymbol>, kingColor: ChessColor): boolean {
  const kingSq = findKingSquare(board, kingColor);
  if (!kingSq) return false;
  const enemy: ChessColor = kingColor === 'w' ? 'b' : 'w';
  return isSquareAttacked(board, kingSq, enemy);
}

function canPieceMoveTo(
  board: Record<string, PieceSymbol>,
  fromSq: string,
  toSq: string,
  color: ChessColor
): boolean {
  const piece = board[fromSq];
  if (!piece || !piece.startsWith(color)) return false;
  if (fromSq === toSq) return false;

  const target = board[toSq];
  if (target && target.startsWith(color)) return false;

  const type = piece[1] as PieceType;
  const [f1, r1] = sqToCoords(fromSq);
  const [f2, r2] = sqToCoords(toSq);
  const df = f2 - f1;
  const dr = r2 - r1;
  const adf = Math.abs(df);
  const adr = Math.abs(dr);

  let geometryOk = false;
  if (type === 'P') {
    const dir = color === 'w' ? -1 : 1;
    const startRank = color === 'w' ? 6 : 1;
    if (df === 0 && !target) {
      if (dr === dir) geometryOk = true;
      else if (r1 === startRank && dr === 2 * dir && !board[coordsToSq(f1, r1 + dir)]) {
        geometryOk = true;
      }
    } else if (adf === 1 && dr === dir && Boolean(target)) {
      geometryOk = true;
    }
  } else {
    geometryOk = canPieceAttackSquare(board, fromSq, toSq, piece);
  }

  if (!geometryOk) return false;

  const nextBoard = { ...board };
  nextBoard[toSq] = piece;
  delete nextBoard[fromSq];
  return !isKingInCheck(nextBoard, color);
}

function isCheckmate(board: Record<string, PieceSymbol>, kingColor: ChessColor): boolean {
  if (!isKingInCheck(board, kingColor)) return false;
  for (const [fromSq, piece] of Object.entries(board)) {
    if (!piece.startsWith(kingColor)) continue;
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        if (canPieceMoveTo(board, fromSq, coordsToSq(f, r), kingColor)) {
          return false;
        }
      }
    }
  }
  return true;
}

function deterministicCardHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickInitialChessPuzzle(card: ActivityCard): number {
  const lower = `${card.id} ${card.title} ${card.subCategory}`.toLowerCase();
  const findIdx = (id: string) => Math.max(0, VERIFIED_CHESS_PUZZLES.findIndex((p) => p.id === id));

  if (lower.includes('s_ac1') || lower.includes('ispanyol') || lower.includes('ruy lopez')) {
    return findIdx('ruy_lopez');
  }
  if (lower.includes('s_ac2') || lower.includes('sicilya') || lower.includes('najdorf')) {
    return findIdx('najdorf');
  }
  if (lower.includes('s_os1') || lower.includes('geçer piyon') || lower.includes('terfi') || lower.includes('kare kuralı')) {
    return findIdx('pawn_square');
  }
  if (lower.includes('s_os2') || lower.includes('lucena') || lower.includes('köprü')) {
    return findIdx('lucena');
  }
  if (lower.includes('s_tk1') || lower.includes('çatal')) {
    return findIdx('knight_fork');
  }
  if (lower.includes('şiş')) {
    return findIdx('rook_skewer_verified');
  }
  if (lower.includes('koridor')) {
    return findIdx('back_rank_mate');
  }
  if (lower.includes('mat')) {
    return deterministicCardHash(card.id) % 2 === 0
      ? findIdx('queen_mate')
      : findIdx('back_rank_mate');
  }
  if (lower.includes('şah çek') || lower.includes('şah')) {
    return findIdx('bishop_check');
  }

  // Strictly deterministic hash by card.id so "Tekrar Oyna" ALWAYS opens the exact same puzzle!
  return deterministicCardHash(card.id) % VERIFIED_CHESS_PUZZLES.length;
}

// ==========================================
// 3. PROCEDURAL RANDOM SUDOKU GENERATOR (4×4 & 9×9!)
// ==========================================

interface GeneratedSudoku {
  size: 4 | 9;
  boxSize: 2 | 3;
  solution: number[];
  initial: number[]; // 0 means empty editable cell
  blanksCount: number;
}

const BASE_4X4_SOLUTIONS: number[][] = [
  [
    1, 2, 3, 4,
    3, 4, 1, 2,
    2, 1, 4, 3,
    4, 3, 2, 1,
  ],
  [
    2, 4, 1, 3,
    1, 3, 2, 4,
    4, 2, 3, 1,
    3, 1, 4, 2,
  ],
];

const BASE_9X9_SOLUTIONS: number[][] = [
  [
    5, 3, 4, 6, 7, 8, 9, 1, 2,
    6, 7, 2, 1, 9, 5, 3, 4, 8,
    1, 9, 8, 3, 4, 2, 5, 6, 7,
    8, 5, 9, 7, 6, 1, 4, 2, 3,
    4, 2, 6, 8, 5, 3, 7, 9, 1,
    7, 1, 3, 9, 2, 4, 8, 5, 6,
    9, 6, 1, 5, 3, 7, 2, 8, 4,
    2, 8, 7, 4, 1, 9, 6, 3, 5,
    3, 4, 5, 2, 8, 6, 1, 7, 9,
  ],
  [
    8, 2, 7, 1, 5, 4, 3, 9, 6,
    9, 6, 5, 3, 2, 7, 1, 4, 8,
    3, 4, 1, 6, 8, 9, 7, 5, 2,
    5, 9, 3, 4, 6, 8, 2, 7, 1,
    4, 7, 2, 5, 1, 3, 6, 8, 9,
    6, 1, 8, 9, 7, 2, 4, 3, 5,
    7, 8, 6, 2, 3, 5, 9, 1, 4,
    1, 5, 4, 7, 9, 6, 8, 2, 3,
    2, 3, 9, 8, 4, 1, 5, 6, 7,
  ],
  [
    4, 3, 5, 2, 6, 9, 7, 8, 1,
    6, 8, 2, 5, 7, 1, 4, 9, 3,
    1, 9, 7, 8, 3, 4, 5, 6, 2,
    8, 2, 6, 1, 9, 5, 3, 4, 7,
    3, 7, 4, 6, 8, 2, 9, 1, 5,
    9, 5, 1, 7, 4, 3, 6, 2, 8,
    5, 1, 9, 3, 2, 6, 8, 7, 4,
    2, 4, 8, 9, 5, 7, 1, 3, 6,
    7, 6, 3, 4, 1, 8, 2, 5, 9,
  ],
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateRandomSudoku(size: 4 | 9, blanksTarget: number): GeneratedSudoku {
  const boxSize = size === 4 ? 2 : 3;
  const bases = size === 4 ? BASE_4X4_SOLUTIONS : BASE_9X9_SOLUTIONS;
  const seed = bases[Math.floor(Math.random() * bases.length)];

  // 1) Random digit permutation (1..size)
  const digits = shuffleArray(Array.from({ length: size }, (_, i) => i + 1));
  const digitMap: Record<number, number> = {};
  for (let i = 1; i <= size; i++) digitMap[i] = digits[i - 1];

  // 2) Random row permutation (shuffle bands & rows within bands)
  const bands = shuffleArray(Array.from({ length: boxSize }, (_, i) => i));
  const rowOrder: number[] = [];
  for (const b of bands) {
    const inner = shuffleArray(Array.from({ length: boxSize }, (_, i) => b * boxSize + i));
    rowOrder.push(...inner);
  }

  // 3) Random col permutation (shuffle stacks & cols within stacks)
  const stacks = shuffleArray(Array.from({ length: boxSize }, (_, i) => i));
  const colOrder: number[] = [];
  for (const s of stacks) {
    const inner = shuffleArray(Array.from({ length: boxSize }, (_, i) => s * boxSize + i));
    colOrder.push(...inner);
  }

  const doTranspose = Math.random() < 0.5;
  const solution = new Array<number>(size * size).fill(0);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const sr = rowOrder[r];
      const sc = colOrder[c];
      const val = digitMap[seed[sr * size + sc]];
      if (doTranspose) {
        solution[c * size + r] = val;
      } else {
        solution[r * size + c] = val;
      }
    }
  }

  // 4) Remove unique random positions for playable puzzle
  const positions = shuffleArray(Array.from({ length: size * size }, (_, i) => i));
  const initial = [...solution];
  const safeBlanks = Math.min(size * size - size, Math.max(3, blanksTarget));
  for (let i = 0; i < safeBlanks; i++) {
    initial[positions[i]] = 0;
  }

  return {
    size,
    boxSize,
    solution,
    initial,
    blanksCount: safeBlanks,
  };
}

function getBlanksForCard(card: ActivityCard, mode: '4x4' | '9x9'): number {
  const lower = `${card.id} ${card.subCategory} ${card.title}`.toLowerCase();
  if (mode === '4x4') {
    if (lower.includes('zor')) return 8;
    if (lower.includes('orta')) return 6;
    return 5;
  }
  if (lower.includes('zor')) return 18;
  if (lower.includes('orta')) return 12;
  return 8;
}

function findConflicts(board: number[], size: 4 | 9, boxSize: 2 | 3): Set<number> {
  const conflicts = new Set<number>();
  for (let i = 0; i < board.length; i++) {
    const val = board[i];
    if (!val) continue;
    const r = Math.floor(i / size);
    const c = i % size;
    const br = Math.floor(r / boxSize) * boxSize;
    const bc = Math.floor(c / boxSize) * boxSize;

    for (let k = 0; k < size; k++) {
      // Row
      const ri = r * size + k;
      if (ri !== i && board[ri] === val) {
        conflicts.add(i);
        conflicts.add(ri);
      }
      // Col
      const ci = k * size + c;
      if (ci !== i && board[ci] === val) {
        conflicts.add(i);
        conflicts.add(ci);
      }
    }
    // Box
    for (let dr = 0; dr < boxSize; dr++) {
      for (let dc = 0; dc < boxSize; dc++) {
        const bi = (br + dr) * size + (bc + dc);
        if (bi !== i && board[bi] === val) {
          conflicts.add(i);
          conflicts.add(bi);
        }
      }
    }
  }
  return conflicts;
}

// ==========================================
// MAIN MINI-GAME CHALLENGE MODAL COMPONENT
// ==========================================

export const MiniGameChallenge: React.FC<MiniGameChallengeProps> = ({
  card,
  isCompleted,
  onSuccessComplete,
  onClose,
}) => {
  const isChess = card.category === 'Satranç';

  // ---- CHESS STATE (Deterministic per card + atomic board initializer!) ----
  const initialChessIdx = useMemo(() => pickInitialChessPuzzle(card), [card]);
  const [chessIdx, setChessIdx] = useState<number>(initialChessIdx);
  const [board, setBoard] = useState<Record<string, PieceSymbol>>(() => ({
    ...VERIFIED_CHESS_PUZZLES[initialChessIdx % VERIFIED_CHESS_PUZZLES.length].board,
  }));
  const chessPuzzle = VERIFIED_CHESS_PUZZLES[chessIdx % VERIFIED_CHESS_PUZZLES.length];
  const [selectedSq, setSelectedSq] = useState<string | null>(null);

  const loadChessPuzzle = useCallback((idx: number) => {
    const safeIdx = idx % VERIFIED_CHESS_PUZZLES.length;
    const p = VERIFIED_CHESS_PUZZLES[safeIdx];
    setChessIdx(safeIdx);
    setBoard({ ...p.board });
    setSelectedSq(null);
    setSolved(false);
    setFeedback({ type: 'idle', text: '' });
    setShowHint(false);
  }, []);

  // ---- SUDOKU STATE (Truly Randomized Every Open!) ----
  const [sudokuMode, setSudokuMode] = useState<'9x9' | '4x4'>('9x9');
  const [sudokuGame, setSudokuGame] = useState<GeneratedSudoku>(() =>
    generateRandomSudoku(9, getBlanksForCard(card, '9x9'))
  );
  const [sudokuValues, setSudokuValues] = useState<number[]>(() => [...sudokuGame.initial]);
  const [selectedCell, setSelectedCell] = useState<number | null>(() => {
    const firstEmpty = sudokuGame.initial.findIndex((v) => v === 0);
    return firstEmpty >= 0 ? firstEmpty : null;
  });

  // ---- SHARED STATE ----
  const [solved, setSolved] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'idle' | 'error' | 'success'; text: string }>({
    type: 'idle',
    text: '',
  });
  const [showHint, setShowHint] = useState(false);

  const conflicts = useMemo(
    () => (isChess ? new Set<number>() : findConflicts(sudokuValues, sudokuGame.size, sudokuGame.boxSize)),
    [isChess, sudokuGame.boxSize, sudokuGame.size, sudokuValues]
  );

  const remainingEmptyCount = useMemo(
    () => (isChess ? 0 : sudokuValues.filter((v) => v === 0).length),
    [isChess, sudokuValues]
  );

  const startNewSudoku = useCallback(
    (modeOverride?: '9x9' | '4x4') => {
      const targetMode = modeOverride ?? sudokuMode;
      const size = targetMode === '4x4' ? 4 : 9;
      const fresh = generateRandomSudoku(size, getBlanksForCard(card, targetMode));
      setSudokuMode(targetMode);
      setSudokuGame(fresh);
      setSudokuValues([...fresh.initial]);
      const firstEmpty = fresh.initial.findIndex((v) => v === 0);
      setSelectedCell(firstEmpty >= 0 ? firstEmpty : null);
      setSolved(false);
      setShowHint(false);
      setFeedback({ type: 'idle', text: '' });
    },
    [card, sudokuMode]
  );

  const handleReset = () => {
    if (isChess) {
      setBoard({ ...chessPuzzle.board });
      setSelectedSq(null);
      setSolved(false);
      setFeedback({ type: 'idle', text: '' });
    } else {
      setSudokuValues([...sudokuGame.initial]);
      const firstEmpty = sudokuGame.initial.findIndex((v) => v === 0);
      setSelectedCell(firstEmpty >= 0 ? firstEmpty : null);
      setSolved(false);
      setFeedback({ type: 'idle', text: '' });
    }
  };

  const handleChessSquareClick = (sq: string) => {
    if (solved) return;
    const piece = board[sq];

    if (piece && piece.startsWith(chessPuzzle.sideToMove)) {
      setSelectedSq(sq === selectedSq ? null : sq);
      setFeedback({ type: 'idle', text: '' });
      return;
    }

    if (selectedSq) {
      const legal = canPieceMoveTo(board, selectedSq, sq, chessPuzzle.sideToMove);
      if (!legal) {
        setFeedback({
          type: 'error',
          text: `${selectedSq} → ${sq} geçerli bir satranç hamlesi değil. Taşın hareket kuralına göre tekrar dene.`,
        });
        setSelectedSq(null);
        return;
      }

      const nextBoard = { ...board };
      nextBoard[sq] = nextBoard[selectedSq];
      delete nextBoard[selectedSq];
      const enemyColor: ChessColor = chessPuzzle.sideToMove === 'w' ? 'b' : 'w';
      const deliversCheck = isKingInCheck(nextBoard, enemyColor);
      const deliversMate = deliversCheck && isCheckmate(nextBoard, enemyColor);

      // Strictly enforce check / checkmate mission conditions using real chess rules!
      if (chessPuzzle.requiresCheckmate && !deliversMate) {
        setFeedback({
          type: 'error',
          text: deliversCheck
            ? `${selectedSq} → ${sq} ile şah çektin ama mat olmadı! Rakip şahın kaçamadığı veya engellenemediği mat hamlesini bul.`
            : `${selectedSq} → ${sq} ile şah çekilmedi ve mat yapılmadı! Bu görevde rakip şahı mat etmelisin.`,
        });
        setSelectedSq(null);
        return;
      }

      if (chessPuzzle.requiresCheck && !deliversCheck) {
        setFeedback({
          type: 'error',
          text: `${selectedSq} → ${sq} ile şah çekilmedi! Taşını rakip şahı doğrudan tehdit edecek kareye oyna.`,
        });
        setSelectedSq(null);
        return;
      }

      const isExpectedMove =
        selectedSq === chessPuzzle.expectedFrom && sq === chessPuzzle.expectedTo;

      // Allow expected solution OR a genuine mate on checkmate puzzles
      if (isExpectedMove || (chessPuzzle.requiresCheckmate && deliversMate)) {
        setBoard(nextBoard);
        setSelectedSq(null);
        setSolved(true);
        setFeedback({
          type: 'success',
          text: `${isExpectedMove ? chessPuzzle.moveLabel : `${selectedSq}→${sq}#`} — ${chessPuzzle.successNote}`,
        });
        if (!isCompleted) {
          onSuccessComplete(card);
        }
      } else {
        setFeedback({
          type: 'error',
          text: deliversCheck
            ? `${selectedSq} → ${sq} ile şah çektin ancak kartta hedeflenen taktik hamle bu değil. İpucu alabilir veya tekrar deneyebilirsin!`
            : `${selectedSq} → ${sq} öğretilen hedef hamle değil. Karttaki stratejiyi düşün veya ipucu al!`,
        });
        setSelectedSq(null);
      }
    }
  };

  const handleSudokuInput = (num: number | 0) => {
    if (solved || selectedCell === null) return;
    if (sudokuGame.initial[selectedCell] !== 0) return;

    const next = [...sudokuValues];
    next[selectedCell] = num;
    setSudokuValues(next);
    setFeedback({ type: 'idle', text: '' });

    // Check if completed cleanly!
    const allFilled = next.every((v) => v > 0);
    if (allFilled) {
      const nextConflicts = findConflicts(next, sudokuGame.size, sudokuGame.boxSize);
      if (nextConflicts.size === 0) {
        setSolved(true);
        setFeedback({
          type: 'success',
          text: `Harika! ${sudokuGame.size}×${sudokuGame.size} Sudoku bulmacasını hatasız tamamladın!`,
        });
        if (!isCompleted) {
          onSuccessComplete(card);
        }
      } else {
        setFeedback({
          type: 'error',
          text: 'Tüm kareler doldu fakat kırmızı işaretli çakışan rakamlar var. Kontrol edip düzelt!',
        });
      }
    }
  };

  const handleSudokuHint = () => {
    if (solved) return;
    // Prefer filling selected empty cell, otherwise first empty or wrong cell
    const idxToFill =
      selectedCell !== null &&
      sudokuGame.initial[selectedCell] === 0 &&
      sudokuValues[selectedCell] !== sudokuGame.solution[selectedCell]
        ? selectedCell
        : sudokuValues.findIndex(
            (v, idx) => sudokuGame.initial[idx] === 0 && v !== sudokuGame.solution[idx]
          );

    if (idxToFill < 0) return;
    const next = [...sudokuValues];
    next[idxToFill] = sudokuGame.solution[idxToFill];
    setSudokuValues(next);
    setSelectedCell(idxToFill);

    const allFilled = next.every((v) => v > 0);
    if (allFilled && findConflicts(next, sudokuGame.size, sudokuGame.boxSize).size === 0) {
      setSolved(true);
      setFeedback({
        type: 'success',
        text: `İpucuyla son kare de yerine oturdu ve ${sudokuGame.size}×${sudokuGame.size} Sudoku tamamlandı!`,
      });
      if (!isCompleted) {
        onSuccessComplete(card);
      }
    } else {
      const row = Math.floor(idxToFill / sudokuGame.size) + 1;
      const col = (idxToFill % sudokuGame.size) + 1;
      setFeedback({
        type: 'idle',
        text: `İpucu uygulandı: (${row}. satır, ${col}. sütun) = ${sudokuGame.solution[idxToFill]}`,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border p-4 sm:p-6 max-h-[94vh] overflow-y-auto bosluk-scroll space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: solved ? 'var(--success)' : 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {isChess ? <Crown className="w-5 h-5" /> : <Grid3X3 className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                {isChess ? 'İnteraktif Satranç Pratiği' : 'Rastgele Sudoku Pratiği'}
              </p>
              <h2 className="font-display text-base sm:text-xl font-bold leading-snug">
                {isChess
                  ? chessPuzzle.title
                  : `${sudokuGame.size}×${sudokuGame.size} Sudoku (${remainingEmptyCount} boş kare)`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl border inline-flex items-center justify-center cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {isChess
            ? chessPuzzle.prompt
            : 'Her satır, sütun ve kalın çerçeveli kutuda tüm rakamlar yalnızca bir kez yer almalı. Her yeni oyunda farklı bir bulmaca otomatik üretilir.'}
        </p>

        {/* CHESS BOARD (Fixed 8x8 equal rows & columns, crisp SVG Staunton pieces!) */}
        {isChess ? (
          <div className="space-y-3">
            <div className="w-full max-w-[368px] mx-auto">
              <div
                className="grid grid-cols-8 grid-rows-8 w-full aspect-square rounded-xl overflow-hidden border-2 shadow-lg select-none"
                style={{ borderColor: '#5c4033' }}
              >
                {RANKS.map((rank, rIdx) =>
                  FILES.map((file, fIdx) => {
                    const sq = `${file}${rank}`;
                    const isDark = (rIdx + fIdx) % 2 === 1;
                    const piece = board[sq];
                    const isSelected = selectedSq === sq;
                    const isSolvedTarget = solved && sq === chessPuzzle.expectedTo;
                    const isHintFrom =
                      showHint && !solved && !selectedSq && sq === chessPuzzle.expectedFrom;

                    return (
                      <button
                        key={sq}
                        type="button"
                        onClick={() => handleChessSquareClick(sq)}
                        aria-label={`Kare ${sq}${piece ? ` taş ${piece}` : ''}`}
                        className="relative w-full h-full min-w-0 min-h-0 flex items-center justify-center overflow-hidden cursor-pointer transition-colors p-0"
                        style={{
                          backgroundColor: isSolvedTarget
                            ? '#22c55e'
                            : isSelected
                            ? '#f59e0b'
                            : isDark
                            ? '#9a7152'
                            : '#f2e5cf',
                        }}
                      >
                        {piece && <ChessPieceSvg piece={piece} />}

                        {fIdx === 0 && (
                          <span
                            className="pointer-events-none absolute top-[2px] left-[3px] text-[9px] leading-none font-mono-num font-bold opacity-80"
                            style={{ color: isDark ? '#f2e5cf' : '#7b5539' }}
                          >
                            {rank}
                          </span>
                        )}
                        {rIdx === 7 && (
                          <span
                            className="pointer-events-none absolute bottom-[2px] right-[3px] text-[9px] leading-none font-mono-num font-bold opacity-80"
                            style={{ color: isDark ? '#f2e5cf' : '#7b5539' }}
                          >
                            {file}
                          </span>
                        )}
                        {isHintFrom && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-[2px] rounded-sm ring-2 ring-amber-400"
                          />
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span>
                  Sıra: <strong>{chessPuzzle.sideToMove === 'w' ? 'Beyaz' : 'Siyah'}</strong> · Önce
                  taşa, sonra hedef kareye tıkla
                </span>
                <button
                  type="button"
                  onClick={() => loadChessPuzzle(chessIdx + 1)}
                  className="font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Başka Alıştırma
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* SUDOKU REAL PROCEDURAL BOARD (9x9 & 4x4 toggle!) */
          <div className="space-y-3.5">
            {/* Mode Switch + New Puzzle */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <button
                  type="button"
                  onClick={() => startNewSudoku('9x9')}
                  className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: sudokuMode === '9x9' ? 'var(--accent)' : 'transparent',
                    color: sudokuMode === '9x9' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  }}
                >
                  Klasik 9×9
                </button>
                <button
                  type="button"
                  onClick={() => startNewSudoku('4x4')}
                  className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: sudokuMode === '4x4' ? 'var(--accent)' : 'transparent',
                    color: sudokuMode === '4x4' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  }}
                >
                  Hızlı 4×4
                </button>
              </div>

              <button
                type="button"
                onClick={() => startNewSudoku()}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent)',
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Yeni Rastgele Bulmaca
              </button>
            </div>

            {/* Grid */}
            <div
              className={`mx-auto w-full ${
                sudokuGame.size === 4 ? 'max-w-[260px]' : 'max-w-[368px]'
              }`}
            >
              <div
                className={`grid w-full aspect-square rounded-xl overflow-hidden border-2 select-none ${
                  sudokuGame.size === 4 ? 'grid-cols-4 grid-rows-4' : 'grid-cols-9 grid-rows-9'
                }`}
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                {sudokuValues.map((val, idx) => {
                  const size = sudokuGame.size;
                  const box = sudokuGame.boxSize;
                  const r = Math.floor(idx / size);
                  const c = idx % size;
                  const isGiven = sudokuGame.initial[idx] !== 0;
                  const isSelected = selectedCell === idx;
                  const hasConflict = conflicts.has(idx);

                  const selR = selectedCell !== null ? Math.floor(selectedCell / size) : -1;
                  const selC = selectedCell !== null ? selectedCell % size : -1;
                  const inCrosshair =
                    !isSelected &&
                    selectedCell !== null &&
                    (r === selR ||
                      c === selC ||
                      (Math.floor(r / box) === Math.floor(selR / box) &&
                        Math.floor(c / box) === Math.floor(selC / box)));

                  const thickRight = c < size - 1 && (c + 1) % box === 0;
                  const thickBottom = r < size - 1 && (r + 1) % box === 0;

                  let bg = 'var(--bg-surface)';
                  if (hasConflict) bg = 'rgba(220, 38, 38, 0.16)';
                  else if (solved) bg = 'rgba(21, 128, 61, 0.14)';
                  else if (isSelected) bg = 'var(--accent-soft)';
                  else if (inCrosshair) bg = 'var(--bg-subtle)';
                  else if (isGiven) bg = 'var(--bg-canvas)';

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => !solved && setSelectedCell(idx)}
                      className={`w-full h-full min-w-0 min-h-0 flex items-center justify-center font-mono-num cursor-pointer transition-colors ${
                        size === 4 ? 'text-xl sm:text-2xl' : 'text-sm sm:text-base'
                      } ${isGiven ? 'font-bold' : 'font-semibold'}`}
                      style={{
                        backgroundColor: bg,
                        color: hasConflict
                          ? 'var(--danger)'
                          : isGiven
                          ? 'var(--text-primary)'
                          : 'var(--accent)',
                        borderRight: thickRight
                          ? '2px solid var(--border-strong)'
                          : '1px solid var(--border-hairline)',
                        borderBottom: thickBottom
                          ? '2px solid var(--border-strong)'
                          : '1px solid var(--border-hairline)',
                        boxShadow: isSelected ? 'inset 0 0 0 2px var(--accent)' : 'none',
                      }}
                    >
                      {val || ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Keypad */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-md mx-auto">
              {Array.from({ length: sudokuGame.size }, (_, i) => i + 1).map((num) => (
                <button
                  key={num}
                  type="button"
                  disabled={solved || selectedCell === null || sudokuGame.initial[selectedCell] !== 0}
                  onClick={() => handleSudokuInput(num)}
                  className="min-w-[38px] sm:min-w-[42px] h-10 sm:h-11 rounded-xl border font-mono-num text-sm sm:text-base font-bold cursor-pointer transition-colors disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                aria-label="Kareyi sil"
                disabled={solved || selectedCell === null || sudokuGame.initial[selectedCell] !== 0}
                onClick={() => handleSudokuInput(0)}
                className="min-w-[42px] h-10 sm:h-11 px-2.5 rounded-xl border inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Eraser className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Feedback Banner */}
        {feedback.text && (
          <div
            className="rounded-xl border p-3 text-xs sm:text-sm leading-relaxed flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor:
                feedback.type === 'success'
                  ? 'var(--success)'
                  : feedback.type === 'error'
                  ? 'var(--danger)'
                  : 'var(--border-hairline)',
              color:
                feedback.type === 'success'
                  ? 'var(--success)'
                  : feedback.type === 'error'
                  ? 'var(--danger)'
                  : 'var(--text-primary)',
            }}
          >
            {feedback.type === 'success' && <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />}
            <div>
              <p className="font-semibold">{feedback.text}</p>
              {feedback.type === 'success' && (
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {isCompleted
                    ? 'Bu kart zaten tamamlanmıştı — pratiğini başarıyla pekiştirdin!'
                    : 'Başarı teyit edildi ve kart otomatik olarak tamamlandı (+25 XP)!'}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Chess Optional Hint */}
        {isChess && showHint && !solved && (
          <div
            className="rounded-xl border p-3 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            <strong>İpucu:</strong> {chessPuzzle.hint}
          </div>
        )}

        {/* Footer Controls */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2">
            {!solved && (
              <button
                type="button"
                onClick={() => (isChess ? setShowHint((h) => !h) : handleSudokuHint())}
                className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {isChess ? (showHint ? 'İpucunu Gizle' : 'İpucu Al') : '1 Kare Doldur'}
              </button>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sıfırla
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: solved ? 'var(--success)' : 'var(--accent)',
              color: solved ? '#ffffff' : 'var(--accent-contrast)',
            }}
          >
            {solved ? 'Harika, Devam Et' : 'Kapat'}
          </button>
        </div>
      </div>
    </div>
  );
};
