import * as T from '../../lobby3d/lib';
import type { LobbyIslandCtx, LobbyIslandHandle } from '../types';

/**
 * The miniature of the chase for the lobby: a short straight road on a green mat, the cat from behind running along it in two steps, and far in front of it Shovi, running with the bunch of balloons.
 * A tap makes the cat jump. Pictures only (a road, the mat and three sprites): 6 draw calls.
 */
export async function createLobbyIsland(ctx: LobbyIslandCtx): Promise<LobbyIslandHandle> {
  const { reduced } = ctx;
  const group = new T.Group();
  const base = import.meta.env.BASE_URL;
  const loader = new T.TextureLoader();
  const [run1, run2, shovi1, shovi2, bunch] = await Promise.all(
    [`squishy/shapes/cat-back-run1.webp`, `squishy/shapes/cat-back-run2.webp`, 'runner/items/run1.webp', 'runner/items/run2.webp', 'runner/items/balloons.webp'].map((u) => loader.loadAsync(`${base}${u}`)),
  );
  for (const t of [run1, run2, shovi1, shovi2, bunch]) t.colorSpace = T.SRGBColorSpace;
  const mat = new T.Mesh(new T.CylinderGeometry(1.35, 1.45, 0.16, 32), new T.MeshLambertMaterial({ color: '#8fd47e' }));
  mat.position.y = 0.08;
  group.add(mat);
  // the road: a long light strip, two darker bands, and two dashed lines
  const road = new T.Mesh(new T.PlaneGeometry(0.95, 2.5), new T.MeshBasicMaterial({ color: '#f4dca6' }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.165, 0);
  group.add(road);
  for (const x of [-0.16, 0.16]) {
    const line = new T.Mesh(new T.PlaneGeometry(0.03, 2.3), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.17, 0);
    group.add(line);
  }
  const sprite = (tex: T.Texture, size: number, x: number, z: number): T.Sprite => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05 }));
    s.scale.set(size, size, 1);
    s.position.set(x, 0.17 + size * 0.46, z);
    group.add(s);
    return s;
  };
  const cat = sprite(run1, 1.25, 0, 0.75);
  const sh = sprite(shovi1, 0.62, 0.08, -0.85);
  const bn = sprite(bunch, 0.5, 0.2, -0.85);
  const catY = cat.position.y;
  const shY = sh.position.y;
  const bnY = bn.position.y;
  let jump = 0;
  let step = 0;
  return {
    object: group,
    update(_dt, time) {
      if (reduced) return;
      // the two steps of the run, and the small hop between them
      const k = Math.floor(time * 5.5) % 2;
      const mat1 = cat.material as T.SpriteMaterial;
      mat1.map = k ? run2 : run1;
      (sh.material as T.SpriteMaterial).map = k ? shovi2 : shovi1;
      const hop = Math.abs(Math.sin(time * 5.5 * Math.PI)) * 0.07;
      const j = jump > 0 ? Math.sin((1 - jump) * Math.PI) * 0.55 : 0;
      if (jump > 0) jump = Math.max(0, jump - _dt * 1.6);
      cat.position.y = catY + hop + j;
      cat.scale.set(1.25 * (1 + hop * 0.2), 1.25 * (1 - hop * 0.2), 1);
      sh.position.y = shY + Math.abs(Math.sin(time * 5.5 * Math.PI + 1)) * 0.05;
      bn.position.y = bnY + Math.sin(time * 2.2) * 0.05 + sh.position.y - shY;
      bn.position.x = 0.2 + Math.sin(time * 1.7) * 0.03;
      step = k;
    },
    tap() {
      if (jump <= 0) jump = 1;
    },
    dispose() {
      void step;
      group.traverse((o) => {
        const m = o as T.Mesh;
        m.geometry?.dispose();
        const mt = m.material as T.Material & { map?: T.Texture };
        mt?.dispose?.();
      });
      for (const t of [run1, run2, shovi1, shovi2, bunch]) t.dispose();
    },
  };
}
