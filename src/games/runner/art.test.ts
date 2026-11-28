import { describe, expect, it } from 'vitest';
import { DECOR, LOW, TALL, WORLDS } from './art';

const items = Object.keys(import.meta.glob('../../../public/runner/items/*.webp')).map((k) => k.split('/').pop()!.replace('.webp', ''));
const bgs = Object.keys(import.meta.glob('../../../public/runner/bg/*.webp')).map((k) => k.split('/').pop()!.replace('.webp', ''));
const shapes = Object.keys(import.meta.glob('../../../public/squishy/shapes/*-back.webp')).map((k) => k.split('/').pop()!.replace('-back.webp', ''));
const maps = Object.keys(import.meta.glob('../../../public/squishy/maps/*-back.png')).map((k) => k.split('/').pop()!.replace('-back.png', ''));

const runs = Object.keys(import.meta.glob('../../../public/squishy/shapes/*-back-run[12].webp')).map((k) => k.split('/').pop()!.replace('.webp', ''));
const runMaps = Object.keys(import.meta.glob('../../../public/squishy/maps/*-back-run[12].png')).map((k) => k.split('/').pop()!.replace('.png', ''));
const anchors = Object.keys((await import('../../lobby/carnival/anchors.json')).default as Record<string, unknown>);

describe('the pictures of the chase are all there', () => {
  it('every obstacle, decoration, gate, finish, star, Shovi frame and power-up that the painter asks for has its picture', () => {
    const need = [...LOW, ...TALL].map((o) => o.id).concat(DECOR.map((d) => d.id), ['gate', 'finish', 'star', 'magnet', 'shield', 'run1', 'run2', 'laugh', 'surprised', 'sorry', 'flyaway']);
    expect(need.filter((id) => !items.includes(id))).toEqual([]);
    expect(LOW).toHaveLength(6);
    expect(TALL).toHaveLength(3);
    expect(DECOR).toHaveLength(9);
  });
  it('the three backgrounds, and the nine animals from behind with their own part maps', () => {
    expect(WORLDS.map((w) => w.bg).filter((id) => !bgs.includes(id))).toEqual([]);
    const animals = ['cat', 'dog', 'rabbit', 'fish', 'bird', 'lion', 'monkey', 'elephant', 'giraffe'];
    expect(animals.filter((a) => !shapes.includes(a))).toEqual([]);
    expect(animals.filter((a) => !maps.includes(a))).toEqual([]);
  });
  it('the seven runners have two run poses, part maps and anchors each; the fish and the giraffe keep the hop', () => {
    const runners = ['cat', 'dog', 'rabbit', 'bird', 'lion', 'monkey', 'elephant'];
    const want = runners.flatMap((a) => [`${a}-back-run1`, `${a}-back-run2`]);
    expect(want.filter((id) => !runs.includes(id))).toEqual([]);
    expect(want.filter((id) => !runMaps.includes(id))).toEqual([]);
    expect(want.filter((id) => !anchors.includes(`shape:${id}`))).toEqual([]);
    expect(runs.filter((id) => /^(fish|giraffe)-/.test(id))).toEqual([]);
  });
});
