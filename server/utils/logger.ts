/**
 * Module de journalisation pour l'application
 * Fournit des fonctions de log formatées et catégorisées
 */

// Interface pour le logger
interface Logger {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
  debug: (message: string) => void;
}

/**
 * Crée un logger formaté pour un module spécifique
 * @param module Nom du module utilisant le logger
 * @returns Objet logger avec méthodes info, warn, error, debug
 */
export function createLogger(module: string): Logger {
  return {
    info: (message: string) => {
      console.log(`[${new Date().toISOString()}] [INFO] [${module}] ${message}`);
    },
    warn: (message: string) => {
      console.warn(`[${new Date().toISOString()}] [WARN] [${module}] ${message}`);
    },
    error: (message: string) => {
      console.error(`[${new Date().toISOString()}] [ERROR] [${module}] ${message}`);
    },
    debug: (message: string) => {
      if (process.env.NODE_ENV === 'development') {
        console.debug(`[${new Date().toISOString()}] [DEBUG] [${module}] ${message}`);
      }
    }
  };
}

// Logger par défaut pour l'application
export const logger = createLogger('app');