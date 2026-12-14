import { allCollections } from "../data/collections.js";
import { gods } from "../data/gods.js";
import {
  createSong,
  deleteSong,
  fetchSongs,
  recordSongPlay,
  toggleSongFavorite,
} from "./api.js";

const catalogGrid = document.getElementById("catalogGrid");
const searchInput = document.getElementById("songsSearch");
const deitySelect = document.getElementById("deitySelect");
const categoryTabs = document.getElementById("categoryTabs");
const langBtn = document.getElementById("songsLangBtn");
const openUploadBtn = document.getElementById("openUploadBtn");
const closeUploadBtn = document.getElementById("closeUploadBtn");
const uploadCard = document.getElementById("uploadCard");
const pageUploadForm = document.getElementById("pageUploadForm");
const pageUploadGod = document.getElementById("pageUploadGod");
const pageUploadStatus = document.getElementById("pageUploadStatus");

const readerTitle = document.getElementById("readerTitle");
const readerMeta = document.getElementById("readerMeta");
const readerActions = document.getElementById("readerActions");
const readerLyrics = document.getElementById("readerLyrics");

const playerThumb = document.getElementById("playerThumb");
const playerTitle = document.getElementById("playerTitle");
const playerSub = document.getElementById("playerSub");
const playerPrev = document.getElementById("playerPrev");
const playerToggle = document.getElementById("playerToggle");
const playerNext = document.getElementById("playerNext");
const playerSeek = document.getElementById("playerSeek");
const playerCurrent = document.getElementById("playerCurrent");
const playerDuration = document.getElementById("playerDuration");
const openIn3DBtn = document.getElementById("openIn3DBtn");

const audio = new Audio();
audio.preload = "metadata";
audio.volume = 0.55;

let lang = "en";
let allSongs = [];
let filteredSongs = [];
let activeSong = null;
let selectedGod = "all";
let selectedCategory = "all";
let favoriteOnly = false;
let searchQuery = "";
let isSeeking = false;

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function getGodImage(godId) {
  return (
    allCollections.find((g) => g.id === godId)?.image ||
    "/assets/images/radhakrishna-cover.jpg"
  );
}

function getDarshanGodId(godId) {
  if (gods.some((g) => g.id === godId)) return godId;
  const map = {
    dhandhanwalidadi: "durga",
    shyambaba: "radhakrishna",
    ranisatidadi: "lakshmi",
    salasarbalaji: "hanuman",
  };
  return map[godId] || "radhakrishna";
}

function populateSelects() {
  allCollections.forEach((g) => {
    const opt1 = document.createElement("option");
    opt1.value = g.id;
    opt1.textContent = g.name;
    deitySelect.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = g.id;
    opt2.textContent = g.name;
    pageUploadGod.appendChild(opt2);
  });
}

function renderReader(song) {
  if (!song) return;
  readerTitle.textContent = lang === "hi" ? song.titleHi : song.title;
  const godLabel = lang === "hi" ? song.godNameHi : song.godName;
  readerMeta.textContent = `${godLabel} · ${song.category}`;

  readerActions.innerHTML = "";
  const darshanA = document.createElement("a");
  darshanA.href = `./darshan.html?god=${encodeURIComponent(getDarshanGodId(song.godId))}`;
  darshanA.className = "nav-pill primary";
  darshanA.textContent = lang === "hi" ? "3D दर्शन खोलें ↗" : "View in 3D Darshan ↗";
  readerActions.appendChild(darshanA);

  const text =
    lang === "hi"
      ? song.lyricsHi || song.lyricsEn
      : song.lyricsEn || song.lyricsHi;
  readerLyrics.textContent =
    text ||
    (lang === "hi"
      ? "इस ऑडियो के लिए बोल उपलब्ध नहीं हैं।"
      : "No written lyrics for this narration/audio track.");
}

function updatePlayerUI() {
  if (!activeSong) return;
  playerThumb.src = getGodImage(activeSong.godId);
  playerTitle.textContent = lang === "hi" ? activeSong.titleHi : activeSong.title;
  const godLabel = lang === "hi" ? activeSong.godNameHi : activeSong.godName;
  playerSub.textContent = `${godLabel} · ${activeSong.category}`;
  playerToggle.textContent = !audio.paused && audio.src ? "⏸" : "▶";
  openIn3DBtn.href = `./darshan.html?god=${encodeURIComponent(getDarshanGodId(activeSong.godId))}`;
}

