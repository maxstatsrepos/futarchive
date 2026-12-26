const { app, BrowserWindow } = require("electron");
const path = require("path");
const { spawn } = require("child_process");
const http = require("http");
const fs = require("fs");

let server;
let win;

function esperar(url, intentos = 60) {
  return new Promise((resolve, reject) => {
    const tryOnce = (n) => {
      http.get(url, () => resolve()).on("error", () => {
        if (n <= 0) reject(new Error("Next no respondió"));
        else setTimeout(() => tryOnce(n - 1), 500);
      });
    };
    tryOnce(intentos);
  });
}

function cargarEnv() {
  const dotenvPath = path.join(path.dirname(app.getPath("exe")), ".env");
  if (!fs.existsSync(dotenvPath)) return;
  const txt = fs.readFileSync(dotenvPath, "utf8");
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (!m) continue;
    let v = (m[2] ?? "").trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(m[1] in process.env)) process.env[m[1]] = v;
  }
}

function startNext() {
  const standalone = path.join(process.resourcesPath, "app", "server.js");
  if (!fs.existsSync(standalone)) { console.error("No se encontró server.js en", standalone); return; }
  server = spawn(process.execPath, [standalone], {
    cwd: path.dirname(standalone),
    env: {
      ...process.env,
      PORT: "3000",
      HOSTNAME: "127.0.0.1",
      NODE_ENV: "production",
      ELECTRON_RUN_AS_NODE: "1",
      APP_ROOT: path.dirname(app.getPath("exe")),
    },
    stdio: "inherit",
  });
  server.on("exit", (code) => console.error("Next terminó con código", code));
}

app.whenReady().then(async () => {
  cargarEnv();
  startNext();
  try { await esperar("http://127.0.0.1:3000/api/health"); } catch (e) { console.error(e); }
  win = new BrowserWindow({ width: 1400, height: 900, webPreferences: { contextIsolation: true, nodeIntegration: false } });
  win.loadURL("http://127.0.0.1:3000");
});

app.on("window-all-closed", () => { if (server) server.kill(); app.quit(); });
app.on("before-quit", () => { if (server) server.kill(); });
