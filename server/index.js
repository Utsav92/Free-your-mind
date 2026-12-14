import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import multer from "multer";
import { gods } from "../src/data/gods.js";
import { allCollections } from "../src/data/collections.js";
import { ensureDb, readDb, updateDb } from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, "uploads");
const DIST_DIR = path.resolve(__dirname, "..", "dist");
const PORT = Number(process.env.PORT || 3001);

await fs.mkdir(UPLOADS_DIR, { recursive: true });
await ensureDb();

const ALLOWED_AUDIO_EXTS = new Set([".mp3", ".wav", ".ogg", ".m4a", ".aac", ".webm"]);
const VALID_OFFERING_TYPES = new Set(["diyas", "flowers", "bells", "shankh"]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = ALLOWED_AUDIO_EXTS.has(ext) ? ext : ".mp3";
    const slug = path
      .basename(file.originalname || "track", ext)
      .replace(/[^a-z0-9_-]/gi, "-")
      .slice(0, 40);
    cb(null, `${Date.now()}-${slug || "track"}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const isAudioMime = (file.mimetype || "").startsWith("audio/");
    if (isAudioMime || ALLOWED_AUDIO_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Only audio files (.mp3, .wav, .ogg, .m4a) are supported."));
    }
  },
});

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(UPLOADS_DIR));

app.get("/api/health", async (_req, res) => {
  const db = await readDb();
  const totalPlays = db.songs.reduce((acc, s) => acc + (s.plays || 0), 0);
  res.json({
    ok: true,
    songsCount: db.songs.length,
    deitiesCount: gods.length,
    totalPlays,
  });
});

app.get("/api/deities", (_req, res) => {
  res.json({ deities: gods });
});

app.get("/api/songs", async (req, res) => {
  const db = await readDb();
  const { god, category, favorite, q } = req.query;

  let list = db.songs;

  if (god && god !== "all") {
    const godTarget = String(god).toLowerCase();
    list = list.filter((s) => s.godId.toLowerCase() === godTarget);
  }

  if (category && category !== "all") {
    const catTarget = String(category).toLowerCase();
    list = list.filter((s) => s.category.toLowerCase() === catTarget);
  }

  if (favorite === "true") {
    list = list.filter((s) => Boolean(s.favorite));
  }

  if (q && String(q).trim()) {
    const term = String(q).trim().toLowerCase();
    list = list.filter((s) =>
      [s.title, s.titleHi, s.godName, s.godNameHi, s.lyricsEn, s.lyricsHi]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(term))
    );
  }

  res.json({ songs: list, total: list.length });
});

app.get("/api/songs/:id", async (req, res) => {
  const db = await readDb();
  const song = db.songs.find((s) => s.id === req.params.id);
  if (!song) {
    return res.status(404).json({ error: "Song not found" });
  }
  return res.json({ song });
});

app.post("/api/songs", (req, res) => {
  upload.single("audio")(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || "Upload failed" });
    }

    const body = req.body || {};
    const title = String(body.title || "").trim();
    const titleHi = String(body.titleHi || title).trim();
    const godId = String(body.godId || "radhakrishna").trim().toLowerCase();
    const category = String(body.category || "bhajan").trim().toLowerCase();
    const lyricsEn = String(body.lyricsEn || "").trim();
    const lyricsHi = String(body.lyricsHi || "").trim();
    const externalUrl = String(body.audioUrl || "").trim();

    const deity =
      allCollections.find((g) => g.id === godId) || gods[8];
    const audioUrl = req.file
      ? `/uploads/${req.file.filename}`
      : externalUrl || deity.music;

    if (!title) {
      return res.status(400).json({ error: "Song title is required." });
    }

    if (externalUrl && !/^(\/|https?:\/\/)/i.test(externalUrl)) {
      return res.status(400).json({ error: "Audio URL must start with / or http(s)://" });
    }

    const newSong = {
      id: `custom-${crypto.randomUUID().slice(0, 8)}`,
      godId: deity.id,
      godName: deity.name,
      godNameHi: deity.nameHi,
      title,
      titleHi,
      category: ["chanting", "bhajan", "narration", "uploaded"].includes(category)
        ? category
        : "bhajan",
      audioUrl,
      hasLyrics: Boolean(lyricsEn || lyricsHi),
      lyricsEn,
      lyricsHi,
      favorite: false,
      plays: 0,
      isCustom: true,
      createdAt: new Date().toISOString(),
    };

    await updateDb((db) => {
      db.songs.unshift(newSong);
    });

    return res.status(201).json({ song: newSong });
  });
});

app.patch("/api/songs/:id/favorite", async (req, res) => {
  const updated = await updateDb((db) => {
    const song = db.songs.find((s) => s.id === req.params.id);
    if (!song) return null;
    song.favorite =
      typeof req.body?.favorite === "boolean" ? req.body.favorite : !song.favorite;
    return song;
  });

  if (!updated) {
    return res.status(404).json({ error: "Song not found" });
  }
  return res.json({ song: updated });
});

app.post("/api/songs/:id/play", async (req, res) => {
  const updated = await updateDb((db) => {
    const song = db.songs.find((s) => s.id === req.params.id);
    if (!song) return null;
    song.plays = (song.plays || 0) + 1;
    song.lastPlayedAt = new Date().toISOString();
    return song;
  });

  if (!updated) {
    return res.status(404).json({ error: "Song not found" });
  }
  return res.json({ song: updated });
});

app.delete("/api/songs/:id", async (req, res) => {
  const removed = await updateDb((db) => {
    const idx = db.songs.findIndex((s) => s.id === req.params.id);
    if (idx === -1) return { status: 404 };
    if (!db.songs[idx].isCustom) return { status: 403 };
    const [song] = db.songs.splice(idx, 1);
    return { status: 200, song };
  });

  if (removed.status === 404) {
    return res.status(404).json({ error: "Song not found" });
  }
  if (removed.status === 403) {
    return res.status(403).json({ error: "Built-in songs cannot be deleted." });
  }

  if (removed.song?.audioUrl?.startsWith("/uploads/")) {
    const filePath = path.join(UPLOADS_DIR, path.basename(removed.song.audioUrl));
    await fs.unlink(filePath).catch(() => {});
  }

  return res.json({ deleted: removed.song.id });
});

app.get("/api/offerings", async (_req, res) => {
  const db = await readDb();
  res.json({ offerings: db.offerings });
});

app.get("/api/offerings/:godId", async (req, res) => {
  const db = await readDb();
  const godId = String(req.params.godId || "").toLowerCase();
  const counts = db.offerings[godId];
  if (!counts) {
    return res.status(404).json({ error: "Deity not found" });
  }
  return res.json({ godId, offerings: counts });
});

app.post("/api/offerings/:godId", async (req, res) => {
  const godId = String(req.params.godId || "").toLowerCase();
  const type = String(req.body?.type || "").toLowerCase();
  if (!VALID_OFFERING_TYPES.has(type)) {
    return res.status(400).json({ error: "Invalid offering type" });
  }

  const updated = await updateDb((db) => {
    if (!db.offerings[godId]) {
      db.offerings[godId] = { diyas: 0, flowers: 0, bells: 0, shankh: 0 };
    }
    db.offerings[godId][type] = (db.offerings[godId][type] || 0) + 1;
    return db.offerings[godId];
  });

  return res.json({ godId, offerings: updated });
});

// Serve static production build when available
try {
  await fs.access(DIST_DIR);
  app.use(express.static(DIST_DIR));
} catch {
  // Dev mode uses Vite dev server with proxy
}

app.listen(PORT, () => {
  console.log(`Free Your Mind backend API listening on http://localhost:${PORT}`);
});
