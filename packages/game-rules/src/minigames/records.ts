import type { RandomInt } from '../match.js';
import { between, range, sample, type Minigame } from './minigame.js';

/** Características de uma pasta: índices que a interface traduz em setor, ano e carimbo. */
export interface Folder {
  readonly sector: number;
  readonly year: number;
  readonly seal: number;
}
export const FOLDER_OPTIONS = 4;

/** Só uma pasta tem as três características pedidas. */
export interface SearchPuzzle {
  readonly kind: 'search';
  readonly wanted: Folder;
  readonly folders: readonly Folder[];
}

const sameFolder = (a: Folder, b: Folder): boolean => a.sector === b.sector && a.year === b.year && a.seal === b.seal;

export const search: Minigame<SearchPuzzle> = {
  create(random) {
    const draw = (): Folder => ({ sector: random(FOLDER_OPTIONS), year: random(FOLDER_OPTIONS), seal: random(FOLDER_OPTIONS) });
    const wanted = draw();
    const folders = [wanted];
    // Parte das pastas erra só uma característica, para não bastar conferir a primeira.
    while (folders.length < 8) {
      const near = folders.length < 5;
      const field = (['sector', 'year', 'seal'] as const)[random(3)]!;
      const candidate = near ? { ...wanted, [field]: (wanted[field] + 1 + random(FOLDER_OPTIONS - 1)) % FOLDER_OPTIONS } : draw();
      if (!folders.some((folder) => sameFolder(folder, candidate))) folders.push(candidate);
    }
    return { kind: 'search', wanted, folders: sample(folders, folders.length, random) };
  },
  check: ({ wanted, folders }, answer) => answer.length === 1 && folders[answer[0]!] !== undefined && sameFolder(folders[answer[0]!]!, wanted),
  solve: ({ wanted, folders }) => [folders.findIndex((folder) => sameFolder(folder, wanted))],
};

/** Livro de estoque em que entrada menos saída deveria dar o saldo. Uma linha foi adulterada. */
export interface AuditPuzzle {
  readonly kind: 'audit';
  readonly rows: readonly { readonly received: number; readonly used: number; readonly balance: number }[];
}

export const audit: Minigame<AuditPuzzle> = {
  create(random) {
    const wrong = random(5);
    const rows = range(5).map((i) => {
      const received = between(random, 40, 95);
      const used = between(random, 11, 35);
      return { received, used, balance: received - used + (i === wrong ? [-10, -2, -1, 1, 2, 10][random(6)]! : 0) };
    });
    return { kind: 'audit', rows };
  },
  check: (puzzle, answer) => answer.length === 1 && answer[0] === audit.solve(puzzle)[0],
  solve: ({ rows }) => [rows.findIndex(({ received, used, balance }) => received - used !== balance)],
};

/** Dois registros quase iguais. A resposta são as linhas que diferem, em qualquer ordem. */
export interface ComparePuzzle {
  readonly kind: 'compare';
  readonly left: readonly string[];
  readonly right: readonly string[];
}

const LETTERS = 'ABCDEFGHJKLMNPRSTUVXZ';
const code = (random: RandomInt): string => `${LETTERS[random(LETTERS.length)]}${LETTERS[random(LETTERS.length)]}-${between(random, 1000, 9999)}`;

/** Troca um dos algarismos por outro. */
function forge(text: string, random: RandomInt): string {
  const at = text.length - 1 - random(4);
  return text.slice(0, at) + String((Number(text[at]) + 1 + random(9)) % 10) + text.slice(at + 1);
}

export const compare: Minigame<ComparePuzzle> = {
  create(random) {
    const left = range(6).map(() => code(random));
    const forged = new Set(sample(range(left.length), between(random, 2, 3), random));
    return { kind: 'compare', left, right: left.map((text, i) => (forged.has(i) ? forge(text, random) : text)) };
  },
  check(puzzle, answer) {
    const expected = compare.solve(puzzle);
    return answer.length === expected.length && new Set(answer).size === answer.length && expected.every((line) => answer.includes(line));
  },
  solve: ({ left, right }) => range(left.length).filter((i) => left[i] !== right[i]),
};
