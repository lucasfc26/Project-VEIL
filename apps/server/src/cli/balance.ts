import { withDatabase } from './connect.js';

/**
 * Equilíbrio das partidas gravadas: `node dist/cli/balance.js [dias]`, com 30 dias por padrão. É o que orienta mudanças nos
 * tempos de fase; as regras de equipe e de infiltrados são as oficiais e não mudam por causa destes números.
 */
const days = Number(process.argv[2] ?? 30);
if (!Number.isFinite(days) || days <= 0) throw new Error('Informe um número de dias');

interface CountRow {
  readonly jogadores: number;
  readonly partidas: number;
  readonly resistencia: number;
  readonly rejeicoes: number;
  readonly minutos: number;
  readonly abandonos: number;
}

interface PhaseRow {
  readonly fase: string;
  readonly vezes: number;
  readonly media: number;
  readonly p90: number;
}

await withDatabase(async (client) => {
  const since = new Date(Date.now() - days * 86_400_000);
  const counts = await client.$queryRaw<CountRow[]>`
    SELECT "playerCount" AS jogadores,
           count(*)::int AS partidas,
           round(100.0 * count(*) FILTER (WHERE winner = 'resistance') / count(*))::int AS resistencia,
           round(100.0 * count(*) FILTER (WHERE "endReason" = 'rejections') / count(*))::int AS rejeicoes,
           round(avg(extract(epoch FROM "endedAt" - "startedAt")) / 60, 1)::float AS minutos,
           round(100.0 * sum((SELECT count(*) FROM "MatchPlayer" p WHERE p."matchId" = m.id AND p.abandoned)) / sum("playerCount"))::int AS abandonos
    FROM "Match" m WHERE "endedAt" >= ${since} GROUP BY 1 ORDER BY 1`;
  if (counts.length === 0) return console.log(`Nenhuma partida nos últimos ${days} dias.`);
  console.log(`Partidas dos últimos ${days} dias. Porcentagens com menos de 30 partidas ainda não dizem nada.`);
  console.table(counts.map((row) => ({ Jogadores: row.jogadores, Partidas: row.partidas, 'Vitória da Resistência %': row.resistencia, 'Fim por rejeições %': row.rejeicoes, 'Duração média (min)': row.minutos, 'Abandonos %': row.abandonos })));

  const phases = await client.$queryRaw<PhaseRow[]>`
    SELECT payload->>'phase' AS fase, count(*)::int AS vezes,
           round(avg(ms) / 1000)::int AS media,
           round((percentile_cont(0.9) WITHIN GROUP (ORDER BY ms) / 1000)::numeric)::int AS p90
    FROM (
      SELECT e.payload, lead(e."atMs") OVER (PARTITION BY e."matchId" ORDER BY e.sequence) - e."atMs" AS ms
      FROM "MatchEvent" e JOIN "Match" m ON m.id = e."matchId"
      WHERE e.type = 'phase' AND m."endedAt" >= ${since}
    ) spans WHERE ms IS NOT NULL GROUP BY 1 ORDER BY 3 DESC`;
  console.log('Tempo gasto em cada fase. Uma fase que quase sempre chega ao limite está curta demais.');
  console.table(phases.map((row) => ({ Fase: row.fase, Vezes: row.vezes, 'Média (s)': row.media, '90% em até (s)': row.p90 })));
});
