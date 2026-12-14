import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { seedSongs } from "./data/seedSongs.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "data", "db.json");

const defaultOfferings = {
  ganesha: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  brahma: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  saraswati: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  lakshmi: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  kali: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  shanidev: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  vishnu: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  shiva: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  radhakrishna: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  hanuman: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  sitaram: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
  durga: { diyas: 0, flowers: 0, bells: 0, shankh: 0 },
};

function buildInitialDb() {
  return {
    songs: seedSongs.map((s) => ({
      ...s,
      favorite: s.id === "chant-radhakrishna" || s.id === "bhajan-achyutam-keshavam",
      plays: 0,
      isCustom: false,
      createdAt: "2026-12-13T00:00:00.000Z",
    })),
    offerings: structuredClone(defaultOfferings),
  };
}

let writeQueue = Promise.resolve();

export async function ensureDb() {
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.songs) || !parsed.offerings) {
      throw new Error("Invalid DB schema");
    }

    let dirty = false;
    // Strip artist metadata from any existing records
    parsed.songs.forEach((s) => {
      if ("artist" in s) {
        delete s.artist;
        dirty = true;
      }
    });

    // Merge any newly added seedSongs into existing db.json without overwriting user state
    const existingIds = new Set(parsed.songs.map((s) => s.id));
    const missingSeeds = seedSongs
      .filter((s) => !existingIds.has(s.id))
      .map((s) => ({
        ...s,
        favorite: false,
        plays: 0,
        isCustom: false,
        createdAt: "2026-12-13T00:00:00.000Z",
      }));

    if (missingSeeds.length > 0) {
      parsed.songs.push(...missingSeeds);
      dirty = true;
    }

    if (dirty) {
      await fs.writeFile(DB_PATH, JSON.stringify(parsed, null, 2), "utf8");
    }

    return parsed;
  } catch {
    const initial = buildInitialDb();
    await fs.writeFile(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
}

export async function readDb() {
  return ensureDb();
}

export async function updateDb(mutator) {
  const run = writeQueue.then(async () => {
    const db = await ensureDb();
    const result = await mutator(db);
    await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf8");
    return result;
  });
  writeQueue = run.catch(() => {});
  return run;
}
