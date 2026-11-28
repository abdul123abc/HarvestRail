import { Loader2, Mic, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  batchParams: { bags: number; crop: string; kg: number };
}

export function VoiceInput({ onTranscript, batchParams }: VoiceInputProps) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    };
  }, []);

  const start = async () => {
    setError('');
    setTranscript('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) {
          setError('No audio was recorded.');
          return;
        }
        setBusy(true);
        try {
          const form = new FormData();
          form.append('file', blob, 'harvestrail.webm');
          const response = await fetch('/api/transcribe', { method: 'POST', body: form });
          if (!response.ok) {
            if (response.status === 404 || response.status === 503) {
              setError('Voice is unavailable in this environment.');
            } else {
              setError('The recording could not be transcribed.');
            }
            return;
          }
          const data = (await response.json()) as { text?: string };
          if (typeof data.text !== 'string') {
            setError('No transcript was returned.');
            return;
          }
          setTranscript(data.text);
          onTranscript(data.text);
        } catch {
          setError('Voice is unavailable in this environment.');
        } finally {
          setBusy(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    } catch {
      setError('Microphone access could not be started.');
    }
  };

  const stop = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const hear = async () => {
    setSpeaking(true);
    setError('');
    try {
      const response = await fetch('/api/speak', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ template: 'batch_confirm', params: batchParams }),
      });
      if (!response.ok) {
        setError('Voice is unavailable in this environment.');
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      setError('Voice is unavailable in this environment.');
    } finally {
      setSpeaking(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-bold">Speak your batch</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Record a short description, then review every field. Typing works too.
          </p>
        </div>
        <button
          type="button"
          onClick={recording ? stop : start}
          disabled={busy}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : recording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          {busy ? 'Transcribing...' : recording ? `Stop · ${seconds}s` : 'Speak batch'}
        </button>
        <button
          type="button"
          onClick={hear}
          disabled={busy || speaking || batchParams.bags <= 0 || batchParams.kg <= 0}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-2 font-bold dark:border-slate-700"
        >
          {speaking ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
          {speaking ? 'Preparing audio...' : 'Hear it'}
        </button>
      </div>
      {transcript && (
        <p className="mt-3 rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
          <span className="font-bold">Heard:</span> {transcript}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
