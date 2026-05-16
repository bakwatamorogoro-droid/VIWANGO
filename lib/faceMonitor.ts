// Camera face monitor — uses the browser's native FaceDetector when available.
// Gracefully degrades on unsupported browsers (no false positives).

export interface FaceMonitorOptions {
  onWarning: (kind: "no_face" | "multiple_faces", message: string, count: number) => void;
  onTerminate: (reason: string) => void;
  intervalMs?: number;
  maxStrikes?: number;
}

export interface FaceMonitorHandle {
  stop: () => void;
  supported: boolean;
}

/**
 * Request camera stream with improved error messages in Swahili.
 */
export async function requestCameraStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      "Kifaa hiki hakina camera au browser haijaruhusu camera. " +
      "Tumia Chrome au Firefox na ruhusu camera katika mipangilio ya browser.",
    );
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } },
      audio: false,
    });
  } catch (err: any) {
    const name = err?.name || "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      throw new Error(
        "Ruhusa ya camera ilikataliwa. Tafadhali ruhusu camera:\n" +
        "1. Bonyeza kitufe cha camera (🔒) katika bar ya URL\n" +
        "2. Chagua 'Allow' au 'Ruhusu'\n" +
        "3. Onyesha upya ukurasa",
      );
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      throw new Error("Camera haikupatikana kwenye kifaa hiki. Hakikisha kamera imeunganishwa.");
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      throw new Error("Camera inatumika na programu nyingine. Funga programu nyingine zinazotumia camera kisha jaribu tena.");
    }
    throw new Error(err?.message || "Imeshindikana kufungua camera. Jaribu tena.");
  }
}

/**
 * Start face monitoring loop. Returns a handle to stop it.
 * On browsers that don't support FaceDetector, returns { supported: false } and does nothing.
 */
export function startFaceMonitor(
  video: HTMLVideoElement,
  opts: FaceMonitorOptions,
): FaceMonitorHandle {
  const interval = opts.intervalMs ?? 4000;
  const maxStrikes = opts.maxStrikes ?? 4;

  // @ts-ignore — FaceDetector is experimental, not in lib.dom
  const FD = (window as any).FaceDetector;
  const supported = typeof FD === "function";
  let stopped = false;
  let strikes = 0;

  if (!supported) {
    // FaceDetector not available in this browser — degrade silently
    return { stop: () => {}, supported: false };
  }

  // @ts-ignore
  const detector = new FD({ fastMode: true, maxDetectedFaces: 3 });

  const tick = async () => {
    if (stopped) return;
    // Wait until video has actual frames
    if (video.readyState >= 2 && video.videoWidth > 0) {
      try {
        const faces: any[] = await detector.detect(video);
        const count = faces?.length ?? 0;
        if (count === 0) {
          strikes += 1;
          opts.onWarning(
            "no_face",
            `⚠️ Uso wako haupatikani kwenye camera. Onyo ${strikes}/${maxStrikes}.`,
            0,
          );
        } else if (count > 1) {
          strikes += 1;
          opts.onWarning(
            "multiple_faces",
            `⚠️ Nyuso ${count} zinaonekana — fanya peke yako. Onyo ${strikes}/${maxStrikes}.`,
            count,
          );
        } else {
          // Behaving — slowly reduce strikes
          strikes = Math.max(0, strikes - 0.5);
        }
        if (strikes >= maxStrikes) {
          stopped = true;
          opts.onTerminate("Ukiukaji wa camera (uso haupo / nyuso nyingi) — maonyo " + maxStrikes);
          return;
        }
      } catch {
        // Detector occasionally throws on bad frames — ignore silently
      }
    }
    setTimeout(tick, interval);
  };

  setTimeout(tick, interval);

  return {
    supported: true,
    stop: () => { stopped = true; },
  };
}
