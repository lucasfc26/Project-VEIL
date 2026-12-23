/**
 * Tamanho fixo das mensagens que levam segredos. O HTTPS esconde o conteúdo, mas não o tamanho: sem isto,
 * quem observasse a rede distinguiria "success" de "sabotage" só pelo comprimento.
 */
export const SECRET_SIZE = { vote: 64, action: 80, self: 160 } as const;

/** Preenche com espaços até o JSON do conteúdo ter `size` caracteres. */
export const paddingFor = (secret: object, size: number): string => ' '.repeat(Math.max(0, size - JSON.stringify(secret).length));
