# Security and privacy

## How the camera is used

- Webcam frames are processed **in your browser** by MediaPipe Face Landmarker (WebAssembly).
- Frames are never uploaded, recorded or stored. The game has no server and no analytics.
- Only your settings and best scores are saved, in the browser's `localStorage`, under keys that
  start with `space-rider:`.
- The camera is only opened when you choose **Play with face**, and the browser asks for your
  permission first.

## Reporting a problem

If you find a security or privacy issue, please don't open a public issue. Use GitHub's
**Report a vulnerability** button instead: repo **Security** tab → **Advisories**. You'll get a
reply as soon as possible.
