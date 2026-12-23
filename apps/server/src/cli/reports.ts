import { withDatabase } from './connect.js';

/**
 * Leitura das denúncias:
 *   node dist/cli/reports.js              lista as que esperam leitura
 *   node dist/cli/reports.js ID           mostra uma, com a conversa que a acompanha
 *   node dist/cli/reports.js ID resolver  tira da lista de espera
 */
const [id, action] = process.argv.slice(2);
if (action !== undefined && action !== 'resolver') throw new Error(`Ação desconhecida: ${action}`);

interface Line {
  readonly channel: string;
  readonly name: string;
  readonly text: string;
}

const when = (date: Date): string => date.toISOString().replace('T', ' ').slice(0, 16);

await withDatabase(async ({ playerReport }) => {
  if (!id) {
    const waiting = await playerReport.findMany({ where: { reviewedAt: null }, orderBy: { createdAt: 'asc' }, take: 50 });
    if (waiting.length === 0) return console.log('Nenhuma denúncia esperando leitura.');
    console.table(waiting.map((report) => ({ ID: report.id, Quando: when(report.createdAt), Motivo: report.reason, Denunciado: report.reportedName, Conta: report.reportedProfileId ?? 'visitante', 'Quem denunciou': report.reporterName })));
    return;
  }
  const report = await playerReport.findUniqueOrThrow({ where: { id } });
  if (action === 'resolver') {
    await playerReport.update({ where: { id }, data: { reviewedAt: new Date() } });
    return console.log('Denúncia resolvida.');
  }
  // O mesmo jogador denunciado por pessoas diferentes pesa mais que uma denúncia só.
  const others = report.reportedProfileId ? await playerReport.count({ where: { reportedProfileId: report.reportedProfileId, id: { not: id } } }) : 0;
  console.log(`${when(report.createdAt)} UTC, sala ${report.roomCode}, motivo: ${report.reason}`);
  console.log(`${report.reporterName} denunciou ${report.reportedName} (${report.reportedProfileId ?? 'visitante'}), que tem outras ${others} denúncias.\n`);
  for (const { channel, name, text } of report.messages as unknown as Line[]) console.log(`[${channel}] ${name}: ${text}`);
});
