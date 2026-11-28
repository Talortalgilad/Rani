import { describe, expect, it } from 'vitest';
import { clearHandoff, setHandoff, takeHandoff } from './handoff';

describe('a game that sends her to another for a moment', () => {
  it('the other game takes the handoff once, a different game gets nothing, and the home screen forgets it', () => {
    setHandoff({ from: 'runner', to: 'squishy', mode: 'free' });
    expect(takeHandoff('memory')).toBeNull();
    expect(takeHandoff('squishy')).toEqual({ from: 'runner', to: 'squishy', mode: 'free' });
    expect(takeHandoff('squishy')).toBeNull();
    setHandoff({ from: 'runner', to: 'squishy', mode: 'free' });
    clearHandoff();
    expect(takeHandoff('squishy')).toBeNull();
  });
});
