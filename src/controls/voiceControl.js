function normalize(text) {
  return text.toLowerCase().replace(/[.,!?;:]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function interpretUtterance(raw) {
  const text = normalize(raw);
  if (!text) return null;
  const scene = text.match(/\b(?:show|open|load|switch to)\s+(?:the\s+|a\s+)?(drone|quadcopter|universe|cosmos|galaxy|milky way|heart|anatomy)\b/);
  if (scene) {
    const word = scene[1];
    if (word === 'heart' || word === 'anatomy') return { type: 'scene', id: 'heart' };
    if (word === 'drone' || word === 'quadcopter') return { type: 'scene', id: 'drone' };
    return { type: 'scene', id: 'universe' };
  }
  const described = text.match(/\b(?:describe|generate|build|make|search(?: for)?|unfold)\s+(?:a |an |the )?(.+)$/);
  if (described) return { type: 'describe', query: described[1].trim() };
  if (/\b(go back|step back|back up|move up)\b/.test(text) || text === 'back') return { type: 'back' };
  if (/\b(dive in|dive|go inside|enter|open it)\b/.test(text)) return { type: 'dive' };
  if (/\bzoom in\b/.test(text)) return { type: 'zoom-in' };
  if (/\bzoom out\b/.test(text)) return { type: 'zoom-out' };
  if (/\b(rotate|spin|turn it)\b/.test(text)) return { type: 'rotate' };
  if (/\breset\b/.test(text)) return { type: 'reset' };
  if (/\b(assemble|collapse|close up|put it together)\b/.test(text)) return { type: 'assemble' };
  if (/\b(explode|expand|pull apart|spread)\b/.test(text)) return { type: 'explode' };
  return null;
}

export function createVoiceControl({ onCommand, onTranscript, onStatus }) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let enabled = false;
  let lastCommand = '';
  let lastAt = 0;

  function status(state, message) {
    onStatus?.({ state, message });
  }

  function start() {
    if (!Speech) {
      const error = new Error('Voice commands need a browser with the Web Speech API, such as Chrome or Edge.');
      status('error', error.message);
      throw error;
    }
    recognition = new Speech();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.onresult = (event) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece;
        else interim += piece;
      }
      onTranscript?.(interim || finalText || 'Listening');
      if (!finalText) return;
      const command = interpretUtterance(finalText);
      const key = `${command?.type || ''}:${command?.query || command?.id || ''}`;
      const now = performance.now();
      if (command && (key !== lastCommand || now - lastAt > 900)) {
        lastCommand = key;
        lastAt = now;
        onCommand?.(command, finalText);
      }
    };
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        enabled = false;
        status('error', 'Microphone permission was denied.');
        onStatus?.({ state: 'error', message: 'Microphone permission was denied.' });
      }
    };
    recognition.onend = () => {
      if (enabled) {
        try { recognition.start(); } catch { /* already started */ }
      }
    };
    recognition.start();
    enabled = true;
    status('live', 'Listening');
    onTranscript?.('Listening');
  }

  function stop() {
    enabled = false;
    try { recognition?.stop(); } catch { /* already stopped */ }
    recognition = null;
    status('off', 'Voice off');
    onTranscript?.('');
  }

  function toggle() {
    if (enabled) {
      stop();
      return false;
    }
    start();
    return true;
  }

  return {
    toggle,
    stop,
    get enabled() { return enabled; },
  };
}
