import { INK, RAMP } from '../palette.js';
import type { Raster } from '../raster.js';
import { block, footprint, PAD, prop, screen, type PropSpec } from './kit.js';

/** Pontos de tarefa das operações: um equipamento por minigame, reconhecível de longe. */
export const STATIONS: Record<string, PropSpec> = {
  fuse_panel: fusePanel(),
  breaker_box: breakerBox(),
  control_desk: controlDesk(),
  cipher_terminal: cipherTerminal(),
  tape_library: tapeLibrary(),
  filing_cabinet: filingCabinet(),
  records_desk: recordsDesk(),
  light_table: lightTable(),
  shutdown_console: shutdownConsole(),
  tuner: tuner(),
  oscilloscope: oscilloscope(),
  uplink: uplink(),
};

/** Caixa presa à parede, com porta aberta para a esquerda. */
function wallBox(c: Raster, w: number, h: number): void {
  c.rect(2, 2, w, h, RAMP.steel[2]).hline(2, 2, w, RAMP.steel[4]).vline(2, 2, h, RAMP.steel[3]).vline(1 + w, 2, h, RAMP.steel[1]).hline(2, 1 + h, w, RAMP.steel[1]);
}

/** Circuito: trilhas coloridas entre conectores. */
function fusePanel(): PropSpec {
  return prop(
    48,
    46,
    null,
    (c, frame) => {
      wallBox(c, 42, 40);
      c.rect(6, 6, 34, 32, INK).rect(7, 7, 32, 30, RAMP.petrol[0]);
      for (const [y, ramp, bend] of [[11, RAMP.amber, 6], [18, RAMP.sky, -4], [26, RAMP.green, 5], [32, RAMP.red, -3]] as const) {
        c.hline(9, y, 12, ramp[2]).line(21, y, 25, y + bend, ramp[2]).hline(25, y + bend, 12, ramp[2]);
        c.rect(8, y - 1, 3, 3, ramp[3]).rect(35, y + bend - 1, 3, 3, ramp[3]);
      }
      c.rect(20 + frame * 4, 21, 2, 2, RAMP.paper[4]).rect(31, 40, 3, 1, frame % 2 ? RAMP.amber[4] : RAMP.amber[1]);
    },
    { frameCount: 3, frameMs: 320, object: { kind: 'ElectricalPanel', label: 'Quadro de circuitos', task: 'circuit' } },
  );
}

/** Disjuntores: seis alavancas grandes e um mostrador de carga. */
function breakerBox(): PropSpec {
  return prop(
    50,
    48,
    null,
    (c, frame) => {
      wallBox(c, 44, 42);
      c.rect(6, 5, 36, 10, INK).rect(7, 6, 34, 8, RAMP.amber[0]);
      for (let i = 0; i < 11; i++) c.vline(9 + i * 3, 9 - (i === 5 ? 2 : 0), i === 5 ? 5 : 3, RAMP.amber[2]);
      c.vline(16 + frame * 3, 6, 8, RAMP.red[3]);
      for (let i = 0; i < 6; i++) {
        const x = 7 + i * 6;
        const up = i % 2 === 0;
        c.rect(x, 18, 5, 21, RAMP.rubber[1]).vline(x + 2, 20, 17, INK);
        c.rect(x, up ? 20 : 31, 5, 5, up ? RAMP.amber[3] : RAMP.steel[3]).hline(x, up ? 20 : 31, 5, up ? RAMP.amber[4] : RAMP.steel[4]);
      }
    },
    { frameCount: 2, frameMs: 640, object: { kind: 'ElectricalPanel', label: 'Disjuntores', task: 'breakers' } },
  );
}

