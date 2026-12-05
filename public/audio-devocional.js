/**
 * Pulso de Fe — Reproductor de Devocionales con Audio Narrado y Pad Celestial
 * Combina Web Speech Synthesis (con chunking inteligente de oraciones y selección de voz en español)
 * y un sintetizador armónico Web Audio API (pad suave en frecuencias cálidas Re Mayor/Sol)
 * para brindar una experiencia de devocional hablado inmersiva y edificante.
 */
(function() {
  'use strict';

  let audioCtx = null;
  let ambientPadNodes = [];
  let isSpeaking = false;
  let isPaused = false;
  let currentUtterances = [];
  let currentSentenceIndex = 0;
  let currentRate = 0.95;
  let stateListeners = [];

  // Sintetizador armónico suave (Web Audio API)
  function initAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function startAmbientPad() {
    if (!audioCtx) return;
    stopAmbientPad();

    // Tonos armónicos suaves de paz (D3, A3, F#4, D4)
    const freqs = [146.83, 220.00, 293.66, 369.99];
    const now = audioCtx.currentTime;

    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.022, now + 3); // Entrada muy suave para no tapar la voz
    masterGain.connect(audioCtx.destination);

    ambientPadNodes = freqs.map((freq, i) => {
      const osc = audioCtx.createOscillator();
      const oscGain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      // Micro variación de frecuencia (chorus natural de paz)
      if (i % 2 === 0) {
        osc.detune.setValueAtTime(4, now);
      } else {
        osc.detune.setValueAtTime(-4, now);
      }

      oscGain.gain.setValueAtTime(0.3, now);
      osc.connect(oscGain);
      oscGain.connect(masterGain);
      osc.start(now);

      return { osc, oscGain, masterGain };
    });
  }

  function stopAmbientPad() {
    if (!audioCtx || ambientPadNodes.length === 0) return;
    const now = audioCtx.currentTime;
    try {
      ambientPadNodes.forEach(node => {
        if (node.masterGain) {
          node.masterGain.gain.cancelScheduledValues(now);
          node.masterGain.gain.linearRampToValueAtTime(0.0001, now + 1.5);
          setTimeout(() => {
            try { node.osc.stop(); } catch(e) {}
          }, 1600);
        }
      });
    } catch(e) {}
    ambientPadNodes = [];
  }

  function splitIntoSentences(text) {
    if (!text) return [];
    // Dividir por puntos, exclamaciones, interrogaciones y dos puntos
    const raw = text.match(/[^.!?:]+[.!?:]+/g) || [text];
    return raw.map(s => s.trim()).filter(s => s.length > 0);
  }

  function getBestSpanishVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    // Prioridades: voces en español naturales
    const spanishVoices = voices.filter(v => v.lang.startsWith('es'));
    if (spanishVoices.length === 0) return null;

    // Preferir voces marcadas como naturales o de alta calidad
    const naturalVoice = spanishVoices.find(v => 
      v.name.includes('Natural') || 
      v.name.includes('Premium') || 
      v.name.includes('Google') || 
      v.name.includes('Neural') ||
      v.lang === 'es-CR' || 
      v.lang === 'es-MX' || 
      v.lang === 'es-ES'
    );
    return naturalVoice || spanishVoices[0];
  }

  function notifyState(state, data) {
    stateListeners.forEach(fn => {
      try { fn(state, data); } catch(e) {}
    });
  }

  function speakNextSentence() {
    if (!isSpeaking || isPaused) return;

    if (currentSentenceIndex >= currentUtterances.length) {
      stop();
      notifyState('ended');
      return;
    }

    const sentenceText = currentUtterances[currentSentenceIndex];
    const utterance = new SpeechSynthesisUtterance(sentenceText);
    utterance.lang = 'es-ES';
    utterance.rate = currentRate;
    utterance.pitch = 0.98; // Tono cálido y sereno

    const voice = getBestSpanishVoice();
    if (voice) utterance.voice = voice;

    utterance.onend = () => {
      currentSentenceIndex++;
      const progress = Math.round((currentSentenceIndex / currentUtterances.length) * 100);
      notifyState('progress', { index: currentSentenceIndex, total: currentUtterances.length, percent: progress });
      speakNextSentence();
    };

    utterance.onerror = (e) => {
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      currentSentenceIndex++;
      speakNextSentence();
    };

    window.speechSynthesis.speak(utterance);
  }

  function playDevotional(dev) {
    if (!('speechSynthesis' in window)) {
      alert('Tu navegador no soporta síntesis de voz interactiva.');
      return;
    }

    initAudioContext();
    stop();

    // Construir libreto del devocional
    const lines = [];
    if (dev.title) lines.push(`Devocional Pulso de Fe: ${dev.title}.`);
    if (dev.passage) lines.push(`Lectura en ${dev.passage}.`);
    if (dev.verse) lines.push(dev.verse);
    if (dev.text) lines.push(`Reflexión: ${dev.text}`);
    if (dev.prayer) lines.push(`Oremos juntos hoy: ${dev.prayer}`);
    lines.push('Amén. Que la gracia y la paz de Dios reposen hoy sobre tu vida.');

    const fullScript = lines.join(' ');
    currentUtterances = splitIntoSentences(fullScript);
    currentSentenceIndex = 0;
    isSpeaking = true;
    isPaused = false;

    startAmbientPad();
    notifyState('playing', { title: dev.title, totalSentences: currentUtterances.length });

    // Pequeño retardo para dar paso a la música inicial suave
    setTimeout(() => {
      speakNextSentence();
    }, 400);
  }

  function pause() {
    if (!isSpeaking || isPaused) return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.pause();
    }
    isPaused = true;
    stopAmbientPad();
    notifyState('paused');
  }

  function resume() {
    if (!isSpeaking || !isPaused) return;
    initAudioContext();
    startAmbientPad();
    isPaused = false;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
    notifyState('playing');
  }

  function stop() {
    isSpeaking = false;
    isPaused = false;
    currentSentenceIndex = 0;
    currentUtterances = [];
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    stopAmbientPad();
    notifyState('stopped');
  }

  function setRate(rate) {
    currentRate = Math.max(0.7, Math.min(1.5, rate));
  }

  function onStateChange(callback) {
    if (typeof callback === 'function') {
      stateListeners.push(callback);
    }
  }

  // Cargar voces en segundo plano
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => {
      getBestSpanishVoice();
    };
  }

  window.PulsoAudioPlayer = {
    play: playDevotional,
    pause: pause,
    resume: resume,
    stop: stop,
    setRate: setRate,
    onStateChange: onStateChange,
    get isPlaying() { return isSpeaking && !isPaused; },
    get isPaused() { return isPaused; }
  };
})();
