// Browser side: webcam + MediaPipe Face Landmarker (self-hosted WASM and model).
import { FaceLandmarker, FilesetResolver, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { FaceReading } from "./controls.ts";
import { eyeOpenness, headSignal } from "./faceSignals.ts";

/** Absolute URL of a file in public/, so the game also works from a sub-folder (GitHub Pages). */
const asset = (path: string): string => new URL(import.meta.env.BASE_URL + path, document.baseURI).href;

export class FaceTracker {
  private lm: FaceLandmarker | null = null;
  private lastVideoTime = -1;
  private lastTs = 0;
  landmarks: NormalizedLandmark[] | null = null; // last result, for drawing

  video: HTMLVideoElement;
  constructor(video: HTMLVideoElement) {
    this.video = video;
  }

  async start(onStatus: (msg: string) => void): Promise<void> {
    onStatus("Loading face model...");
    const files = await FilesetResolver.forVisionTasks(asset("wasm"));
    const opts = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: asset("models/face_landmarker.task"), delegate },
      runningMode: "VIDEO" as const,
      numFaces: 1,
      outputFaceBlendshapes: true,
      minFaceDetectionConfidence: 0.3,
      minFacePresenceConfidence: 0.3,
      minTrackingConfidence: 0.3,
    });
    try {
      this.lm = await FaceLandmarker.createFromOptions(files, opts("GPU"));
    } catch {
      this.lm = await FaceLandmarker.createFromOptions(files, opts("CPU"));
    }

    onStatus("Starting camera...");
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: false,
    });
    this.video.srcObject = stream;
    await new Promise<void>((res) => {
      if (this.video.readyState >= 1) res();
      else this.video.onloadedmetadata = () => res();
    });
    await this.video.play();
  }

  /** undefined = no NEW camera frame yet, null = frame but no face, else a reading. */
  read(now: number): FaceReading | null | undefined {
    if (!this.lm || this.video.readyState < 2) return undefined;
    if (this.video.currentTime === this.lastVideoTime) return undefined;
    this.lastVideoTime = this.video.currentTime;
    const ts = Math.max(now, this.lastTs + 1); // VIDEO mode needs increasing timestamps
    this.lastTs = ts;

    const res = this.lm.detectForVideo(this.video, ts);
    const lms = res.faceLandmarks[0];
    this.landmarks = lms ?? null;
    if (!lms) return null;

    const w = this.video.videoWidth;
    const h = this.video.videoHeight;
    const { yaw, pitch } = headSignal(lms, w, h);
    const shapes: Record<string, number> = {};
    for (const c of res.faceBlendshapes[0]?.categories ?? []) shapes[c.categoryName] = c.score;
    return {
      yaw,
      pitch,
      eyeOpen: eyeOpenness(lms, w, h),
      jawOpen: shapes.jawOpen ?? 0,
      blinkL: shapes.eyeBlinkLeft ?? 0,
      blinkR: shapes.eyeBlinkRight ?? 0,
    };
  }
}

export function cameraErrorHint(e: unknown): string {
  const name = (e as { name?: string })?.name ?? "";
  if (name === "NotAllowedError")
    return "Camera permission denied. Allow the camera in the address bar, or open the game in Chrome/Edge (the Claude preview pane blocks cameras). You can still play with the keyboard.";
  if (name === "NotReadableError") return "Camera is busy - close Teams, Zoom or other apps and tabs using the camera, then reload.";
  if (name === "NotFoundError") return "No camera found. You can still play with the keyboard.";
  return `Could not start face control: ${String((e as Error)?.message ?? e)}`;
}
