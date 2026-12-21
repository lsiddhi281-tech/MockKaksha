import fs from 'node:fs';
import path from 'node:path';
import { BlueprintSchema, type Blueprint } from './blueprint';

// Server-side only: reads blueprint files from data/blueprints.
export function loadBlueprint(id: string): Blueprint {
  // The id may come from a web address, so only plain names are allowed (no ../ tricks).
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid blueprint id: ${id}`);
  const file = path.join(process.cwd(), 'data', 'blueprints', `${id}.json`);
  if (!fs.existsSync(file)) throw new Error(`Blueprint not found: ${id}`);
  return BlueprintSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
}

export function listBlueprints(): Blueprint[] {
  const dir = path.join(process.cwd(), 'data', 'blueprints');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => loadBlueprint(f.replace(/\.json$/, '')));
}
