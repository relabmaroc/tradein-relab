// Fonction temporaire pour déboguer plus facilement les problèmes de données
export function logData(label: string, data: any) {
  console.log(`[DEBUG] ${label}:`, JSON.stringify(data, null, 2));
}