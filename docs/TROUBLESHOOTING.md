# Troubleshooting

[← Back to README](../README.md)

## Starting the game

| Symptom | Cause | Fix |
|---|---|---|
| `Found another Vite dev process for this project at http://localhost:5175/ (PID …)` | A dev server for this folder is already running (another terminal, or the Claude preview pane) | Open http://localhost:5175, it's already up. Or stop the other one with Ctrl+C. Last resort: `npm run dev -- --bypass-lock` |
| `Port 5175 is in use` | Another program is using the port | Close it, or run `npx vite --port 5176` |
| Blank page, console says `Failed to fetch …/wasm/…` or `face_landmarker.task` 404 | `public/` assets missing | Run `npm install` again. If the model is still missing, run the `curl.exe` command it prints |
| `npm install` can't reach the registry | Network or proxy | Check your npm proxy settings (`npm config get proxy`) |

## Camera

| Message or symptom | Fix |
|---|---|
| "Camera permission denied" | Click the camera icon in the address bar → Allow, then reload. In the Claude preview pane the camera is always blocked, so use Chrome or Edge |
| "Camera is busy" | Only one program can use the webcam. Close Teams, Zoom, or other apps and tabs using the camera, then reload |
| "No camera found" | Plug in or enable the webcam (check the privacy shutter and Windows Settings → Privacy → Camera). The keyboard still works |
| Corner preview is black | Same as "Camera is busy", or the privacy shutter is closed |

## Face tracking and calibration

| Symptom | Fix |
|---|---|
| Calibration stays at 0 % / "No face found" | Face the camera with your whole face in the corner preview. Put light **in front** of you; a window behind you makes your face a silhouette. Take off a cap that hides your eyebrows |
| Calibration keeps restarting | Hold still for the 2 seconds. Long gaps in detection restart it (short ones don't) |
| Glider drifts to one side at rest | You moved after calibrating. Press **C** and look at the centre again |
| Steering too twitchy | Lower **Head sensitivity** on the menu (try 0.5–0.6) |
| Have to turn too far | Raise **Head sensitivity** (try 1.2–1.5) |
| Up/down feels reversed | It isn't reversed: tilt your head **up** to fly up. If it still feels wrong, recalibrate with your head level |
| Boost won't turn on | Open your mouth wider. Watch **Boost (mouth)** pass its red mark. Boost also stops when energy is empty; fly through rings to refill it |
| Boost turns on when talking | Keep your mouth closed while you fly, or use Space for boost |
| Pause won't trigger with the eyes | Close both eyes **fully** and keep them closed for 1 whole second. Watch **Pause (eyes)** pass its red mark. Glasses with strong reflections can hide your eyelids; tilt the screen, or press P |
| Game pauses by itself saying "Face lost" | The camera lost your face for more than 0.8 s (looking away, a hand in front of your face, bad light). Look back, then close your eyes for 1 s or press P |
| Tracking is laggy | Close other heavy tabs. Turn on hardware acceleration in the browser settings; without it MediaPipe falls back to the slower CPU |

## Sound and display

| Symptom | Fix |
|---|---|
| No sound | Press **M** (it may be muted). Browsers start audio only after your first click or key press. Check the tab isn't muted |
| Low frame rate | Close other tabs, plug in a laptop, and turn on hardware acceleration in `edge://settings/system` or `chrome://settings/system` |
| Film plays in slow motion in the Claude preview pane | The pane slows hidden pages. Show the pane, or play in Chrome or Edge |

## Still stuck

Open the browser console with **F12 → Console**. Copy any red error message and the text in the
webcam panel (`cam-status`). Those two things usually show the cause.
