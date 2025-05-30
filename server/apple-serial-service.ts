import axios from 'axios';

interface AppleDeviceInfo {
  activationDate?: string;
  warrantyStatus?: string;
  model?: string;
  color?: string;
  capacity?: string;
  productDescription?: string;
}

/**
 * Service pour récupérer les informations d'un appareil Apple via son numéro de série
 * Utilise l'API officielle Apple Check Coverage
 */
export class AppleSerialService {
  private static readonly APPLE_API_URL = 'https://checkcoverage.apple.com/servicestatus';
  
  /**
   * Récupère les informations d'un appareil Apple par son numéro de série
   * @param serialNumber Le numéro de série de l'appareil
   * @returns Les informations de l'appareil ou null si non trouvé
   */
  static async getDeviceInfo(serialNumber: string): Promise<{ success: boolean; data?: AppleDeviceInfo; error?: string }> {
    try {
      console.log(`[AppleSerial] Vérification du numéro de série: ${serialNumber}`);
      
      if (!serialNumber || serialNumber.length < 8) {
        return {
          success: false,
          error: 'Numéro de série invalide'
        };
      }

      // Première requête pour obtenir le token de session
      const sessionResponse = await axios.get('https://checkcoverage.apple.com', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1'
        },
        timeout: 10000
      });

      // Extraire le token CSRF depuis la page
      const csrfMatch = sessionResponse.data.match(/name="csrf_token" value="([^"]+)"/);
      const csrfToken = csrfMatch ? csrfMatch[1] : '';

      if (!csrfToken) {
        throw new Error('Impossible de récupérer le token CSRF d\'Apple');
      }

      console.log(`[AppleSerial] Token CSRF récupéré: ${csrfToken.substring(0, 10)}...`);

      // Deuxième requête pour obtenir les informations de l'appareil
      const deviceResponse = await axios.post(this.APPLE_API_URL, 
        new URLSearchParams({
          'sn': serialNumber,
          'csrf_token': csrfToken
        }), 
        {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept': 'application/json, text/javascript, */*; q=0.01',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate, br',
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'X-Requested-With': 'XMLHttpRequest',
            'Origin': 'https://checkcoverage.apple.com',
            'Referer': 'https://checkcoverage.apple.com/',
            'Connection': 'keep-alive'
          },
          timeout: 15000
        }
      );

      console.log(`[AppleSerial] Réponse Apple reçue pour ${serialNumber}`);

      const data = deviceResponse.data;
      
      if (data.error) {
        return {
          success: false,
          error: `Erreur Apple: ${data.error}`
        };
      }

      // Extraire les informations utiles
      const deviceInfo: AppleDeviceInfo = {};

      if (data.productDescription) {
        deviceInfo.productDescription = data.productDescription;
      }

      if (data.warrantyStatus) {
        deviceInfo.warrantyStatus = data.warrantyStatus;
      }

      // La date d'activation peut être dans différents champs selon la réponse
      if (data.activationDate) {
        deviceInfo.activationDate = data.activationDate;
      } else if (data.purchaseDate) {
        deviceInfo.activationDate = data.purchaseDate;
      }

      // Extraire la couleur et la capacité depuis la description si disponible
      if (data.productDescription) {
        const description = data.productDescription.toLowerCase();
        
        // Extraction de la couleur
        const colorMatches = description.match(/(space gray|silver|gold|rose gold|product red|blue|green|purple|midnight|starlight|pink|yellow)/i);
        if (colorMatches) {
          deviceInfo.color = colorMatches[1];
        }

        // Extraction de la capacité
        const capacityMatches = description.match(/(\d+)\s?(gb|tb)/i);
        if (capacityMatches) {
          deviceInfo.capacity = `${capacityMatches[1]}${capacityMatches[2].toUpperCase()}`;
        }
      }

      console.log(`[AppleSerial] Informations extraites:`, deviceInfo);

      return {
        success: true,
        data: deviceInfo
      };

    } catch (error) {
      console.error(`[AppleSerial] Erreur lors de la vérification du numéro de série ${serialNumber}:`, error);
      
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          return {
            success: false,
            error: 'Délai d\'attente dépassé lors de la connexion à Apple'
          };
        } else if (error.response?.status === 429) {
          return {
            success: false,
            error: 'Trop de requêtes vers Apple, veuillez réessayer plus tard'
          };
        } else if (error.response?.status === 403) {
          return {
            success: false,
            error: 'Accès refusé par Apple (possiblement bloqué)'
          };
        }
      }

      return {
        success: false,
        error: `Erreur lors de la connexion à Apple: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }

  /**
   * Décode le numéro de série pour obtenir des informations basiques
   * @param serialNumber Le numéro de série
   * @returns Informations décodées du numéro de série
   */
  static decodeSerialNumber(serialNumber: string): { 
    manufactureYear?: number; 
    manufactureWeek?: number; 
    factory?: string; 
    model?: string;
  } {
    if (!serialNumber || serialNumber.length < 10) {
      return {};
    }

    const info: any = {};

    try {
      // Pour les nouveaux numéros de série (10 caractères, depuis 2010)
      if (serialNumber.length === 10) {
        const yearCode = serialNumber.charAt(3);
        const weekCode = serialNumber.charAt(4);
        
        // Décodage de l'année (approximatif)
        const yearMapping: { [key: string]: number } = {
          'C': 2010, 'D': 2011, 'F': 2012, 'G': 2013, 'H': 2014,
          'J': 2015, 'K': 2016, 'L': 2017, 'M': 2018, 'N': 2019,
          'P': 2020, 'Q': 2021, 'R': 2022, 'S': 2023, 'T': 2024, 'V': 2025
        };

        if (yearMapping[yearCode]) {
          info.manufactureYear = yearMapping[yearCode];
        }

        // Code d'usine (3 premiers caractères)
        info.factory = serialNumber.substring(0, 3);
      }

      return info;
    } catch (error) {
      console.error('[AppleSerial] Erreur lors du décodage du numéro de série:', error);
      return {};
    }
  }
}

export const appleSerialService = AppleSerialService;