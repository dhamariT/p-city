// Fill in with the now-playing app's address once it is deployed.
const NOW_PLAYING_URL = "";

async function showTrack() {
  const box = document.getElementById("now-playing");
  if (!NOW_PLAYING_URL || !box || document.hidden) return;
  try {
    const track = await (await fetch(NOW_PLAYING_URL)).json();
    if (!track.title) {
      box.hidden = true;
      return;
    }
    box.href = track.url;
    box.querySelector("img").src = track.art || "";
    box.querySelector(".label").textContent = track.playing ? "listening to right now" : "last listened to";
    box.querySelector(".song").textContent = `${track.title} by ${track.artist}`;
    box.hidden = false;
  } catch {
    box.hidden = true;
  }
}

showTrack();
setInterval(showTrack, 30000);
document.addEventListener("visibilitychange", showTrack);
