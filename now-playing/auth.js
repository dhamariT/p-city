// Run once (and again every 180 days) on your own computer to get a refresh token:
//   node now-playing/auth.js
const http = require("node:http");
const crypto = require("node:crypto");
const readline = require("node:readline");
const { spawnSync } = require("node:child_process");

const CLIENT_ID = "a8e659ea08834481aa8abdaf7e45d30f";
const REDIRECT = "http://127.0.0.1:8888/callback";

function askHidden(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer.trim());
    });
    rl._writeToOutput = () => {};
  });
}

async function main() {
  const secret = await askHidden("Paste your Client Secret (hidden), then press Enter: ");
  const state = crypto.randomBytes(16).toString("hex");
  const url = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    scope: "user-read-currently-playing user-read-recently-played",
    redirect_uri: REDIRECT,
    state,
  });

  const server = http.createServer(async (req, res) => {
    const callback = new URL(req.url, REDIRECT);
    if (callback.pathname !== "/callback" || callback.searchParams.get("state") !== state) {
      res.writeHead(404).end();
      return;
    }
    const reply = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${CLIENT_ID}:${secret}`).toString("base64") },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: callback.searchParams.get("code") ?? "",
        redirect_uri: REDIRECT,
      }),
    });
    const data = await reply.json();
    server.close();
    if (!data.refresh_token) {
      res.end("That did not work. Check the terminal.");
      console.error("Spotify said:", data.error_description || data.error || reply.status);
      process.exitCode = 1;
      return;
    }
    res.end("Done. You can close this tab.");
    const clip = spawnSync(process.platform === "win32" ? "clip" : "pbcopy", { input: data.refresh_token });
    console.log(clip.status === 0
      ? "SUCCESS. Refresh token copied. Now paste it into Orchard with Ctrl+V."
      : "Refresh token:\n" + data.refresh_token);
  });

  server.listen(8888, "127.0.0.1", () => {
    console.log("A Spotify page is opening in your browser. Click Agree. If it does not open, use this link:\n\n" + url + "\n");
    if (process.platform === "win32") spawnSync("rundll32", ["url.dll,FileProtocolHandler", url]);
  });
}

main();
