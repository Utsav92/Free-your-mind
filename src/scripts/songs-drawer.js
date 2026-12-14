import { allCollections } from "../data/collections.js";
import { gods } from "../data/gods.js";
import {
  createSong,
  deleteSong,
  fetchOfferings,
  fetchSongs,
  recordOffering,
  recordSongPlay,
  toggleSongFavorite,
} from "./api.js";

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function createSongsDrawerController({
  getCurrentGod,
  getCurrentLanguage,
  onPlaybackChange,
}) {
  const drawerButton = document.getElementById("songsDrawerButton");
  const drawer = document.getElementById("songsDrawer");
  const closeBtn = document.getElementById("songsDrawerClose");
  const addToggleBtn = document.getElementById("songsAddToggle");
  const uploadForm = document.getElementById("songsUploadForm");
  const uploadGodSelect = document.getElementById("uploadGodSelect");
  const uploadStatus = document.getElementById("uploadStatus");

  const nowPlayingBadge = document.getElementById("nowPlayingBadge");
  const nowPlayingTitle = document.getElementById("nowPlayingTitle");
  const nowPlayingArtist = document.getElementById("nowPlayingArtist");
  const prevBtn = document.getElementById("drawerPrevBtn");
  const playBtn = document.getElementById("drawerPlayBtn");
  const nextBtn = document.getElementById("drawerNextBtn");
  const lyricsBtn = document.getElementById("drawerLyricsBtn");
  const seekBar = document.getElementById("drawerSeekBar");
  const timeCurrent = document.getElementById("drawerTimeCurrent");
  const timeDuration = document.getElementById("drawerTimeDuration");

  const lyricsPanel = document.getElementById("songsLyricsPanel");
  const lyricsPanelTitle = document.getElementById("lyricsPanelTitle");
  const lyricsPanelBody = document.getElementById("lyricsPanelBody");
  const lyricsCloseBtn = document.getElementById("lyricsCloseBtn");

  const searchInput = document.getElementById("drawerSearchInput");
  const filterPills = document.getElementById("drawerFilterPills");
  const songsListEl = document.getElementById("drawerSongsList");
  const offeringsStatsEl = document.getElementById("offeringsStats");

  const audio = new Audio();
  audio.preload = "metadata";
  audio.volume = 0.45;

  let allSongs = [];
  let filteredSongs = [];
  let activeSong = null;
  let scopeFilter = "current"; // "current" | "all"
  let categoryFilter = "all"; // "all" | "bhajan" | "chanting" | "narration"
  let favoriteOnly = false;
  let searchQuery = "";
  let isSeeking = false;

  // Populate deity/collection dropdown in upload form
  if (uploadGodSelect) {
    uploadGodSelect.innerHTML = "";
    allCollections.forEach((g) => {
      const opt = document.createElement("option");
      opt.value = g.id;
      opt.textContent = g.name;
      uploadGodSelect.appendChild(opt);
    });
  }

  function updateNowPlayingUI() {
    const lang = getCurrentLanguage();
    const song = activeSong;
    if (!song) {
      const god = getCurrentGod();
      nowPlayingBadge.textContent = lang === "hi" ? god.nameHi : god.name;
      nowPlayingTitle.textContent =
        lang === "hi" ? `${god.nameHi} मंत्र` : `${god.name} Chant`;
      nowPlayingArtist.textContent = lang === "hi" ? "मंत्र" : "chanting";
    } else {
      nowPlayingBadge.textContent = lang === "hi" ? song.godNameHi : song.godName;
      nowPlayingTitle.textContent = lang === "hi" ? song.titleHi : song.title;
      nowPlayingArtist.textContent = song.category || "bhajan";
    }

    const playing = !audio.paused && Boolean(audio.src);
    playBtn.textContent = playing ? "⏸" : "▶";
    onPlaybackChange?.(playing);
  }

  function renderLyrics(song) {
    if (!song) return;
    const lang = getCurrentLanguage();
    const title = lang === "hi" ? song.titleHi : song.title;
    const body =
      lang === "hi"
        ? song.lyricsHi || song.lyricsEn
        : song.lyricsEn || song.lyricsHi;

    lyricsPanelTitle.textContent = title;
    lyricsPanelBody.textContent =
      body ||
      (lang === "hi"
        ? "इस ट्रैक के लिए बोल उपलब्ध नहीं हैं।"
        : "Lyrics are not available for this track.");
  }

  function applyFilters() {
    const currentGodId = getCurrentGod().id;
    const q = searchQuery.trim().toLowerCase();

    filteredSongs = allSongs.filter((s) => {
      if (scopeFilter === "current" && s.godId !== currentGodId) return false;
      if (categoryFilter !== "all" && s.category !== categoryFilter) return false;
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

    renderSongsList();
  }

  function renderSongsList() {
    const lang = getCurrentLanguage();
    songsListEl.innerHTML = "";

    if (!filteredSongs.length) {
      const empty = document.createElement("div");
      empty.className = "song-item-sub";
      empty.style.padding = "18px 8px";
      empty.style.textAlign = "center";
      empty.textContent =
        lang === "hi"
          ? "कोई भजन या गीत नहीं मिला।"
          : "No bhajans or songs match this filter.";
      songsListEl.appendChild(empty);
      return;
    }

    filteredSongs.forEach((song) => {
      const isPlayingThis =
        activeSong?.id === song.id && !audio.paused && Boolean(audio.src);

      const row = document.createElement("div");
      row.className = `song-item${activeSong?.id === song.id ? " playing" : ""}`;
      row.setAttribute("role", "listitem");

      const playIconBtn = document.createElement("button");
      playIconBtn.type = "button";
      playIconBtn.className = "song-item-play";
      playIconBtn.setAttribute(
        "aria-label",
        isPlayingThis ? "Pause song" : `Play ${song.title}`
      );
      playIconBtn.textContent = isPlayingThis ? "⏸" : "▶";
      playIconBtn.addEventListener("click", () => {
        if (activeSong?.id === song.id) {
          togglePlayPause();
        } else {
          playSong(song);
        }
      });

      const info = document.createElement("div");
      info.className = "song-item-info";
      info.addEventListener("click", () => playSong(song));

      const titleEl = document.createElement("div");
      titleEl.className = "song-item-title";
      titleEl.textContent = lang === "hi" ? song.titleHi : song.title;

      const subEl = document.createElement("div");
      subEl.className = "song-item-sub";
      const godLabel = lang === "hi" ? song.godNameHi : song.godName;
      subEl.textContent = `${godLabel} · ${song.category} · ♪ ${song.plays || 0}`;

      info.appendChild(titleEl);
      info.appendChild(subEl);

      const actions = document.createElement("div");
      actions.className = "song-item-actions";

      if (song.hasLyrics || song.lyricsEn || song.lyricsHi) {
        const lyrBtn = document.createElement("button");
        lyrBtn.type = "button";
        lyrBtn.className = "song-action-btn";
        lyrBtn.title = "View Lyrics";
        lyrBtn.textContent = "ॐ";
        lyrBtn.addEventListener("click", () => {
          renderLyrics(song);
          lyricsPanel.hidden = false;
          lyricsBtn.classList.add("active");
        });
        actions.appendChild(lyrBtn);
      }

      const favBtn = document.createElement("button");
      favBtn.type = "button";
      favBtn.className = `song-action-btn${song.favorite ? " fav-active" : ""}`;
      favBtn.title = "Favorite";
      favBtn.textContent = song.favorite ? "♥" : "♡";
      favBtn.addEventListener("click", async () => {
        try {
          const { song: updated } = await toggleSongFavorite(song.id);
          song.favorite = updated.favorite;
          updateFilterCounts();
          applyFilters();
        } catch {
          // Ignore transient error
        }
      });
      actions.appendChild(favBtn);

      if (song.isCustom) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "song-action-btn";
        delBtn.title = "Delete custom song";
        delBtn.textContent = "🗑";
        delBtn.addEventListener("click", async () => {
          try {
            await deleteSong(song.id);
            allSongs = allSongs.filter((item) => item.id !== song.id);
            updateFilterCounts();
            applyFilters();
          } catch {
            // Ignore
          }
        });
        actions.appendChild(delBtn);
      }

      row.appendChild(playIconBtn);
      row.appendChild(info);
      row.appendChild(actions);
      songsListEl.appendChild(row);
    });
  }

  async function playSong(song) {
    if (!song) return;
    activeSong = song;
    if (audio.src !== new URL(song.audioUrl, window.location.origin).href) {
      audio.src = song.audioUrl;
    }

    try {
      await audio.play();
      updateNowPlayingUI();
      renderSongsList();
      if (!lyricsPanel.hidden) {
        renderLyrics(song);
      }
      recordSongPlay(song.id)
        .then(({ song: updated }) => {
          song.plays = updated.plays;
          renderSongsList();
        })
        .catch(() => {});
    } catch {
      updateNowPlayingUI();
    }
  }

  function togglePlayPause() {
    if (!audio.src) {
      const god = getCurrentGod();
      const defaultTrack =
        allSongs.find((s) => s.godId === god.id && s.category === "chanting") ||
        filteredSongs[0] || {
          id: `chant-${god.id}`,
          godId: god.id,
          godName: god.name,
          godNameHi: god.nameHi,
          title: `${god.name} Chant`,
          titleHi: `${god.nameHi} मंत्र`,
          category: "chanting",
          audioUrl: god.music,
        };
      playSong(defaultTrack);
      return;
    }

    if (audio.paused) {
      audio.play().then(() => {
        updateNowPlayingUI();
        renderSongsList();
      }).catch(() => {});
    } else {
      audio.pause();
      updateNowPlayingUI();
      renderSongsList();
    }
  }

  function playStep(delta) {
    const pool = filteredSongs.length ? filteredSongs : allSongs;
    if (!pool.length) return;
    const idx = pool.findIndex((s) => s.id === activeSong?.id);
    const nextIdx =
      idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
    playSong(pool[nextIdx]);
  }

  function toggleDrawer(force) {
    const next =
      typeof force === "boolean"
        ? force
        : !drawer.classList.contains("show");
    drawer.classList.toggle("show", next);
    drawerButton?.classList.toggle("active", next);
    drawerButton?.setAttribute("aria-expanded", String(next));
  }

  function updateFilterCounts() {
    if (!filterPills) return;
    const currentGodId = getCurrentGod().id;
    const currentCount = allSongs.filter((s) => s.godId === currentGodId).length;
    const bhajanCount = allSongs.filter((s) => s.category === "bhajan").length;
    const chantCount = allSongs.filter((s) => s.category === "chanting").length;
    const storyCount = allSongs.filter((s) => s.category === "narration").length;
    const favCount = allSongs.filter((s) => s.favorite).length;

    filterPills.querySelectorAll(".filter-pill").forEach((pill) => {
      if (pill.dataset.scope === "current") pill.textContent = `Current Deity (${currentCount})`;
      else if (pill.dataset.scope === "all") pill.textContent = `All Deities (${allSongs.length})`;
      else if (pill.dataset.category === "bhajan") pill.textContent = `Bhajans (${bhajanCount})`;
      else if (pill.dataset.category === "chanting") pill.textContent = `Chants (${chantCount})`;
      else if (pill.dataset.category === "narration") pill.textContent = `Stories (${storyCount})`;
      else if (pill.dataset.favorite) pill.textContent = `Favorites (${favCount})`;
    });
  }

  async function refreshSongs() {
    try {
      const data = await fetchSongs();
      allSongs = data.songs || [];
      if (!activeSong) {
        const god = getCurrentGod();
        activeSong =
          allSongs.find((s) => s.godId === god.id && s.category === "chanting") ||
          allSongs[0] ||
          null;
      }
      updateFilterCounts();
      applyFilters();
      updateNowPlayingUI();
    } catch {
      // Fallback to local deity chant if backend isn't up
      const god = getCurrentGod();
      allSongs = [
        {
          id: `chant-${god.id}`,
          godId: god.id,
          godName: god.name,
          godNameHi: god.nameHi,
          title: `${god.name} Chant`,
          titleHi: `${god.nameHi} मंत्र`,
          category: "chanting",
          audioUrl: god.music,
          plays: 0,
        },
      ];
      applyFilters();
    }
  }

  async function refreshOfferings(godId) {
    try {
      const { offerings } = await fetchOfferings(godId);
      if (offeringsStatsEl && offerings) {
        offeringsStatsEl.textContent = `🪔 ${offerings.diyas || 0} · 🌸 ${offerings.flowers || 0} · 🔔 ${offerings.bells || 0} · 🐚 ${offerings.shankh || 0}`;
      }
    } catch {
      // Ignore if backend unreachable
    }
  }

  async function logOffering(type) {
    const god = getCurrentGod();
    try {
      const { offerings } = await recordOffering(god.id, type);
      if (offeringsStatsEl && offerings) {
        offeringsStatsEl.textContent = `🪔 ${offerings.diyas || 0} · 🌸 ${offerings.flowers || 0} · 🔔 ${offerings.bells || 0} · 🐚 ${offerings.shankh || 0}`;
      }
    } catch {
      // Ignore
    }
  }

  function onGodChanged(god) {
    if (uploadGodSelect) {
      uploadGodSelect.value = god.id;
    }

    const wasPlaying = !audio.paused && Boolean(audio.src);
    const matchingChant = allSongs.find(
      (s) => s.godId === god.id && s.category === "chanting"
    );
    activeSong = matchingChant || {
      id: `chant-${god.id}`,
      godId: god.id,
      godName: god.name,
      godNameHi: god.nameHi,
      title: `${god.name} Chant`,
      titleHi: `${god.nameHi} मंत्र`,
      category: "chanting",
      audioUrl: god.music,
      plays: 0,
    };

    if (wasPlaying) {
      playSong(activeSong);
    } else {
      audio.src = activeSong.audioUrl;
      updateNowPlayingUI();
    }

    updateFilterCounts();
    applyFilters();
    refreshOfferings(god.id);
  }

  function onLanguageChanged() {
    updateNowPlayingUI();
    renderSongsList();
    if (!lyricsPanel.hidden && activeSong) {
      renderLyrics(activeSong);
    }
  }

  // Audio progress events
  audio.addEventListener("timeupdate", () => {
    if (isSeeking || !audio.duration) return;
    timeCurrent.textContent = formatTime(audio.currentTime);
    timeDuration.textContent = formatTime(audio.duration);
    seekBar.value = String(
      Math.round((audio.currentTime / audio.duration) * 100)
    );
  });

  audio.addEventListener("loadedmetadata", () => {
    timeDuration.textContent = formatTime(audio.duration);
  });

  audio.addEventListener("ended", () => {
    playStep(1);
  });

  seekBar.addEventListener("input", () => {
    isSeeking = true;
    if (audio.duration) {
      timeCurrent.textContent = formatTime(
        (Number(seekBar.value) / 100) * audio.duration
      );
    }
  });

  seekBar.addEventListener("change", () => {
    if (audio.duration) {
      audio.currentTime = (Number(seekBar.value) / 100) * audio.duration;
    }
    isSeeking = false;
  });

  // UI events
  drawerButton?.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleDrawer();
  });
  closeBtn?.addEventListener("click", () => toggleDrawer(false));

  playBtn?.addEventListener("click", togglePlayPause);
  prevBtn?.addEventListener("click", () => playStep(-1));
  nextBtn?.addEventListener("click", () => playStep(1));

  lyricsBtn?.addEventListener("click", () => {
    if (lyricsPanel.hidden) {
      renderLyrics(activeSong);
      lyricsPanel.hidden = false;
      lyricsBtn.classList.add("active");
    } else {
      lyricsPanel.hidden = true;
      lyricsBtn.classList.remove("active");
    }
  });

  lyricsCloseBtn?.addEventListener("click", () => {
    lyricsPanel.hidden = true;
    lyricsBtn.classList.remove("active");
  });

  addToggleBtn?.addEventListener("click", () => {
    const nextHidden = !uploadForm.hidden;
    uploadForm.hidden = nextHidden;
    addToggleBtn.classList.toggle("active", !nextHidden);
  });

  uploadForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    uploadStatus.textContent = "Uploading...";
    try {
      const formData = new FormData(uploadForm);
      const { song } = await createSong(formData);
      allSongs.unshift(song);
      uploadForm.reset();
      if (uploadGodSelect) uploadGodSelect.value = getCurrentGod().id;
      uploadForm.hidden = true;
      addToggleBtn.classList.remove("active");
      uploadStatus.textContent = "";
      updateFilterCounts();
      applyFilters();
      playSong(song);
    } catch (err) {
      uploadStatus.textContent = err.message || "Upload failed";
    }
  });

  searchInput?.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    applyFilters();
  });

  filterPills?.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-pill");
    if (!btn) return;

    if (btn.dataset.scope) {
      scopeFilter = btn.dataset.scope;
    }
    if (btn.dataset.category) {
      categoryFilter =
        categoryFilter === btn.dataset.category ? "all" : btn.dataset.category;
    } else if (btn.dataset.scope === "all") {
      categoryFilter = "all";
      favoriteOnly = false;
    }
    if (btn.dataset.favorite) {
      favoriteOnly = !favoriteOnly;
    }

    filterPills.querySelectorAll(".filter-pill").forEach((pill) => {
      const isScope = pill.dataset.scope === scopeFilter;
      const isCat =
        pill.dataset.category && pill.dataset.category === categoryFilter;
      const isFav = pill.dataset.favorite && favoriteOnly;
      pill.classList.toggle("active", Boolean(isScope || isCat || isFav));
    });

    applyFilters();
  });

  // Initial load
  refreshSongs();
  refreshOfferings(getCurrentGod().id);

  return {
    togglePlayPause,
    toggleDrawer,
    onGodChanged,
    onLanguageChanged,
    logOffering,
  };
}
