let audioCtx: AudioContext | null = null;
let isMuted = false;

// Initialize mute state from localStorage if available
if (typeof window !== 'undefined') {
  const storedMute = localStorage.getItem('cowordle_muted');
  if (storedMute !== null) {
    isMuted = storedMute === 'true';
  }
}

const initAudio = () => {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
};

// Autoplay policy fix: Resume AudioContext on first user interaction
const unlockAudio = () => {
  if (isMuted) return;
  initAudio();
  window.removeEventListener('click', unlockAudio);
  window.removeEventListener('touchstart', unlockAudio);
  window.removeEventListener('keydown', unlockAudio);
};

if (typeof window !== 'undefined') {
  window.addEventListener('click', unlockAudio);
  window.addEventListener('touchstart', unlockAudio);
  window.addEventListener('keydown', unlockAudio);
}


export const setMuted = (mute: boolean) => {
  isMuted = mute;
  if (typeof window !== 'undefined') {
    localStorage.setItem('cowordle_muted', String(mute));
  }
};

export const toggleMute = () => {
  isMuted = !isMuted;
  if (typeof window !== 'undefined') {
    localStorage.setItem('cowordle_muted', String(isMuted));
  }
  return isMuted;
};

export const getMuted = () => isMuted;

const playTone = (frequency: number, type: OscillatorType, duration: number, vol = 0.1) => {
  if (isMuted) return;
  initAudio();
  if (!audioCtx) return;

  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);

  gainNode.gain.setValueAtTime(vol, audioCtx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.start();
  oscillator.stop(audioCtx.currentTime + duration);
};

export const playPopSound = () => {
  playTone(800, 'sine', 0.1, 0.05);
};

export const playFlipSound = () => {
  playTone(400, 'triangle', 0.1, 0.05);
};

export const playShakeSound = () => {
  if (isMuted) return;
  initAudio();
  if (!audioCtx) return;
  
  // A low frequency buzz for error
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(100, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.2);
  
  gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
  
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  
  osc.start();
  osc.stop(audioCtx.currentTime + 0.2);
};

export const playWinSound = () => {
  if (isMuted) return;
  // Simple arpeggio
  setTimeout(() => playTone(523.25, 'sine', 0.2, 0.1), 0); // C5
  setTimeout(() => playTone(659.25, 'sine', 0.2, 0.1), 100); // E5
  setTimeout(() => playTone(783.99, 'sine', 0.2, 0.1), 200); // G5
  setTimeout(() => playTone(1046.50, 'sine', 0.4, 0.1), 300); // C6
};

export const playTickSound = () => {
  if (isMuted) return;
  initAudio();
  if (!audioCtx) return;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'square';
  osc.frequency.setValueAtTime(800, audioCtx.currentTime);
  
  gain.gain.setValueAtTime(0.02, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start();
  osc.stop(audioCtx.currentTime + 0.05);
};

export const playDingSound = () => {
  if (isMuted) return;
  initAudio();
  if (!audioCtx) return;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, audioCtx.currentTime); // A5
  osc.frequency.exponentialRampToValueAtTime(1760, audioCtx.currentTime + 0.1); // A6
  
  gain.gain.setValueAtTime(0, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.3, audioCtx.currentTime + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start();
  osc.stop(audioCtx.currentTime + 0.3);
};
