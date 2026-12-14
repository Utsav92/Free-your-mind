const registry = {
  bell: new Audio("/assets/audio/bell.mp3"),
  fastBell: new Audio("/assets/audio/ganti.mp3"),
  shankh: new Audio("/assets/audio/shankh.mp3"),
};

Object.values(registry).forEach((audio) => {
  audio.preload = "auto";
  audio.volume = 0.7;
});

export function playPrayerSound(soundName, button) {
  const audio = registry[soundName];
  if (!audio) return;

  try {
    audio.currentTime = 0;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
  } catch {
    // Ignore autoplay errors if blocked
  }

  if (!button) return;
  button.classList.remove("ringing");
  // Force reflow so rapid clicks re-trigger the CSS keyframe
  void button.offsetWidth;
  button.classList.add("ringing");

  const handleEnd = () => {
    button.classList.remove("ringing");
    button.removeEventListener("animationend", handleEnd);
  };
  button.addEventListener("animationend", handleEnd);
}
