import { useQuery } from '@tanstack/react-query';

export interface DiagnosticConfig {
  selectedTests: string[];
  diagnosticMode: 'manual' | 'app';
}

// Fallback par défaut si l'API échoue
const DEFAULT_CONFIG: DiagnosticConfig = {
  selectedTests: [
    "battery", "usb", "network", "wifi", "microphone", 
    "speaker", "touchscreen", "display", "cameras", "biometric"
  ],
  diagnosticMode: 'manual'
};

export function useDiagnosticConfig() {
  return useQuery<DiagnosticConfig>({
    queryKey: ['/api/admin/test-configuration'],
    enabled: true,
    retry: 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
    select: (data) => {
      // Mapper testIds vers selectedTests si nécessaire et ajouter fallbacks
      if (!data) return DEFAULT_CONFIG;
      
      return {
        selectedTests: data.selectedTests || DEFAULT_CONFIG.selectedTests,
        diagnosticMode: data.diagnosticMode || DEFAULT_CONFIG.diagnosticMode
      };
    },
    placeholderData: DEFAULT_CONFIG // Données immédiates pendant le chargement
  });
}