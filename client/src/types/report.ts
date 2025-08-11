export interface DeviceReport {
  // Informations générales
  model: string;
  color: string | null;
  capacity: string | null;
  salesModel: string | null;
  salesArea: string | null;
  modelNumber: string | null;
  serial: string;
  imei: string | null;
  ios: string;
  activationDate: string | null;
  
  // État de la batterie
  batteryHealth: string;
  batteryCapacity: number; // niveau de batterie actuel (battery life)
  batteryCycles: number;
  batteryStatus: string;
  
  // Stockage
  storageTotal: number;
  storageAvailable: number;
  storageUsed: number;
  storagePercentage: number;
  
  // Statut de sécurité
  securityStatus: {
    iCloudLock: string;
    findMyiPhone: string;
    carrierLock: string;
  };
  
  // Authenticité des composants (Original ou Changé)
  componentAuthenticity: {
    bluetooth: string;
    cellular: string;
    wifi: string;
    serialNumber: string;
    carteMere: string;
    batterie: string;
    cameraArriere: string;
    cameraAvant: string;
    ecran: string;
  };
}