import type { GameContext, GameModule } from '../types';
import type { DiffHandle } from './game';

/** "What changed?" (stage 0, the prototype): two almost equal pictures, and she finds what is different. The game itself is loaded when it opens (game.ts). */
let game: DiffHandle | null = null;
let alive = false;

const diff: GameModule = {
  id: 'diff',
  title: 'מה השתנה?',
  icon: '🔍',
  color: '#2bb3a3',
  mount(c: GameContext) {
    alive = true;
    void import('./game').then((m) => {
      if (alive) game = m.mountDiff(c);
    });
  },
  canInterrupt: () => true,
  pause() {
    game?.pause();
  },
  resume() {
    game?.resume();
  },
  unmount() {
    alive = false;
    game?.unmount();
    game = null;
  },
};
export default diff;
