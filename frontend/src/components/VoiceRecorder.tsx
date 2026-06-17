import { useState, useRef, useCallback } from 'react';
import { chatService } from '../services/chatService';

const N_BARS = 24;
const FILLERS = /\b(u+m+|u+h+|e+h+|euh|hmm?|ahh?|tja|mm+)\b[,.]?\s*/gi;
// Characters that only appear in hallucinated non-Dutch transcripts (Icelandic, etc.)
const NON_DUTCH_CHARS = /[þðøæœłŋßÞÐØÆŒŁŊ]/;

function filterFillers(text: string): string {
  if (NON_DUTCH_CHARS.test(text)) return '';
  return text.replace(FILLERS, ' ').replace(/\s{2,}/g, ' ').trim();
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export type VoiceRecorderState = {
  isRecording: boolean;
  isLoading: boolean;
  audioLevels: number[];
  error: string;
  toggle: () => void;
  dismissError: () => void;
};

export function useVoiceRecorder(
  onTranscriptReady: (data: { transcript: string }) => void,
): VoiceRecorderState {
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>(Array(N_BARS).fill(0));
  const [error, setError] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const isRecordingRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const rafRef = useRef<number>(0);

  const dismissError = useCallback(() => setError(''), []);

  const stopRecording = useCallback(() => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsRecording(false);

    cancelAnimationFrame(rafRef.current);
    setAudioLevels(Array(N_BARS).fill(0));
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
    freqDataRef.current = null;

    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  }, []);

  const startRecording = useCallback(async () => {
    setError('');
    setAudioLevels(Array(N_BARS).fill(0));

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError('Geef toegang tot je microfoon om de stem-functie te gebruiken.');
      return;
    }
    streamRef.current = stream;

    // ── AudioContext frequency analyser for waveform visualisation ────────────
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyserRef.current = analyser;
    freqDataRef.current = new Uint8Array(analyser.frequencyBinCount) as Uint8Array<ArrayBuffer>;
    ctx.createMediaStreamSource(stream).connect(analyser);

    const tick = () => {
      if (!analyserRef.current || !freqDataRef.current) return;
      analyserRef.current.getByteFrequencyData(freqDataRef.current);
      const d = freqDataRef.current;
      const q = Math.floor(d.length / N_BARS);
      const levels = Array.from({ length: N_BARS }, (_, i) => {
        let sum = 0;
        for (let j = i * q; j < (i + 1) * q; j++) sum += d[j];
        return (sum / q) / 255;
      });
      setAudioLevels(levels);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    // ── MediaRecorder captures full audio for Whisper ─────────────────────────
    const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
    const recorder = new MediaRecorder(stream, { mimeType });
    chunksRef.current = [];

    recorder.ondataavailable = (e: BlobEvent) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = async () => {
      if (chunksRef.current.length === 0) {
        chunksRef.current = [];
        return;
      }

      const blob = new Blob(chunksRef.current, { type: mimeType });
      chunksRef.current = [];
      setIsLoading(true);

      try {
        const data = await chatService.transcribeAudio(blob);
        const cleaned = filterFillers(data.text ?? '');
        if (cleaned) onTranscriptReady({ transcript: cleaned });
      } catch {
        setError('Er ging iets mis met de verwerking. Probeer opnieuw.');
      } finally {
        setIsLoading(false);
      }
    };

    recorderRef.current = recorder;
    isRecordingRef.current = true;
    setIsRecording(true);
    recorder.start();
  }, [onTranscriptReady]);

  const toggle = useCallback(() => {
    if (isRecording) stopRecording();
    else startRecording();
  }, [isRecording, stopRecording, startRecording]);

  return { isRecording, isLoading, audioLevels, error, toggle, dismissError };
}

// ─── Button ───────────────────────────────────────────────────────────────────

type ButtonProps = Pick<VoiceRecorderState, 'isRecording' | 'isLoading' | 'toggle'> & {
  disabled?: boolean;
};

export function VoiceRecorderButton({ isRecording, isLoading, toggle, disabled }: ButtonProps) {
  return (
    <button
      onClick={toggle}
      disabled={disabled || isLoading}
      className={`relative p-1.5 shrink-0 inline-flex items-center justify-center transition-all duration-200 ${
        isRecording
          ? 'text-error bg-error/10 rounded-[20px]'
          : isLoading
          ? 'text-outline cursor-not-allowed rounded-full'
          : 'text-on-surface-variant hover:text-primary rounded-full'
      }`}
    >
      {isRecording ? (
        <>
          <span className='absolute inset-0 rounded-[20px] bg-error/20 animate-pulse' />
          <span
            className='material-symbols-outlined text-[22px] relative'
            style={{ fontVariationSettings: '"FILL" 1' }}
          >
            stop
          </span>
        </>
      ) : isLoading ? (
        <span className='w-[22px] h-[22px] border-2 border-outline/30 border-t-outline rounded-full animate-spin' />
      ) : (
        <span
          className='material-symbols-outlined text-[22px]'
          style={{ fontVariationSettings: '"FILL" 0' }}
        >
          mic
        </span>
      )}
    </button>
  );
}
