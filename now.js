// Address of the now-playing app on Orchard.
const NOW_PLAYING_URL = "https://5d49d5931e-b18542.apps.40-233-21-112.sslip.io/";

const box = document.getElementById("now-playing");
let shown = false;

async function showTrack() {
  if (!NOW_PLAYING_URL || !box || document.hidden) return;
  try {
    const track = await (await fetch(NOW_PLAYING_URL)).json();
    shown = Boolean(track.title);
    box.hidden = !shown;
    if (!shown) return;
    const status = track.playing ? "listening to right now" : "last listened to";
    box.href = track.url;
    box.querySelector(".now-line").textContent = `${status}: ${track.title}${track.artist ? ` by ${track.artist}` : ""}`;
    showAscii(track);
  } catch {
    // Keep the last song up if the service blips.
    box.hidden = !shown;
  }
}

showTrack();
setInterval(showTrack, 30000);
document.addEventListener("visibilitychange", showTrack);
