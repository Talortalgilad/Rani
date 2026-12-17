import * as T from '../../lobby3d/lib';
import type { LobbyIslandCtx, LobbyIslandHandle } from '../types';

/**
 * The café miniature for the 3D lobby: a little café house with a striped
 * awning, a round table with an umbrella, and a steaming cup on it. The
 * steam puffs rise and fade, the umbrella sways gently, and a tap makes the
 * whole café hop with a burst of steam. Plain meshes, no textures.
 */
export function createLobbyIsland(ctx: LobbyIslandCtx): LobbyIslandHandle {
  const { shadows, reduced } = ctx;
  const group = new T.Group();
  const mat = (color: string) => new T.MeshLambertMaterial({ color });
  const add = (mesh: T.Mesh, x: number, y: number, z: number): T.Mesh => {
    mesh.position.set(x, y, z);
    mesh.castShadow = shadows;
    group.add(mesh);
    return mesh;
  };

  // the café house: cream walls, terracotta roof, a window and a door
  add(new T.Mesh(new T.BoxGeometry(1.15, 0.95, 0.9), mat('#fdf0d8')), -0.42, 0.48, -0.18);
  const roof = add(new T.Mesh(new T.ConeGeometry(0.92, 0.52, 4), mat('#e07a4e')), -0.42, 1.21, -0.18);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1, 1, 0.82);
  add(new T.Mesh(new T.BoxGeometry(0.34, 0.34, 0.04), mat('#a8dcf7')), -0.66, 0.62, 0.29);
  add(new T.Mesh(new T.BoxGeometry(0.3, 0.58, 0.04), mat('#b07a45')), -0.18, 0.3, 0.29);
  // striped awning over the front
  const awning = new T.Group();
  for (let i = 0; i < 5; i++) {
    const stripe = new T.Mesh(
      new T.BoxGeometry(0.24, 0.04, 0.42),
      mat(i % 2 ? '#ffffff' : '#f28ba8'),
    );
    stripe.position.set(-0.48 + i * 0.24, 0, 0);
    stripe.castShadow = shadows;
    awning.add(stripe);
  }
  awning.position.set(-0.42, 0.92, 0.42);
  awning.rotation.x = 0.5;
  group.add(awning);

  // the table with its umbrella and a steaming cup
  const table = new T.Group();
  table.position.set(0.62, 0, 0.34);
  const top = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.07, 24), mat('#ffffff'));
  top.position.y = 0.46;
  top.castShadow = shadows;
  const cloth = new T.Mesh(new T.CylinderGeometry(0.44, 0.38, 0.16, 24), mat('#ffd9e8'));
  cloth.position.y = 0.4;
  const leg = new T.Mesh(new T.CylinderGeometry(0.05, 0.07, 0.42, 10), mat('#8a5a33'));
  leg.position.y = 0.21;
  const pole = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.05, 8), mat('#8a5a33'));
  pole.position.y = 0.95;
  const umbrella = new T.Group();
  umbrella.position.y = 1.42;
  for (let i = 0; i < 6; i++) {
    const slice = new T.Mesh(
      new T.ConeGeometry(0.62, 0.3, 6, 1, false, (i * Math.PI) / 3, Math.PI / 3),
      mat(i % 2 ? '#ffffff' : '#e2543e'),
    );
    slice.castShadow = shadows;
    umbrella.add(slice);
  }
  const cup = new T.Mesh(new T.CylinderGeometry(0.11, 0.085, 0.14, 16), mat('#f28ba8'));
  cup.position.set(0.14, 0.57, 0.1);
  cup.castShadow = shadows;
  const coffee = new T.Mesh(new T.CircleGeometry(0.095, 16), mat('#7a4a2b'));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(0.14, 0.645, 0.1);
  table.add(cloth, top, leg, pole, umbrella, cup, coffee);
  group.add(table);

  // steam puffs above the cup, rising and fading in a loop
  const steamMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 });
  const puffs = [0, 1, 2].map((i) => {
    const puff = new T.Mesh(new T.SphereGeometry(0.055, 10, 8), steamMat.clone());
    puff.position.set(0.76, 0.72 + i * 0.16, 0.44);
    group.add(puff);
    return puff;
  });

  let hop = 0;
  let hopV = 0;
  let steamBoost = 0;
  return {
    object: group,
    update(dt, time) {
      if (reduced) return;
      umbrella.rotation.z = Math.sin(time * 1.3) * 0.045;
      umbrella.rotation.x = Math.cos(time * 1.1) * 0.03;
      awning.rotation.x = 0.5 + Math.sin(time * 1.7) * 0.02;
      puffs.forEach((puff, i) => {
        const phase = (time * 0.55 + i / 3) % 1;
        puff.position.y = 0.7 + phase * 0.5;
        puff.position.x = 0.76 + Math.sin((phase + i) * 6) * 0.03;
        const s = (0.7 + phase * 0.9) * (1 + steamBoost * 0.8);
        puff.scale.set(s, s, s);
        (puff.material as T.MeshBasicMaterial).opacity = 0.75 * (1 - phase);
      });
      steamBoost = Math.max(0, steamBoost - dt * 1.6);
      // a springy hop after a tap
      hopV += (-hop * 90 - hopV * 9) * dt;
      hop += hopV * dt;
      group.position.y = Math.max(0, hop);
    },
    tap() {
      hopV = 2.6;
      steamBoost = 1;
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
