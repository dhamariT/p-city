// Returns the current (or last played) Spotify track. Secrets stay on the server.
const http = require("node:http");

const ACCOUNTS = "https://accounts.spotify.com/api/token";
const API = "https://api.spotify.com/v1/me/player";
const CACHE_MS = 20_000;
const ORIGINS = new Set(["https://dhamari.com", "https://www.dhamari.com"]);

function createServer(env = process.env, request = fetch) {
  let token = { value: "", expires: 0 };
  let cache = { body: null, expires: 0 };
  let pending = null;
  // Spotify may replace the refresh token; keep the newest one while running.
  let refreshToken = env.SPOTIFY_REFRESH_TOKEN;

  async function accessToken() {
    if (Date.now() < token.expires) return token.value;
    const basic = Buffer.from(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`).toString("base64");
    const res = await request(ACCOUNTS, {
      method: "POST",
      headers: { Authorization: `Basic ${basic}` },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`token request failed: ${res.status}`);
    const data = await res.json();
    if (data.refresh_token) refreshToken = data.refresh_token;
    token = { value: data.access_token, expires: Date.now() + (data.expires_in - 60) * 1000 };
    return token.value;
  }

  async function get(path) {
    const res = await request(API + path, {
      headers: { Authorization: `Bearer ${await accessToken()}` },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 204) return null;
    if (!res.ok) throw new Error(`Spotify ${path} failed: ${res.status}`);
    return res.json();
  }

  function shape(item, playing) {
    return {
      playing,
      title: item.name,
      artist: item.artists.map((a) => a.name).join(", "),
      url: item.external_urls.spotify,
      art: item.album.images.at(-1)?.url ?? null,
    };
  }

  async function lookup() {
    const now = await get("/currently-playing");
    if (now?.is_playing && now.item?.album) return shape(now.item, true);
    const recent = await get("/recently-played?limit=1");
    const last = recent?.items?.[0]?.track;
    return last ? shape(last, false) : {};
  }

  async function track() {
    if (Date.now() < cache.expires) return cache.body;
    pending ??= lookup()
      .catch((err) => {
        console.error(err.message);
        return {};
      })
      .then((body) => {
        cache = { body, expires: Date.now() + CACHE_MS };
        pending = null;
        return body;
      });
    return pending;
  }

  return http.createServer(async (req, res) => {
    const headers = { "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin" };
    if (ORIGINS.has(req.headers.origin)) headers["Access-Control-Allow-Origin"] = req.headers.origin;
    if (req.method !== "GET" || req.url.split("?")[0] !== "/") {
      res.writeHead(404, headers).end("{}");
      return;
    }
    const configured = env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET && env.SPOTIFY_REFRESH_TOKEN;
    res.writeHead(200, headers).end(JSON.stringify(configured ? await track() : {}));
  });
}

module.exports = { createServer };

if (require.main === module) {
  createServer().listen(process.env.PORT || 3000, "0.0.0.0");
}
