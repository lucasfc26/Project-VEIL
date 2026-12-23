import { INK, RAMP } from '../palette.js';
import type { Raster } from '../raster.js';
import { block, footprint, PAD, prop, screen, type PropSpec } from './kit.js';

/** Pontos de controle da base: onde os eventos ambientais são resolvidos. */
export const CONTROLS: Record<string, PropSpec> = {
  electrical_panel: electricalPanel(),
  vent_panel: ventPanel(),
  alarm_panel: alarmPanel(),
  camera_station: cameraStation(),
  security_camera: securityCamera(),
  beacon: beacon(),
};

function cabinet(c: Raster, w: number, h: number): void {
  c.rect(2, 2, w, h, RAMP.steel[2]).hline(2, 2, w, RAMP.steel[4]).vline(2, 2, h, RAMP.steel[3]).vline(1 + w, 2, h, RAMP.steel[1]).hline(2, 1 + h, w, RAMP.steel[1]);
}

function electricalPanel(): PropSpec {
  return prop(
    38,
    46,
    null,
    (c, frame) => {
      cabinet(c, 32, 40);
      c.rect(5, 5, 26, 11, RAMP.amber[2]).hline(5, 5, 26, RAMP.amber[3]).line(19, 6, 15, 10, INK).hline(15, 10, 6, INK).line(20, 10, 16, 14, INK);
      c.rect(5, 18, 26, 21, RAMP.rubber[1]);
      for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) c.rect(7 + i * 5, 20 + row * 10, 3, 7, RAMP.steel[3]).rect(7 + i * 5, 20 + row * 10 + ((i + row) % 3 === 0 ? 4 : 0), 3, 3, RAMP.paper[4]);
      c.rect(27, 15, 2, 1, frame ? RAMP.green[4] : RAMP.green[2]).vline(16, 42, 3, RAMP.rubber[3]).vline(20, 42, 3, RAMP.rubber[3]);
    },
    { frameCount: 2, frameMs: 700, object: { kind: 'ElectricalPanel', label: 'Quadro de força', requires: 'POWER_OUTAGE', triggers: 'NONE' } },
  );
}

function ventPanel(): PropSpec {
  return prop(
    46,
    46,
    null,
    (c, frame) => {
      cabinet(c, 40, 40);
      c.ellipse(18, 20, 13, 13, INK).ellipse(18, 20, 12, 12, RAMP.darkSteel[1]);
      for (let blade = 0; blade < 5; blade++) {
        const angle = (blade * Math.PI * 2) / 5 + frame * 0.42;
        for (const spread of [0, 0.22, 0.4]) c.line(18, 20, Math.round(18 + Math.cos(angle + spread) * 10), Math.round(20 + Math.sin(angle + spread) * 10), RAMP.steel[spread === 0 ? 4 : spread < 0.3 ? 3 : 2]);
      }
      c.ellipse(18, 20, 3, 3, RAMP.steel[4]).hline(6, 20, 24, RAMP.steel[1], 0.6).vline(18, 8, 24, RAMP.steel[1], 0.6);
      c.rect(33, 7, 6, 18, RAMP.rubber[1]).rect(34, 9, 4, 2, RAMP.green[3]).rect(34, 13, 4, 2, RAMP.amber[2]).rect(34, 17, 4, 2, RAMP.steel[4]).ellipse(36, 32, 4, 4, RAMP.paper[2]).line(36, 32, 34 + frame, 29, RAMP.red[2]);
    },
    { frameCount: 3, frameMs: 70, object: { kind: 'ElectricalPanel', label: 'Controle de ventilação', requires: 'VENTILATION_FAILURE', triggers: 'NONE' } },
  );
}

