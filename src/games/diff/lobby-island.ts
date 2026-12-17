import * as T from '../../lobby3d/lib';
import type { LobbyIslandCtx, LobbyIslandHandle } from '../types';

/**
 * The "What changed?" miniature for the 3D lobby: two little picture boards
 * side by side (almost the same picnic: a tree, a sun, a blanket) with one
 * difference between them, and a magnifying glass leaning in front. The
 * glass sways gently; a tap makes it hop and the differing sun pop.
 * Plain meshes, no textures.
 */
export function createLobbyIsland(ctx: LobbyIslandCtx): LobbyIslandHandle {
  const { shadows, reduced } = ctx;
  const group = new T.Group();
  const mat = (color: string) => new T.MeshLambertMaterial({ color });
  const add = (parent: T.Group, mesh: T.Mesh, x: number, y: number, z: number): T.Mesh => {
    mesh.position.set(x, y, z);
    mesh.castShadow = shadows;
    parent.add(mesh);
    return mesh;
  };

  const board = (x: number, sunColor: string, withBalloon: boolean): T.Group => {
    const b = new T.Group();
    b.position.set(x, 0, -0.1);
    b.rotation.y = x < 0 ? 0.18 : -0.18;
    add(b, new T.Mesh(new T.BoxGeometry(0.78, 0.62, 0.06), mat('#ffffff')), 0, 0.55, 0);
    add(b, new T.Mesh(new T.BoxGeometry(0.68, 0.52, 0.02), mat('#bfe8ff')), 0, 0.55, 0.035);
    // grass, blanket, tree, sun
    add(b, new T.Mesh(new T.BoxGeometry(0.68, 0.16, 0.02), mat('#7ed491')), 0, 0.37, 0.045);
    add(b, new T.Mesh(new T.BoxGeometry(0.34, 0.05, 0.02), mat('#ff7a8a')), 0.02, 0.36, 0.055);
    add(b, new T.Mesh(new T.CylinderGeometry(0.025, 0.035, 0.2, 8), mat('#8a5a33')), -0.2, 0.48, 0.055);
    add(b, new T.Mesh(new T.SphereGeometry(0.11, 14, 10), mat('#3fae5a')), -0.2, 0.64, 0.055);
    const sun = add(b, new T.Mesh(new T.SphereGeometry(0.07, 14, 10), mat(sunColor)), 0.22, 0.72, 0.055);
    sun.scale.z = 0.4;
    if (withBalloon) {
      add(b, new T.Mesh(new T.SphereGeometry(0.055, 12, 10), mat('#ff6fb5')), -0.02, 0.7, 0.055);
    }
    // legs
    add(b, new T.Mesh(new T.BoxGeometry(0.05, 0.28, 0.05), mat('#8a5a33')), -0.28, 0.14, 0);
    add(b, new T.Mesh(new T.BoxGeometry(0.05, 0.28, 0.05), mat('#8a5a33')), 0.28, 0.14, 0);
    group.add(b);
    return b;
  };
  board(-0.46, '#ffd23f', false);
  const right = board(0.46, '#ff9a2e', true);

  // the magnifying glass in front
  const glass = new T.Group();
  glass.position.set(0.05, 0.42, 0.42);
  const rim = new T.Mesh(new T.TorusGeometry(0.21, 0.035, 12, 32), mat('#2bb3a3'));
  rim.castShadow = shadows;
  const lens = new T.Mesh(
    new T.CircleGeometry(0.2, 32),
    new T.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.45 }),
  );
  const handle = new T.Mesh(new T.CylinderGeometry(0.04, 0.05, 0.34, 10), mat('#7a5ab8'));
  handle.position.set(0.17, -0.27, 0);
  handle.rotation.z = 0.7;
  handle.castShadow = shadows;
  glass.add(rim, lens, handle);
  group.add(glass);

  let hop = 0;
  let hopV = 0;
  let pop = 0;
  return {
    object: group,
    update(dt, time) {
      if (reduced) return;
      glass.rotation.z = Math.sin(time * 1.4) * 0.07;
      glass.position.y = 0.42 + Math.sin(time * 1.1) * 0.02;
      pop = Math.max(0, pop - dt * 2.2);
      const s = 1 + Math.sin(pop * Math.PI) * 0.06;
      right.scale.set(s, s, s);
      hopV += (-hop * 90 - hopV * 9) * dt;
      hop += hopV * dt;
      glass.position.y += Math.max(0, hop);
    },
    tap() {
      hopV = 2.4;
      pop = 1;
    },
    dispose() {
      group.traverse((o) => {
        const mesh = o as T.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as T.Material | undefined;
        material?.dispose?.();
      });
    },
  };
}