function applyFilters() {
  const q = searchQuery.trim().toLowerCase();
  filteredSongs = allSongs.filter((s) => {
    if (selectedGod !== "all" && s.godId !== selectedGod) return false;
    if (selectedCategory !== "all" && s.category !== selectedCategory) return false;
    if (favoriteOnly && !s.favorite) return false;
    if (q) {
      const hay = [
        s.title,
        s.titleHi,
        s.godName,
        s.godNameHi,
        s.lyricsEn,
        s.lyricsHi,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  renderCatalog();
}

function renderCatalog() {
  catalogGrid.innerHTML = "";
  if (!filteredSongs.length) {
    const empty = document.createElement("p");
    empty.textContent = "No tracks match your current filter.";
    catalogGrid.appendChild(empty);
    return;
  }

  filteredSongs.forEach((song) => {
    const isPlaying =
      activeSong?.id === song.id && !audio.paused && Boolean(audio.src);

    const card = document.createElement("div");
    card.className = `track-card${activeSong?.id === song.id ? " playing" : ""}`;

    const thumb = document.createElement("img");
    thumb.className = "track-thumb";
    thumb.src = getGodImage(song.godId);
    thumb.alt = song.godName;
    thumb.loading = "lazy";

    const meta = document.createElement("div");
    meta.className = "track-meta";
    meta.addEventListener("click", () => playSong(song));

    const title = document.createElement("div");
    title.className = "track-title";
    title.textContent = lang === "hi" ? song.titleHi : song.title;

    const sub = document.createElement("div");
    sub.className = "track-sub";
    const godLabel = lang === "hi" ? song.godNameHi : song.godName;
    sub.textContent = `${godLabel} · ${song.category} · ♪ ${song.plays || 0}`;

    meta.appendChild(title);
    meta.appendChild(sub);

    const actions = document.createElement("div");
    actions.className = "track-actions";

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "icon-btn play-btn";
    playBtn.textContent = isPlaying ? "⏸" : "▶";
    playBtn.setAttribute("aria-label", isPlaying ? "Pause" : `Play ${song.title}`);
    playBtn.addEventListener("click", () => {
      if (activeSong?.id === song.id) {
        togglePlay();
      } else {
        playSong(song);
      }
    });

    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = `icon-btn${song.favorite ? " fav-active" : ""}`;
    favBtn.textContent = song.favorite ? "♥" : "♡";
    favBtn.setAttribute("aria-label", "Favorite");
    favBtn.addEventListener("click", async () => {
      const { song: updated } = await toggleSongFavorite(song.id);
      song.favorite = updated.favorite;
      updateCountsUI();
      applyFilters();
    });

    actions.appendChild(playBtn);
    actions.appendChild(favBtn);

    if (song.isCustom) {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-btn";
      delBtn.textContent = "🗑";
      delBtn.setAttribute("aria-label", "Delete");
      delBtn.addEventListener("click", async () => {
        await deleteSong(song.id);
        allSongs = allSongs.filter((item) => item.id !== song.id);
        updateCountsUI();
        applyFilters();
      });
      actions.appendChild(delBtn);
    }

    card.appendChild(thumb);
    card.appendChild(meta);
    card.appendChild(actions);
    catalogGrid.appendChild(card);
  });
}

async function playSong(song) {
  activeSong = song;
  renderReader(song);
  if (audio.src !== new URL(song.audioUrl, window.location.origin).href) {
    audio.src = song.audioUrl;
  }
  try {
    await audio.play();
    recordSongPlay(song.id)
      .then(({ song: updated }) => {
        song.plays = updated.plays;
        renderCatalog();
      })
      .catch(() => {});
  } catch {
    // Ignore autoplay restrictions
  }
  updatePlayerUI();
  renderCatalog();
}

function togglePlay() {
  if (!activeSong) {
    if (filteredSongs[0]) playSong(filteredSongs[0]);
    return;
  }
  if (!audio.src) {
    audio.src = activeSong.audioUrl;
  }
  if (audio.paused) {
    audio.play().then(() => {
      updatePlayerUI();
      renderCatalog();
    }).catch(() => {});
  } else {
    audio.pause();
    updatePlayerUI();
    renderCatalog();
  }
}

function stepTrack(delta) {
  const pool = filteredSongs.length ? filteredSongs : allSongs;
  if (!pool.length) return;
  const idx = pool.findIndex((s) => s.id === activeSong?.id);
  const next = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
  playSong(pool[next]);
}

function updateCountsUI() {
  const bhajansCount = allSongs.filter((s) => s.category === "bhajan").length;
  const chantsCount = allSongs.filter((s) => s.category === "chanting").length;
  const storiesCount = allSongs.filter((s) => s.category === "narration").length;
  const favCount = allSongs.filter((s) => s.favorite).length;

  const subEl = document.getElementById("songsSubtitle");
  if (subEl) {
    subEl.textContent =
      lang === "hi"
        ? `सभी ${allSongs.length} भजन, आरती, चालीसा, मंत्र और कथाएं सुनें एवं पढ़ें — या अपने MP3 भजन अपलोड करें।`
        : `Browse all ${allSongs.length} tracks (${bhajansCount} bhajans & aartis, ${chantsCount} chants, ${storiesCount} stories) with English & Hindi lyrics — or upload your own MP3 bhajans.`;
  }

  categoryTabs.querySelectorAll(".cat-tab").forEach((tab) => {
    const cat = tab.dataset.category;
    if (cat === "all") tab.textContent = `All Tracks (${allSongs.length})`;
    else if (cat === "bhajan") tab.textContent = `Bhajans & Aartis (${bhajansCount})`;
    else if (cat === "chanting") tab.textContent = `Sacred Chants (${chantsCount})`;
    else if (cat === "narration") tab.textContent = `Stories (${storiesCount})`;
    else if (tab.dataset.favorite) tab.textContent = `Favorites (${favCount})`;
  });
}

async function loadInitialSongs() {
  const data = await fetchSongs();
  allSongs = data.songs || [];
  activeSong = allSongs[0] || null;
  updateCountsUI();
  if (activeSong) {
    renderReader(activeSong);
    updatePlayerUI();
  }
  applyFilters();
}

// Events
searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  applyFilters();
});

deitySelect.addEventListener("change", (e) => {
  selectedGod = e.target.value;
  applyFilters();
});

categoryTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".cat-tab");
  if (!btn) return;
  if (btn.dataset.category) {
    selectedCategory = btn.dataset.category;
    favoriteOnly = false;
  } else if (btn.dataset.favorite) {
    favoriteOnly = !favoriteOnly;
  }
  categoryTabs.querySelectorAll(".cat-tab").forEach((t) => {
    const active =
      (t.dataset.category && t.dataset.category === selectedCategory && !favoriteOnly) ||
      (t.dataset.favorite && favoriteOnly);
    t.classList.toggle("active", Boolean(active));
  });
  applyFilters();
});

