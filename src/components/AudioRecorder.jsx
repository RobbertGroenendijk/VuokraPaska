import { useEffect, useRef, useState } from 'react';
import { AUDIO_BITS_PER_SECOND } from '../lib/media.js';

const MAX_SECONDS = 120;

// Records a short sound bite (e.g. the neighbour's noise or the rattling pipes) with the microphone.
export default function AudioRecorder({ onDone, disabled }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const recRef = useRef(null);

  useEffect(() => () => stopTracks(), []);

  function stopTracks() {
    recRef.current?.stream.getTracks().forEach((t) => t.stop());
  }

  async function start() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Recording is not supported in this browser. You can upload an audio file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let rec;
      try {
        rec = new MediaRecorder(stream, { audioBitsPerSecond: AUDIO_BITS_PER_SECOND });
      } catch {
        rec = new MediaRecorder(stream);
      }
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stopTracks();
        const type = rec.mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type });
        if (blob.size) onDone(blob);
        setRecording(false);
        clearInterval(rec.timer);
      };
      rec.start();
      const started = Date.now();
      rec.timer = setInterval(() => {
        const s = Math.floor((Date.now() - started) / 1000);
        setSeconds(s);
        if (s >= MAX_SECONDS && rec.state === 'recording') rec.stop();
      }, 250);
      recRef.current = rec;
      setSeconds(0);
      setRecording(true);
    } catch {
      setError('No microphone access. Allow the microphone for this site, or upload an audio file.');
    }
  }

  const stop = () => recRef.current?.state === 'recording' && recRef.current.stop();
  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <>
      {recording ? (
        <button type="button" className="chip-btn is-recording" onClick={stop}>
          <span className="rec-dot" /> Stop · {mmss}
        </button>
      ) : (
        <button type="button" className="chip-btn" onClick={start} disabled={disabled}>
          🎙️ Record sound
        </button>
      )}
      {error && <p className="field-error">{error}</p>}
    </>
  );
}
