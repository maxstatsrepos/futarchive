const { app, BrowserWindow } = require("electron");
const path = require("path");
const { spawn } = require("child_process");

let server;

function startNext() {
  // Next standalone: node server.js dentro de .next/standalone
  const serverPath = path.join(process.resourcesPath, "app", "server.js");
  server = spawn(process.execPath, [serverPath], {
    env: { ...process.env, PORT: "3000", HOSTNAME: "127.0.0.1" },
    stdio: "inherit",
  });
}

app.whenReady().then(() => {
  startNext();
  setTimeout(() => {
    const win = new BrowserWindow({
      width: 1400,
      height: 900,
      webPreferences: { contextIsolation: true },
    });
    win.loadURL("http://127.0.0.1:3000");
  }, 2500);
});

app.on("window-all-closed", () => {
  server?.kill();
  app.quit();
});
