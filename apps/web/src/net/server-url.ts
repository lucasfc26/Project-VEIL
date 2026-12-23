/** Em produção o servidor atende no mesmo endereço da página; em desenvolvimento, na porta 3001 desta máquina. */
export const SERVER_URL: string = import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:3001` : location.origin);
