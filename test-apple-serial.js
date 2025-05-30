import { appleSerialService } from './server/apple-serial-service.js';

async function testAppleSerial() {
  console.log('Test du service Apple avec le numéro de série: J7X9V7N7TL');
  
  try {
    const result = await appleSerialService.getDeviceInfo('J7X9V7N7TL');
    console.log('Résultat complet:', JSON.stringify(result, null, 2));
    
    if (result.success && result.data) {
      console.log('\n=== Informations Apple récupérées ===');
      console.log(`Date d'activation: ${result.data.activationDate || 'Non disponible'}`);
      console.log(`Couleur: ${result.data.color || 'Non disponible'}`);
      console.log(`Description: ${result.data.productDescription || 'Non disponible'}`);
      console.log(`Statut garantie: ${result.data.warrantyStatus || 'Non disponible'}`);
      console.log(`Capacité: ${result.data.capacity || 'Non disponible'}`);
    } else {
      console.log(`Erreur: ${result.error}`);
    }
    
    // Test du décodage du numéro de série
    console.log('\n=== Décodage du numéro de série ===');
    const decoded = appleSerialService.decodeSerialNumber('J7X9V7N7TL');
    console.log('Informations décodées:', decoded);
    
  } catch (error) {
    console.error('Erreur lors du test:', error.message);
  }
}

testAppleSerial();