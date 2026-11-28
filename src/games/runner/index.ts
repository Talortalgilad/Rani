import type { GameContext, GameModule } from '../types';
import type { ChaseHandle } from './chase';

/**
 * The chase of the balloons ("מרדף הבלונים"): a game like the others (the gate of the maths at the entrance, an island in the lobby, a card on the home screen). The game itself is loaded
 * when it opens (chase.ts: the engine, the painter, the pictures), so the home screen does not carry it.
 */
let chase: ChaseHandle | null = null;
let alive = false;

const runner: GameModule = {
  id: 'runner',
  title: 'מרדף הבלונים',
  icon: '🎈',
  color: '#9b5de5',
  mount(c: GameContext) {
    alive = true;
    void import('./chase').then((m) => {
      if (alive) chase = m.mountChase(c);
    });
  },
  canInterrupt: () => true,
  pause() {
    chase?.pause();
  },
  resume() {},
  unmount() {
    alive = false;
    chase?.unmount();
    chase = null;
  },
};
export default runner;
