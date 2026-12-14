export async function fetchSongs({ god, category, favorite, q } = {}) {
  const params = new URLSearchParams();
  if (god && god !== "all") params.set("god", god);
  if (category && category !== "all") params.set("category", category);
  if (favorite) params.set("favorite", "true");
  if (q && q.trim()) params.set("q", q.trim());

  const query = params.toString();
  const res = await fetch(`/api/songs${query ? `?${query}` : ""}`);
  if (!res.ok) throw new Error(`Failed to fetch songs (${res.status})`);
  return res.json();
}

export async function toggleSongFavorite(songId) {
  const res = await fetch(`/api/songs/${encodeURIComponent(songId)}/favorite`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`Failed to toggle favorite (${res.status})`);
  return res.json();
}

export async function recordSongPlay(songId) {
  const res = await fetch(`/api/songs/${encodeURIComponent(songId)}/play`, {
    method: "POST",
  });
  if (!res.ok) throw new Error(`Failed to record play (${res.status})`);
  return res.json();
}

export async function createSong(formData) {
  const res = await fetch("/api/songs", {
    method: "POST",
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Failed to upload song (${res.status})`);
  }
  return data;
}

export async function deleteSong(songId) {
  const res = await fetch(`/api/songs/${encodeURIComponent(songId)}`, {
    method: "DELETE",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Failed to delete song (${res.status})`);
  }
  return data;
}

export async function fetchOfferings(godId) {
  const res = await fetch(`/api/offerings/${encodeURIComponent(godId)}`);
  if (!res.ok) throw new Error(`Failed to fetch offerings (${res.status})`);
  return res.json();
}

export async function recordOffering(godId, type) {
  const res = await fetch(`/api/offerings/${encodeURIComponent(godId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type }),
  });
  if (!res.ok) throw new Error(`Failed to record offering (${res.status})`);
  return res.json();
}