/** Mesa de comando com grade de botões luminosos. */
function controlDesk(): PropSpec {
  const [x, y, w, d, h] = [PAD, 14, 54, 20, 15];
  return prop(
    60,
    54,
    footprint(x, y, w, d, h),
    (c, frame) => {
      c.rect(8, 1, 44, 15, RAMP.steel[1]).hline(8, 1, 44, RAMP.steel[4]);
      screen(c, 10, 3, 24, 11, 'wave', frame, RAMP.amber);
      for (const gx of [38, 45]) c.ellipse(gx + 2, 8, 3, 3, RAMP.paper[2]).line(gx + 2, 8, gx + 1 + (frame % 2) * 2, 6, INK);
      block(c, x, y, w, d, h, RAMP.steel, RAMP.darkSteel);
      const lit = [1, 0, 1, 0, 0, 1, 1, 1, 0];
      for (let i = 0; i < 9; i++) {
        const [bx, by] = [21 + (i % 3) * 6, y + 2 + Math.floor(i / 3) * 6];
        c.rect(bx, by, 5, 5, INK).rect(bx + 1, by + 1, 3, 3, lit[(i + frame) % 9] ? RAMP.amber[4] : RAMP.amber[0]);
      }
      for (const sx of [8, 13, 45, 50]) c.vline(sx, y + 4, 12, INK).rect(sx - 1, y + 5 + ((sx * 3) % 8), 3, 3, RAMP.steel[4]);
      c.rect(8, y + d + 3, 20, 8, RAMP.steel[1]).rect(32, y + d + 3, 20, 8, RAMP.steel[1]).rect(16, y + d + 6, 4, 1, RAMP.steel[4]).rect(40, y + d + 6, 4, 1, RAMP.steel[4]);
    },
    { frameCount: 3, frameMs: 450, object: { kind: 'ComputerTerminal', label: 'Mesa de comando', task: 'panel' } },
  );
}

/** Terminal do Diretório: tela vermelha com blocos cifrados. */
function cipherTerminal(): PropSpec {
  const [x, y, w, d, h] = [PAD, 26, 34, 12, 14];
  return prop(
    40,
    56,
    footprint(x, y, w, d, h),
    (c, frame) => {
      c.rect(5, 2, 30, 24, RAMP.darkSteel[2]).hline(5, 2, 30, RAMP.darkSteel[4]).vline(5, 2, 24, RAMP.darkSteel[3]);
      c.rect(7, 4, 26, 19, INK).rect(8, 5, 24, 17, RAMP.red[0]);
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < 5; i++) {
          const on = (row * 7 + i * 5 + frame * 3) % 4;
          c.rect(10 + i * 4, 6 + row * 4, on === 0 ? 1 : 3, on === 1 ? 1 : 3, RAMP.red[on === 2 ? 3 : 2]);
        }
      }
      block(c, x, y, w, d, h, RAMP.darkSteel);
      c.rect(9, y + 3, 22, 6, RAMP.rubber[1]);
      for (let i = 0; i < 20; i += 2) c.set(10 + i, y + 4, RAMP.steel[4]).set(11 + i, y + 6, RAMP.steel[3]);
      c.rect(8, y + d + 3, 24, 7, RAMP.darkSteel[1]).rect(27, y + d + 5, 3, 2, frame % 2 ? RAMP.red[3] : RAMP.red[1]);
    },
    { frameCount: 4, frameMs: 260, object: { kind: 'ComputerTerminal', label: 'Terminal cifrado', task: 'cipher' } },
  );
}

/** Unidade de fitas: dois carretéis girando. */
function tapeLibrary(): PropSpec {
  const [x, y, w, d, h] = [PAD, 2, 38, 9, 46];
  return prop(
    46,
    62,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.navy);
      c.rect(x + 3, y + d + 3, 32, 24, INK).rect(x + 4, y + d + 4, 30, 22, RAMP.navy[1]);
      for (const cx of [x + 11, x + 26]) {
        const cy = y + d + 12;
        c.ellipse(cx, cy, 7, 7, RAMP.steel[3]).ellipse(cx, cy, 5.5, 5.5, RAMP.amber[1]).ellipse(cx, cy, 2, 2, RAMP.steel[4]);
        for (let spoke = 0; spoke < 3; spoke++) {
          const angle = (spoke * Math.PI * 2) / 3 + frame * 0.7;
          c.line(cx, cy, Math.round(cx + Math.cos(angle) * 5), Math.round(cy + Math.sin(angle) * 5), RAMP.steel[4]);
        }
      }
      c.hline(x + 11, y + d + 22, 15, RAMP.amber[2]).rect(x + 16, y + d + 21, 5, 3, RAMP.steel[4]);
      for (let i = 0; i < 6; i++) c.rect(x + 5 + i * 5, y + d + 30, 3, 2, (i + frame) % 3 === 0 ? RAMP.sky[4] : RAMP.sky[1]);
      c.rect(x + 4, y + d + 35, 30, 6, RAMP.navy[1]).hline(x + 4, y + d + 35, 30, INK).rect(x + 16, y + d + 37, 6, 1, RAMP.steel[4]);
    },
    { frameCount: 4, frameMs: 170, object: { kind: 'Machine', label: 'Unidade de fitas', task: 'sequence' } },
  );
}

