const mongoose = require('mongoose');

/**
 * Schéma pour les photos téléchargées.
 * Ce schéma définit la structure des documents de photo dans MongoDB.
 */
const photoSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    index: true, // Index pour optimiser les recherches par userId
  },
  typePhoto: {
    type: String,
    required: true,
    enum: [
      'ecran_blanc',
      'coque_dos',
      'cote_bas',
      'cote_gauche',
      'cote_droit',
      'cote_haut',
      'audio_etat',
      'connectivite_etat'
    ],
  },
  cheminFichier: {
    type: String,
    required: true,
  },
  dateUpload: {
    type: Date,
    default: Date.now,
  },
  // Stockage des résultats d'analyse
  analyse: {
    isValid: {
      type: Boolean,
      default: false
    },
    resolution: {
      width: Number,
      height: Number,
      valid: Boolean
    },
    sharpness: {
      value: Number,
      valid: Boolean
    },
    brightness: {
      value: Number,
      valid: Boolean
    },
    reflections: {
      percentage: Number,
      valid: Boolean
    },
    subjectCoverage: {
      percentage: Number,
      valid: Boolean
    },
    backgroundClarity: {
      valid: Boolean
    },
    motionBlur: {
      detected: Boolean,
      valid: Boolean
    },
    digitalZoom: {
      detected: Boolean,
      valid: Boolean
    },
    feedback: String
  }
});

// Création d'un index composé pour trouver rapidement toutes les photos par userId et type
photoSchema.index({ userId: 1, typePhoto: 1 });

module.exports = mongoose.model('Photo', photoSchema);