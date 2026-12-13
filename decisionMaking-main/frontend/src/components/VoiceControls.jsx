import React, { useEffect, useRef, useState } from 'react';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  pauseSpeech,
  resumeSpeech,
  speakText,
  startSpeechRecognition,
  stopSpeech,
} from '../utils/voice';

export function VoiceInputButton({ onTranscript, label = 'Speak', className = '' }) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);
  const supported = isSpeechRecognitionSupported();

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const toggle = () => {
    setError('');
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const rec = startSpeechRecognition({
      onTranscript: (text) => onTranscript?.(text),
      onError: (msg) => {
        setError(msg);
        setListening(false);
      },
      onEnd: () => setListening(false),
    });

    if (rec) {
      recognitionRef.current = rec;
      setListening(true);
    }
  };

  if (!supported) {
    return (
      <span className="dm-voice-fallback" title="Browser speech recognition unavailable">
        Voice input unavailable in this browser — type below
      </span>
    );
  }

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <button
        type="button"
        onClick={toggle}
        className={`dm-btn ${listening ? 'dm-btn-primary' : 'dm-btn-secondary'} ${className}`}
        aria-pressed={listening}
      >
        <span aria-hidden="true">{listening ? '●' : '🎙️'}</span>
        <span>{listening ? 'Listening... (Click to stop)' : label}</span>
      </button>
      {error && <span style={{ fontSize: 12, color: '#b42318' }}>{error}</span>}
    </div>
  );
}

export function VoiceReadoutBar({ text, label = 'Listen' }) {
  const [status, setStatus] = useState('idle'); // idle | playing | paused
  const supported = isSpeechSynthesisSupported();

  useEffect(() => {
    return () => stopSpeech();
  }, [text]);

  if (!supported) {
    return (
      <span className="dm-voice-fallback">
        Audio playback unavailable in this browser
      </span>
    );
  }

  const handlePlay = () => {
    if (status === 'paused') {
      resumeSpeech();
      setStatus('playing');
      return;
    }
    const started = speakText(text, {
      onStart: () => setStatus('playing'),
      onEnd: () => setStatus('idle'),
      onError: () => setStatus('idle'),
    });
    if (started) setStatus('playing');
  };

  const handlePause = () => {
    pauseSpeech();
    setStatus('paused');
  };

  const handleStop = () => {
    stopSpeech();
    setStatus('idle');
  };

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      {status !== 'playing' ? (
        <button type="button" className="dm-btn dm-btn-secondary" onClick={handlePlay}>
          <span aria-hidden="true">🔊</span>
          <span>{status === 'paused' ? 'Resume' : label}</span>
        </button>
      ) : (
        <button type="button" className="dm-btn dm-btn-secondary" onClick={handlePause}>
          <span aria-hidden="true">⏸</span>
          <span>Pause</span>
        </button>
      )}
      {status !== 'idle' && (
        <button type="button" className="dm-btn dm-btn-ghost" onClick={handleStop}>
          <span aria-hidden="true">⏹</span>
          <span>Stop</span>
        </button>
      )}
    </div>
  );
}