/** Gaveteiro de aço, com uma gaveta aberta cheia de pastas. */
function filingCabinet(): PropSpec {
  const [x, y, w, d, h] = [PAD, 4, 46, 11, 40];
  return prop(
    52,
    62,
    footprint(x, y, w, d, h),
    (c) => {
      block(c, x, y, w, d, h, RAMP.steel);
      for (const [column, cx] of [x + 2, x + 24].entries()) {
        for (let row = 0; row < 3; row++) {
          const cy = y + d + 2 + row * 12;
          c.rect(cx, cy, 20, 11, RAMP.steel[3]).hline(cx, cy, 20, RAMP.steel[4]).hline(cx, cy + 10, 20, RAMP.steel[1]);
          c.rect(cx + 6, cy + 2, 8, 3, RAMP.paper[3]).rect(cx + 7, cy + 7, 6, 1, INK);
          if (column === 1 && row === 1) {
            c.rect(cx - 1, cy + 1, 22, 13, INK).rect(cx, cy + 2, 20, 5, RAMP.steel[0]);
            for (let i = 0; i < 6; i++) c.rect(cx + 1 + i * 3, cy + (i % 2), 2, 6, [RAMP.paleWood[4], RAMP.red[2], RAMP.paper[3]][i % 3]!);
            c.rect(cx, cy + 7, 20, 6, RAMP.steel[3]).hline(cx, cy + 7, 20, RAMP.steel[4]).rect(cx + 7, cy + 10, 6, 1, INK);
          }
        }
      }
      c.rect(8, y - 2, 14, 6, RAMP.paleWood[3]).hline(8, y - 2, 14, RAMP.paleWood[4]).rect(27, y, 10, 5, RAMP.paper[3]).hline(28, y + 2, 7, RAMP.steel[2]);
    },
    { object: { kind: 'Document', label: 'Gaveteiro', task: 'search' } },
  );
}

/** Escrivaninha com o livro de estoque aberto sob a luminária. */
function recordsDesk(): PropSpec {
  const [x, y, w, d, h] = [PAD, 14, 58, 18, 15];
  return prop(
    64,
    54,
    footprint(x, y, w, d, h),
    (c) => {
      block(c, x, y, w, d, h, RAMP.wood, RAMP.paleWood);
      c.rect(16, y + 2, 28, 13, RAMP.wood[1]).rect(17, y + 2, 13, 12, RAMP.paper[4]).rect(30, y + 2, 13, 12, RAMP.paper[3]).vline(30, y + 2, 12, RAMP.paper[1]);
      for (let i = 0; i < 4; i++) c.hline(19, y + 4 + i * 2, 9, RAMP.steel[2]).hline(32, y + 4 + i * 2, 5, RAMP.steel[2]).hline(39, y + 4 + i * 2, 3, i === 2 ? RAMP.red[3] : RAMP.steel[2]);
      c.rect(50, y + 5, 7, 4, RAMP.rubber[2]).line(53, y + 5, 50, y - 6, RAMP.steel[3]).rect(43, y - 9, 11, 4, RAMP.green[1]).hline(43, y - 9, 11, RAMP.green[3]).hline(44, y - 5, 9, RAMP.amber[4]);
      c.rect(6, y + 4, 6, 9, RAMP.rubber[2]).rect(7, y + 5, 4, 2, RAMP.amber[3]);
      for (let i = 0; i < 6; i++) c.set(7 + (i % 3) * 2 - (i % 3 === 2 ? 1 : 0), y + 8 + Math.floor(i / 3) * 2, RAMP.steel[4]);
      for (const px of [6, 40]) c.rect(px, y + d + 3, 18, 9, RAMP.wood[1]).hline(px, y + d + 3, 18, INK).rect(px + 7, y + d + 7, 4, 1, RAMP.amber[3]);
    },
    { object: { kind: 'Document', label: 'Livro de estoque', task: 'audit' } },
  );
}

