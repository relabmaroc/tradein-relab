/**
 * Utilitaire pour jouer des effets sonores pendant le scan photo
 */

// Créer un contexte audio
let audioContext: AudioContext | null = null;

// Initialiser le contexte audio (nécessite une interaction utilisateur)
export function initAudioContext() {
  if (audioContext === null) {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      audioContext = new AudioContext();
      console.log("Contexte audio initialisé");
    } catch (e) {
      console.error("L'API Web Audio n'est pas supportée dans ce navigateur", e);
    }
  }
  return audioContext;
}

// Sons de scan
export function playScanSound() {
  if (!audioContext) return;
  
  try {
    // Créer un oscillateur qui va générer un son électronique
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    // Configuration du son
    oscillator.type = 'sine'; // Type d'onde (sine, square, sawtooth, triangle)
    oscillator.frequency.setValueAtTime(880, audioContext.currentTime); // La
    oscillator.frequency.exponentialRampToValueAtTime(220, audioContext.currentTime + 0.2); // Descendre vers La une octave plus bas
    
    // Volume
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
    
    // Connecter et jouer
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.2);
  } catch (e) {
    console.error("Erreur lors de la lecture du son de scan", e);
  }
}

// Son de scan réussi
export function playSuccessSound() {
  if (!audioContext) return;
  
  try {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    // Configuration pour un son 'positif'
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // Do
    oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1); // Mi
    oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2); // Sol
    
    // Volume
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    
    // Connecter et jouer
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.3);
  } catch (e) {
    console.error("Erreur lors de la lecture du son de succès", e);
  }
}

// Son d'erreur
export function playErrorSound() {
  if (!audioContext) return;
  
  try {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    // Configuration pour un son 'négatif'
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(196.00, audioContext.currentTime); // Sol grave
    oscillator.frequency.setValueAtTime(185.00, audioContext.currentTime + 0.1); // Fa# grave (dissonant)
    
    // Volume
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
    
    // Connecter et jouer
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.2);
  } catch (e) {
    console.error("Erreur lors de la lecture du son d'erreur", e);
  }
}

// Son de flash pour la capture photo
export function playShutterSound() {
  if (!audioContext) return;
  
  try {
    // Son d'obturateur photo
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    // Configuration du son
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(2000, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(200, audioContext.currentTime + 0.1);
    
    // Volume
    gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
    
    // Connecter et jouer
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.1);
  } catch (e) {
    console.error("Erreur lors de la lecture du son d'obturateur", e);
  }
}