/**
 * Module spécialisé dans la gestion des problèmes de caméra persistants sur Chrome
 * 
 * Ce fichier contient des solutions extrêmes pour résoudre le problème où
 * Chrome maintient la caméra active même après un appel stop() standard.
 */

// Flag global pour suivre l'état de modification de l'API MediaDevices
let mediaDevicesPatched = false;

// Fonction singleton pour patcher l'API MediaDevices une seule fois
export function patchMediaDevicesAPI() {
  if (mediaDevicesPatched) return;
  mediaDevicesPatched = true;

  console.log('[CHROME-CAMERA-FIX] Patching MediaDevices API');

  // 1. Sauvegarder la méthode originale
  const originalGetUserMedia = navigator.mediaDevices.getUserMedia;
  
  // Liste des streams actifs pour le suivi et la gestion
  const activeStreams: MediaStream[] = [];

  // 2. Remplacer par une version custom qui trace tous les streams
  navigator.mediaDevices.getUserMedia = async function(...args) {
    console.log('[CHROME-CAMERA-FIX] getUserMedia intercepted with args:', JSON.stringify(args));
    
    try {
      // Appeler la méthode d'origine
      const stream = await originalGetUserMedia.apply(this, args);
      
      // Enregistrer ce stream pour le nettoyage ultérieur
      activeStreams.push(stream);
      
      console.log(`[CHROME-CAMERA-FIX] New stream created, ID: ${stream.id}, total active: ${activeStreams.length}`);
      
      // Intercepter automatiquement la méthode getVideoTracks pour ajouter un nettoyage
      const originalGetVideoTracks = stream.getVideoTracks;
      stream.getVideoTracks = function() {
        const tracks = originalGetVideoTracks.apply(this);
        console.log(`[CHROME-CAMERA-FIX] getVideoTracks called, got ${tracks.length} tracks`);
        return tracks;
      };
      
      return stream;
    } catch (err) {
      console.error('[CHROME-CAMERA-FIX] getUserMedia error:', err);
      throw err;
    }
  };

  // 3. Ajouter une méthode spéciale pour forcer l'arrêt et le nettoyage
  (window as any).forceStopAllMediaTracks = function() {
    console.log(`[CHROME-CAMERA-FIX] forceStopAllMediaTracks called, stopping ${activeStreams.length} streams`);
    
    // Arrêter toutes les pistes de tous les streams enregistrés
    activeStreams.forEach((stream, idx) => {
      try {
        const tracks = stream.getTracks();
        console.log(`[CHROME-CAMERA-FIX] Stream ${idx+1}/${activeStreams.length} has ${tracks.length} tracks`);
        
        tracks.forEach((track, trackIdx) => {
          try {
            console.log(`[CHROME-CAMERA-FIX] Stopping track ${trackIdx+1}/${tracks.length}: ${track.kind} (${track.readyState})`);
            track.enabled = false;
            track.stop();
          } catch (trackErr) {
            console.error(`[CHROME-CAMERA-FIX] Error stopping track:`, trackErr);
          }
        });
      } catch (streamErr) {
        console.error(`[CHROME-CAMERA-FIX] Error accessing stream tracks:`, streamErr);
      }
    });

    // Vider le tableau des streams actifs
    activeStreams.length = 0;
    
    // Réinitialiser tous les éléments vidéo du DOM
    document.querySelectorAll('video').forEach((videoElement, idx) => {
      try {
        videoElement.srcObject = null;
        videoElement.src = "";
        videoElement.load();
        console.log(`[CHROME-CAMERA-FIX] Reset video element ${idx+1}`);
      } catch (elemErr) {
        console.error(`[CHROME-CAMERA-FIX] Error resetting video element:`, elemErr);
      }
    });
    
    console.log('[CHROME-CAMERA-FIX] All media tracks and streams have been stopped and reset');
    
    // Cycle de GC pseudo-forcé
    try {
      const arr: any[] = [];
      for (let i = 0; i < 10000; i++) {
        arr.push(new Uint8Array(1000));
      }
      console.log('[CHROME-CAMERA-FIX] GC trigger attempted');
    } catch (err) {
      console.error('[CHROME-CAMERA-FIX] GC trigger error:', err);
    }
    
    return true;
  };

  // 4. Ajouter un hook au cycle de vie du navigateur
  window.addEventListener('beforeunload', () => {
    if (typeof (window as any).forceStopAllMediaTracks === 'function') {
      (window as any).forceStopAllMediaTracks();
    }
  });

  console.log('[CHROME-CAMERA-FIX] MediaDevices API successfully patched');
}

// Fonction pour forcer l'arrêt de tous les médias
export function forceStopAllMediaDevices() {
  if (typeof (window as any).forceStopAllMediaTracks === 'function') {
    return (window as any).forceStopAllMediaTracks();
  }
  return false;
}