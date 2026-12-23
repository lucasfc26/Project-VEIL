import { describe, expect, it } from 'vitest';
import { loudness, spatial } from './spatial';

describe('som posicional', () => {
  const listener = { x: 100, y: 100 };

  it('é máximo e central junto à fonte', () => {
    expect(spatial(listener, listener, 200)).toEqual({ gain: 1, pan: 0 });
  });

  it('cai com a distância e some no limite do alcance', () => {
    const near = spatial({ x: 140, y: 100 }, listener, 200).gain;
    const far = spatial({ x: 240, y: 100 }, listener, 200).gain;
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0);
    expect(spatial({ x: 300, y: 100 }, listener, 200).gain).toBe(0);
    expect(spatial({ x: 900, y: 100 }, listener, 200).gain).toBe(0);
  });

  it('vem do lado em que a fonte está', () => {
    expect(spatial({ x: 160, y: 100 }, listener, 200).pan).toBeGreaterThan(0);
    expect(spatial({ x: 40, y: 100 }, listener, 200).pan).toBeLessThan(0);
  });

  it('volume zero silencia e volume máximo não altera', () => {
    expect([loudness(0), loudness(1)]).toEqual([0, 1]);
  });
});