/** Mesa de luz com dois documentos lado a lado. */
function lightTable(): PropSpec {
  const [x, y, w, d, h] = [PAD, 8, 54, 22, 14];
  return prop(
    60,
    50,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.steel);
      c.rect(x + 3, y + 3, w - 6, d - 6, RAMP.sky[3]).rect(x + 4, y + 4, w - 8, d - 8, RAMP.sky[4]);
      for (const dx of [9, 33]) {
        c.rect(dx, y + 4, 17, 14, RAMP.paper[4]).rect(dx, y + 4, 17, 2, RAMP.paper[2]);
        for (let i = 0; i < 4; i++) c.hline(dx + 2, y + 8 + i * 2, 13 - ((i * 5) % 6), RAMP.steel[2]);
      }
      c.rect(41, y + 11, 5, 1, RAMP.red[3]).ellipse(29, y + 11, 3, 3, RAMP.steel[3]).ellipse(29, y + 11, 2, 2, RAMP.sky[4]);
      c.rect(x + 5, y + d + 4, 6, 3, INK).rect(x + 6, y + d + 5, 4, 1, frame ? RAMP.sky[4] : RAMP.sky[2]);
    },
    { frameCount: 2, frameMs: 900, object: { kind: 'Document', label: 'Mesa de luz', task: 'compare' } },
  );
}

/** Console de desligamento: seis botões grandes e chave de segurança. */
function shutdownConsole(): PropSpec {
  const [x, y, w, d, h] = [PAD, 20, 50, 18, 15];
  return prop(
    56,
    60,
    footprint(x, y, w, d, h),
    (c, frame) => {
      c.rect(6, 2, 44, 20, RAMP.cloth[1]).hline(6, 2, 44, RAMP.cloth[3]).vline(6, 2, 20, RAMP.cloth[2]);
      screen(c, 9, 4, 22, 14, 'radar', frame, RAMP.red);
      c.rect(35, 5, 12, 4, INK).rect(36, 6, 10, 2, frame % 2 ? RAMP.red[3] : RAMP.red[1]).rect(35, 12, 12, 1, RAMP.cloth[3]).rect(35, 15, 8, 1, RAMP.cloth[3]);
      block(c, x, y, w, d, h, RAMP.cloth);
      const colors = [RAMP.red, RAMP.amber, RAMP.sky, RAMP.green, RAMP.paper, RAMP.navy];
      colors.forEach((ramp, i) => {
        const [bx, by] = [9 + (i % 3) * 10, y + 3 + Math.floor(i / 3) * 7];
        c.ellipse(bx + 3, by + 3, 3.5, 3, INK).ellipse(bx + 3, by + 2, 3, 2.4, ramp[i === frame ? 4 : 2]);
      });
      c.rect(42, y + 4, 8, 9, RAMP.rubber[1]).rect(45, y + 6, 2, 4, RAMP.amber[4]);
      for (let i = 0; i < 6; i++) c.rect(7 + i * 8, y + d + 5, 4, 4, i % 2 ? RAMP.amber[3] : INK);
    },
    { frameCount: 4, frameMs: 420, object: { kind: 'ComputerTerminal', label: 'Console de desligamento', task: 'shutdown' } },
  );
}

/** Sintonizador valvulado com osciloscópio redondo e um botão grande. */
function tuner(): PropSpec {
  const [x, y, w, d, h] = [PAD, 24, 50, 13, 15];
  return prop(
    56,
    58,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, 5, 4, 46, 5, 22, RAMP.wood, RAMP.paleWood);
      c.ellipse(17, 18, 9, 8, INK).ellipse(17, 18, 8, 7, RAMP.green[0]);
      for (let px = -6; px <= 6; px++) c.set(17 + px, Math.round(18 + Math.sin(px * 0.9 + frame * 1.5) * 4), RAMP.green[4]);
      c.hline(10, 18, 14, RAMP.green[2], 0.5);
      c.rect(29, 11, 18, 6, INK).rect(30, 12, 16, 4, RAMP.amber[1]).vline(32 + frame * 4, 12, 4, RAMP.amber[4]);
      c.ellipse(34, 22, 3.4, 3.4, RAMP.steel[4]).ellipse(34, 22, 2, 2, RAMP.steel[1]).ellipse(43, 22, 3.4, 3.4, RAMP.steel[4]).ellipse(43, 22, 2, 2, RAMP.steel[1]);
      block(c, x, y + 4, w, d - 4, h, RAMP.wood, RAMP.paleWood);
      c.vline(48, 0, 5, RAMP.steel[4]).set(48, 0, RAMP.red[3]).rect(8, y + d + 4, 18, 8, RAMP.wood[1]).rect(30, y + d + 4, 18, 8, RAMP.wood[1]).rect(15, y + d + 7, 4, 1, RAMP.amber[3]).rect(37, y + d + 7, 4, 1, RAMP.amber[3]);
    },
    { frameCount: 4, frameMs: 240, object: { kind: 'CommunicationConsole', label: 'Sintonizador', task: 'tuning' } },
  );
}

