import { describe, expect, it } from 'vitest';
import { newSquishy } from '../squishy/save';
import { games } from '../registry';
import { bundlesText, chooseRunner } from './pick';

describe('who runs', () => {
  const a = { ...newSquishy('cat'), id: 'a' };
  const b = { ...newSquishy('rabbit'), id: 'b' };
  it('the saved choice if it is still on the shelf, else the newest one, else the ready cat', () => {
    expect(chooseRunner([a, b], 'a').d.id).toBe('a');
    expect(chooseRunner([a, b], 'gone').d.id).toBe('b');
    expect(chooseRunner([a, b], null).d.id).toBe('b');
    const none = chooseRunner([], 'a');
    expect([none.d.shape, none.onShelf]).toEqual(['cat', false]);
  });
  it('the end screen says how many bundles of balloons she brought back', () => {
    expect(bundlesText(1)).toBe('החזרת צרור בלונים אחד');
    expect(bundlesText(2)).toBe('החזרת 2 צרורות בלונים');
    expect(bundlesText(12)).toBe('החזרת 12 צרורות בלונים');
  });
  it('the chase is a game like the others: in the registry (so a card on the home screen, a button in the bar, an island in the lobby), with the gate of the maths at its entrance', () => {
    const g = games.find((x) => x.id === 'runner')!;
    expect(g.title).toBe('מרדף הבלונים');
    expect(g.lobbyIsland).toBeTypeOf('function');
    expect(g.noGate).toBeFalsy();
  });
});
