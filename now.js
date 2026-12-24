// Address of the now-playing app on Orchard.
const NOW_PLAYING_URL = "https://5d49d5931e-b18542.apps.40-233-21-112.sslip.io/";

const box = document.getElementById("now-playing");

function setOpen(open) {
  if (!box) return;
  box.classList.toggle("open", open);
  const trigger = box.querySelector(".now-trigger");
  if (trigger) trigger.setAttribute("aria-expanded", open ? "true" : "false");
}

async function showTrack() {
  if (!NOW_PLAYING_URL || !box || document.hidden) return;
  try {
    const track = await (await fetch(NOW_PLAYING_URL)).json();
    if (!track.title) {
      box.hidden = true;
      setOpen(false);
      return;
    }
    const status = track.playing ? "listening to right now" : "last listened to";
    box.querySelector(".label").textContent = status;
    box.querySelector(".song").textContent = track.title;
    box.querySelector(".now-status").textContent = status;
    box.querySelector(".now-title").textContent = track.title;
    box.querySelector(".now-artist").textContent = track.artist || "";
    const link = box.querySelector(".now-song");
    link.href = track.url;
    for (const img of box.querySelectorAll("img")) {
      img.src = track.art || "";
      img.alt = track.title;
    }
    box.classList.toggle("playing", Boolean(track.playing));
    box.hidden = false;
  } catch {
    box.hidden = true;
    setOpen(false);
  }
}

if (box) {
  box.querySelector(".now-trigger").addEventListener("click", () => {
    setOpen(!box.classList.contains("open"));
  });
  document.addEventListener("click", (event) => {
    if (!box.contains(event.target)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
}

showTrack();
setInterval(showTrack, 30000);
document.addEventListener("visibilitychange", showTrack);
