import { useEffect, useRef, useState } from "react";

export function Recorder() {
  const [extension, setExtension] = useState("webm");
  const [clip, setClip] = useState("");
  const [status, set] = useState<"idle" | "pending" | "recording" | "error">(
    "idle",
  );
  const active = useRef<MediaRecorder | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip);
    },
    [clip],
  );
  async function record() {
    set("pending");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream);
      active.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        clearTimeout(timer);
        r.stream.getTracks().forEach((t) => t.stop());
        if (!mounted.current) return;
        if (!chunks.length) {
          set("error");
          return;
        }
        setExtension(
          r.mimeType.includes("mp4")
            ? "m4a"
            : r.mimeType.includes("ogg")
              ? "ogg"
              : "webm",
        );
        setClip(URL.createObjectURL(new Blob(chunks, { type: r.mimeType })));
        set("idle");
      };
      r.start();
      const timer = setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 15000);
      set("recording");
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      set("error");
    }
  }
  const recording = status === "recording";
  return (
    <section className="recorder">
      <h2>A note in your voice</h2>
      <p>
        Record up to 15 seconds for your guests. Your recording stays on this
        device. Download it and give it to your invitation designer with a
        written transcript.
      </p>
      <button
        type="button"
        className="btn"
        onClick={() => (recording ? active.current?.stop() : record())}
        disabled={status === "pending"}
      >
        {recording
          ? "Stop recording"
          : status === "pending"
            ? "Waiting for microphone"
            : clip
              ? "Record again"
              : "Record a welcome"}
      </button>
      {status === "error" && (
        <p role="alert">
          Couldn’t record. Allow microphone access on a secure connection or use
          your phone’s recorder.
        </p>
      )}
      {clip && !recording && (
        <>
          <audio src={clip} controls />
          <a download={"welcome." + extension} href={clip}>
            Download recording ↓
          </a>
        </>
      )}
    </section>
  );
}
