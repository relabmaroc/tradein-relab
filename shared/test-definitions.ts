export interface TestDefinition {
  id: string;
  name: string;
  description: string;
  iconName: string;
  category: "hardware" | "connectivity" | "multimedia" | "sensors";
  defaultEnabled: boolean;
}

export interface TestCategory {
  id: string;
  name: string;
  iconName: string;
}

// Définition centralisée des tests fonctionnels disponibles
export const availableTests: TestDefinition[] = [
  {
    id: "battery",
    name: "Batterie",
    description: "État de la batterie, niveau, tenue et cycles de charge",
    iconName: "Battery",
    category: "hardware",
    defaultEnabled: true,
  },
  {
    id: "usb",
    name: "Port USB / Charge",
    description: "Fonctionnement du port de charge et connexion USB",
    iconName: "Zap",
    category: "connectivity",
    defaultEnabled: true,
  },
  {
    id: "network",
    name: "Réseau mobile",
    description: "Détection SIM et connectivité réseau mobile",
    iconName: "Radio",
    category: "connectivity",
    defaultEnabled: true,
  },
  {
    id: "wifi",
    name: "Wi-Fi et Bluetooth",
    description: "Connectivité sans fil Wi-Fi et Bluetooth",
    iconName: "Wifi",
    category: "connectivity",
    defaultEnabled: true,
  },
  {
    id: "microphone",
    name: "Microphone",
    description: "Qualité d'enregistrement et fonctionnement du microphone",
    iconName: "Mic",
    category: "multimedia",
    defaultEnabled: true,
  },
  {
    id: "speaker",
    name: "Haut-parleur",
    description: "Clarté audio et puissance du haut-parleur",
    iconName: "Volume2",
    category: "multimedia",
    defaultEnabled: true,
  },
  {
    id: "touchscreen",
    name: "Écran tactile",
    description: "Sensibilité et précision de l'écran tactile",
    iconName: "Smartphone",
    category: "hardware",
    defaultEnabled: true,
  },
  {
    id: "display",
    name: "Affichage",
    description: "Pixels défectueux, luminosité et couleurs de l'écran",
    iconName: "Monitor",
    category: "hardware",
    defaultEnabled: true,
  },
  {
    id: "cameras",
    name: "Caméras",
    description: "Fonctionnement des caméras avant et arrière",
    iconName: "Camera",
    category: "multimedia",
    defaultEnabled: true,
  },
  {
    id: "flash",
    name: "Flash LED",
    description: "Intensité et fonctionnement du flash",
    iconName: "Zap",
    category: "hardware",
    defaultEnabled: false,
  },
  {
    id: "rotation",
    name: "Rotation auto",
    description: "Capteur de rotation et fonctionnement du gyroscope",
    iconName: "Gauge",
    category: "sensors",
    defaultEnabled: false,
  },
  {
    id: "gps",
    name: "GPS",
    description: "Précision et rapidité de la localisation GPS",
    iconName: "MapPin",
    category: "sensors",
    defaultEnabled: false,
  },
  {
    id: "proximity",
    name: "Capteur de proximité",
    description: "Extinction de l'écran lors des appels",
    iconName: "Gauge",
    category: "sensors",
    defaultEnabled: false,
  },
  {
    id: "vibration",
    name: "Vibration",
    description: "Intensité et fonctionnement du moteur de vibration",
    iconName: "Vibrate",
    category: "hardware",
    defaultEnabled: false,
  },
  {
    id: "glass-check",
    name: "Check vitre si décollé",
    description: "Vérification visuelle et tactile de l'adhérence de la vitre d'écran",
    iconName: "Shield",
    category: "hardware",
    defaultEnabled: false,
  },
  {
    id: "speaker-holes",
    name: "Check haut parleurs si troués",
    description: "Inspection des grilles de haut-parleurs pour détecter les perforations",
    iconName: "Speaker",
    category: "hardware",
    defaultEnabled: false,
  },
  {
    id: "camera-dust",
    name: "Check poussière caméra",
    description: "Vérification de la présence de poussière sur les lentilles des caméras",
    iconName: "Eye",
    category: "hardware",
    defaultEnabled: false,
  },
  {
    id: "screws-check",
    name: "Check des vis",
    description: "Inspection de l'état et de la présence de toutes les vis apparentes",
    iconName: "Wrench",
    category: "hardware",
    defaultEnabled: false,
  },
];

// Grouper les tests par catégorie
export const testCategories: TestCategory[] = [
  { id: "hardware", name: "Matériel", iconName: "Smartphone" },
  { id: "connectivity", name: "Connectivité", iconName: "Wifi" },
  { id: "multimedia", name: "Multimédia", iconName: "Camera" },
  { id: "sensors", name: "Capteurs", iconName: "Gauge" },
];