function alarmPanel(): PropSpec {
  return prop(
    30,
    38,
    null,
    (c, frame) => {
      cabinet(c, 24, 32);
      screen(c, 5, 5, 18, 9, 'text', frame);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 3; i++) c.rect(6 + i * 5, 17 + row * 4, 3, 3, RAMP.paper[2]).hline(6 + i * 5, 17 + row * 4, 3, RAMP.paper[4]);
      c.rect(21, 17, 2, 4, RAMP.green[3]).rect(21, 23, 2, 4, RAMP.steel[1]).rect(6, 30, 16, 2, RAMP.amber[2]);
    },
    { frameCount: 2, frameMs: 500, object: { kind: 'ElectricalPanel', label: 'Painel do alarme', requires: 'SECURITY_ALERT', triggers: 'NONE' } },
  );
}

function cameraStation(): PropSpec {
  const [x, y, w, d, h] = [PAD, 34, 66, 13, 14];
  return prop(
    74,
    68,
    footprint(x, y, w, d, h),
    (c, frame) => {
      c.rect(5, 2, 62, 32, RAMP.steel[1]).hline(5, 2, 62, RAMP.steel[4]).vline(5, 2, 32, RAMP.steel[3]);
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 3; i++) {
          const [sx, sy] = [8 + i * 19, 4 + row * 15];
          c.rect(sx, sy, 18, 13, INK).rect(sx + 1, sy + 1, 16, 11, RAMP.navy[2]);
          c.rect(sx + 1, sy + 7, 16, 5, RAMP.navy[3]).rect(sx + 3 + ((i * 5 + row * 3) % 8), sy + 5, 4, 5, RAMP.navy[4]).vline(sx + 13 - i * 3, sy + 2, 6, RAMP.sky[1]);
          c.hline(sx + 1, sy + 1 + ((frame * 3 + i * 2 + row) % 11), 16, RAMP.sky[3], 0.45).set(sx + 15, sy + 2, (frame + i + row) % 4 === 0 ? RAMP.red[3] : RAMP.navy[1]);
        }
      }
      block(c, x, y, w, d, h, RAMP.steel, RAMP.darkSteel);
      c.rect(12, y + 4, 24, 6, RAMP.rubber[1]).rect(44, y + 3, 9, 8, RAMP.rubber[1]).rect(47, y, 3, 6, RAMP.steel[4]).rect(46, y - 1, 5, 2, RAMP.rubber[3]).rect(57, y + 4, 3, 3, RAMP.green[3]);
      for (let i = 0; i < 22; i += 2) c.set(13 + i, y + 5, RAMP.steel[4]).set(14 + i, y + 7, RAMP.steel[3]);
      c.rect(7, y + d + 3, 26, 7, RAMP.steel[1]).rect(38, y + d + 3, 26, 7, RAMP.steel[1]).rect(18, y + d + 6, 5, 1, RAMP.steel[4]).rect(49, y + d + 6, 5, 1, RAMP.steel[4]);
    },
    { frameCount: 4, frameMs: 260, object: { kind: 'SecurityCamera', label: 'Câmeras' } },
  );
}

/** Câmera de parede. É cenário: as imagens dela aparecem na estação de câmeras. */
function securityCamera(): PropSpec {
  return prop(
    24,
    20,
    null,
    (c, frame) => {
      c.rect(3, 3, 5, 9, RAMP.steel[2]).vline(3, 3, 9, RAMP.steel[4]).rect(8, 6, 3, 3, RAMP.steel[1]).rect(10, 5, 10, 8, RAMP.steel[3]).hline(10, 5, 10, RAMP.steel[4]).hline(10, 12, 10, RAMP.steel[1]);
      c.rect(18, 7, 3, 5, INK).set(19, 9, RAMP.sky[3]).set(12, 7, frame ? RAMP.red[3] : RAMP.red[1]);
    },
    { frameCount: 2, frameMs: 900 },
  );
}

/** Sinalizador de emergência. A luz vermelha vem da camada de iluminação. */
function beacon(): PropSpec {
  return prop(18, 18, null, (c) => {
    c.rect(4, 10, 10, 4, RAMP.steel[2]).hline(4, 10, 10, RAMP.steel[4]).rect(5, 4, 8, 6, RAMP.red[1]).rect(6, 3, 6, 1, RAMP.red[1]).vline(6, 5, 4, RAMP.red[3]).vline(9, 4, 6, RAMP.steel[1]);
  });
}