langBtn.addEventListener("click", () => {
  lang = lang === "en" ? "hi" : "en";
  updateCountsUI();
  renderCatalog();
  if (activeSong) {
    renderReader(activeSong);
    updatePlayerUI();
  }
});

openUploadBtn.addEventListener("click", () => {
  uploadCard.hidden = !uploadCard.hidden;
});
closeUploadBtn.addEventListener("click", () => {
  uploadCard.hidden = true;
});

pageUploadForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  pageUploadStatus.textContent = "Uploading...";
  try {
    const { song } = await createSong(new FormData(pageUploadForm));
    allSongs.unshift(song);
    pageUploadForm.reset();
    uploadCard.hidden = true;
    pageUploadStatus.textContent = "";
    updateCountsUI();
    applyFilters();
    playSong(song);
  } catch (err) {
    pageUploadStatus.textContent = err.message || "Upload failed";
  }
});

playerToggle.addEventListener("click", togglePlay);
playerPrev.addEventListener("click", () => stepTrack(-1));
playerNext.addEventListener("click", () => stepTrack(1));

audio.addEventListener("timeupdate", () => {
  if (isSeeking || !audio.duration) return;
  playerCurrent.textContent = formatTime(audio.currentTime);
  playerDuration.textContent = formatTime(audio.duration);
  playerSeek.value = String(Math.round((audio.currentTime / audio.duration) * 100));
});

audio.addEventListener("ended", () => stepTrack(1));

playerSeek.addEventListener("input", () => {
  isSeeking = true;
  if (audio.duration) {
    playerCurrent.textContent = formatTime((Number(playerSeek.value) / 100) * audio.duration);
  }
});
playerSeek.addEventListener("change", () => {
  if (audio.duration) {
    audio.currentTime = (Number(playerSeek.value) / 100) * audio.duration;
  }
  isSeeking = false;
});

populateSelects();
loadInitialSongs();