/** Bastidor com três canais de sinal fora de fase. */
function oscilloscope(): PropSpec {
  const [x, y, w, d, h] = [PAD, 2, 38, 9, 44];
  return prop(
    44,
    60,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.steel);
      for (const [i, ramp] of [RAMP.green, RAMP.amber, RAMP.sky].entries()) {
        const sy = y + d + 3 + i * 11;
        c.rect(x + 3, sy, 32, 10, INK).rect(x + 4, sy + 1, 22, 8, ramp[0]);
        for (let px = 0; px < 20; px++) c.set(x + 5 + px, Math.round(sy + 4.5 + Math.sin((px + i * 5 + frame * 3) * 0.6) * 2.6), ramp[4]);
        c.ellipse(x + 31, sy + 5, 2.6, 2.6, RAMP.steel[4]).set(x + 31, sy + 3, INK);
      }
      c.rect(x + 4, y + d + 37, 30, 4, RAMP.steel[1]).rect(x + 6, y + d + 38, 8, 2, RAMP.rubber[1]).rect(x + 24, y + d + 38, 2, 2, RAMP.green[3]);
    },
    { frameCount: 4, frameMs: 200, object: { kind: 'CommunicationConsole', label: 'Bastidor de sinais', task: 'sync' } },
  );
}

/** Maleta da Resistência montada sobre uma caixa: onde cada um decide o destino da missão. */
function uplink(): PropSpec {
  const [x, y, w, d, h] = [PAD, 24, 46, 14, 16];
  return prop(
    52,
    60,
    footprint(x, y, w, d, h),
    (c, frame) => {
      block(c, x, y, w, d, h, RAMP.wood, RAMP.paleWood);
      c.rect(x, y + d + 2, 3, h - 2, RAMP.wood[3]).rect(x + w - 3, y + d + 2, 3, h - 2, RAMP.wood[2]).rect(18, y + d + 5, 16, 7, RAMP.wood[1]).rect(23, y + d + 7, 6, 3, RAMP.green[2]);
      // Tampa com a tela; base com teclado e duas chaves
      c.rect(9, 5, 32, 21, RAMP.rubber[2]).hline(9, 5, 32, RAMP.rubber[4]).rect(11, 7, 28, 17, INK).rect(12, 8, 26, 15, RAMP.green[0]);
      c.line(18, 11, 25, 20, RAMP.green[4]).line(19, 11, 25, 19, RAMP.green[3]).line(32, 11, 25, 20, RAMP.green[4]).line(31, 11, 25, 19, RAMP.green[3]);
      c.hline(12, 8 + ((frame * 4) % 15), 26, RAMP.green[4], 0.35);
      c.rect(8, 26, 34, 10, RAMP.rubber[1]).hline(8, 26, 34, RAMP.rubber[4]);
      for (let i = 0; i < 16; i += 2) c.set(11 + i, 29, RAMP.steel[4]).set(12 + i, 31, RAMP.steel[3]);
      c.rect(30, 28, 4, 5, RAMP.steel[2]).rect(30, 28, 4, 2, RAMP.paper[4]).rect(36, 28, 4, 5, RAMP.steel[2]).rect(36, 31, 4, 2, RAMP.paper[4]);
      c.vline(43, 2, 24, RAMP.steel[4]).rect(42, 0, 3, 3, frame % 2 ? RAMP.green[4] : RAMP.green[2]);
    },
    { frameCount: 4, frameMs: 300, object: { kind: 'DecisionPoint', label: 'Transmissor da célula' } },
  );
}
