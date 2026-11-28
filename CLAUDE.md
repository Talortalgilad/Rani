# CLAUDE.md

## Skills (`.claude/skills/`): the rules of the project come first

The skills in `.claude/skills/` (see its README for where they come from) are advice. Where a skill says something else, these rules win:

- **No packages, no `npx` / `npm install`** that a skill suggests (Playwright install, `@gltf-transform/cli`, and the like) without my approval. The tools that the project already has are used as they are.
- **No code from a CDN** (no import maps to jsdelivr or the like). Everything is installed through the project's own `package.json` and bundled by Vite.
- **The display quality of the lobby** (pixel ratio, quality tiers) is managed by our code (`src/lobby3d/quality.ts`), not by the numbers that a skill recommends.
- **Examples in Godot or Unity are a principle only.** The code is written in TypeScript, in the structure that exists.
- **The way of work stays:** by the spec, with tests, on a branch, and stop before a merge.
