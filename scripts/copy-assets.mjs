// Self-host MediaPipe so the game works offline and on networks that block CDNs.
// 1) WASM runtime from node_modules -> public/wasm
// 2) Face model -> public/models/face_landmarker.task (downloaded once if missing)
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";

cpSync("node_modules/@mediapipe/tasks-vision/wasm", "public/wasm", { recursive: true });
console.log("copied MediaPipe WASM -> public/wasm");

const model = "public/models/face_landmarker.task";
const url =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

if (!existsSync(model)) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    mkdirSync("public/models", { recursive: true });
    writeFileSync(model, Buffer.from(await res.arrayBuffer()));
    console.log("downloaded face model -> " + model);
  } catch (e) {
    console.warn(
      `Could not download the face model (${e.message}). Download it manually:\n` +
        `  curl.exe -L -o ${model} ${url}`,
    );
  }
}
