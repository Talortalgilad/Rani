export type Route =
  | { name: 'home' }
  | { name: 'gate'; gameId: string }
  | { name: 'game'; gameId: string }
  | { name: 'parent' }
  /** the prototype of the squishy workshop (stage 0): entered from the parents area only */
  | { name: 'squishy' }
  /** the chase of the balloons (stage 0): entered from the parents area, or with `?runner` in the address */
  | { name: 'runner' }
  /** "What changed?" (stage 0): entered from the parents area, or with `?diff` in the address */
  | { name: 'diff' };

type Handler = (route: Route) => void;

let handler: Handler | null = null;

function toHash(r: Route): string {
  return r.name === 'home' ? '#/' : r.name === 'parent' ? '#/parent' : r.name === 'squishy' ? '#/squishy' : r.name === 'runner' ? '#/runner' : r.name === 'diff' ? '#/diff' : `#/${r.name}/${encodeURIComponent(r.gameId)}`;
}

function parse(hash: string): Route {
  const [, name, id] = hash.split('/');
  const gameId = id ? decodeURIComponent(id) : '';
  if ((name === 'gate' || name === 'game') && gameId) return { name, gameId };
  if (name === 'parent') return { name: 'parent' };
  if (name === 'squishy') return { name: 'squishy' };
  if (name === 'runner') return { name: 'runner' };
  if (name === 'diff') return { name: 'diff' };
  return { name: 'home' };
}

export function onRoute(h: Handler): void {
  handler = h;
  window.addEventListener('hashchange', () => h(parse(location.hash)));
  h(parse(location.hash));
}

export function go(route: Route, opts: { replace?: boolean } = {}): void {
  const hash = toHash(route);
  if (location.hash === hash || (hash === '#/' && !location.hash)) return handler?.(route);
  if (opts.replace) location.replace(hash);
  else location.hash = hash;
}
