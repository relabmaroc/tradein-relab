/**
 * Utilitaires généraux pour le serveur
 */

/**
 * Génère un nombre entier aléatoire entre min et max (inclus)
 * @param min Valeur minimale
 * @param max Valeur maximale
 * @returns Nombre entier aléatoire
 */
export function getRandomInt(min: number, max: number): number {
  min = Math.ceil(min);
  max = Math.floor(max);
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Retarde l'exécution pour un nombre de millisecondes spécifié
 * @param ms Millisecondes
 * @returns Promise qui se résout après le délai
 */
export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Formate une date en chaîne lisible
 * @param date Date à formater
 * @returns Chaîne formatée
 */
export function formatDate(date: Date): string {
  return date.toLocaleDateString('fr-FR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Tronque une chaîne à une longueur maximale
 * @param str Chaîne à tronquer
 * @param maxLength Longueur maximale
 * @returns Chaîne tronquée
 */
export function truncateString(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength) + '...';
}