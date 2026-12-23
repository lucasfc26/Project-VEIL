import { Injectable } from '@nestjs/common';
import { BLOCKED_ANYWHERE, BLOCKED_WORDS } from './blocked-terms.js';

/** Trocas comuns para driblar o filtro: números e símbolos no lugar de letras. */
const LOOKALIKES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

/** Uma letra para uma letra, para a posição no texto original continuar valendo. */
const fold = (text: string): string =>
  Array.from(text, (character) => {
    const plain = character.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    return LOOKALIKES[plain] ?? (plain.length === 1 ? plain : ' ');
  }).join('');

/** Aceita letras repetidas e separadores entre elas: "t e r m o", "teeermo". */
const spread = (term: string): string => Array.from(term, (letter) => `${letter}+`).join('[\\s._-]*');

const PATTERN = new RegExp(
  [...BLOCKED_ANYWHERE.map(spread), ...BLOCKED_WORDS.map((word) => `(?<![a-z])${Array.from(word, (letter) => `${letter}+`).join('')}s?(?![a-z])`)].join('|'),
  'g',
);

/**
 * Filtro de termos ofensivos em nomes e mensagens. É uma primeira barreira: não entende contexto,
 * e quem insiste acha um jeito. Por isso também existem silenciar e denunciar.
 */
@Injectable()
export class TermFilter {
  isOffensive(text: string): boolean {
    return fold(text).search(PATTERN) >= 0;
  }

  /** Cobre só os termos, mantendo o resto da mensagem. */
  mask(text: string): string {
    const characters = Array.from(text);
    for (const match of fold(text).matchAll(PATTERN)) characters.fill('*', match.index, match.index + match[0].length);
    return characters.join('');
  }
}
