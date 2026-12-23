/**
 * Termos cobertos no chat e recusados em nomes, em minúsculas e sem acento. São insultos de ódio e
 * ofensas sexuais em português e inglês; palavrão comum fica de fora de propósito, porque o jogo é de
 * discussão acalorada. Para ampliar, acrescente aqui e rode os testes do filtro.
 */

/** Procurados em qualquer parte do texto, mesmo com letras repetidas ou separadas. Só termos que não ocorrem dentro de outras palavras. */
export const BLOCKED_ANYWHERE: readonly string[] = ['nigger', 'nigga', 'faggot', 'viadinho', 'traveco', 'hitler', 'estupra', 'macacopreto', 'pretofedido'];

/** Procurados só como palavra inteira, por serem curtos ou parte de outras palavras. */
export const BLOCKED_WORDS: readonly string[] = ['nazi', 'nazista', 'fag', 'retard', 'retardado', 'mongoloide', 'bicha', 'sapatao', 'viado', 'puta', 'vadia', 'cunt', 'whore', 'rapist', 'estuprador', 'pedofilo'];
