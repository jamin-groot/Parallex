import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { aircraft as fixtureFleet } from "@parallax/fixtures";
import { seed } from "./seed";
import type { Db } from "./types";

/**
 * Development tenant store: one JSON document written atomically under `.data/`.
 * Stands in for PostgreSQL until increment 1's database lands (see docs/decisions/0002).
 * Every accessor takes a tenantId; nothing returns rows across tenants.
 */
const dir = join(process.cwd(), ".data");
const file = join(dir, "db.json");
let cache: Db | null = null;
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<Db> {
  if (cache) return cache;
  try {
    cache = JSON.parse(await readFile(file, "utf8")) as Db;
    // Stores written before the registry existed (ADR 0007) start from the fixture fleet.
    cache.aircraft ??= structuredClone(fixtureFleet);
    cache.comparisons ??= [];
  } catch {
    cache = seeded();
    await persist(cache);
  }
  return cache;
}

async function persist(db: Db) {
  await mkdir(dir, { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(db, null, 1));
  await rename(tmp, file);
}

export async function read(): Promise<Db> {
  return structuredClone(await load());
}

/** Serialized read-modify-write. The mutator throws to abort without writing. */
export function mutate<T>(fn: (db: Db) => T): Promise<T> {
  const run = queue.then(async () => {
    const db = structuredClone(await load());
    const out = fn(db);
    await persist(db);
    cache = db;
    return out;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Seed plus the fixture fleet as the starting registry (ADR 0007). */
const seeded = (): Db => ({ ...seed(), aircraft: structuredClone(fixtureFleet) });

export async function resetStore() {
  cache = seeded();
  await persist(cache);
}

export const uid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
