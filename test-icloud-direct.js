import axios from 'axios';
import { JSDOM } from 'jsdom';

// Test direct du service iCloud avec l'IMEI fourni
async function testICloudDirect() {
  const imei = '350852697991875';
  console.log(`🔍 Test direct du statut iCloud pour IMEI: ${imei}`);
  
  // Test 1: iUnlocker.com
  try {
    console.log('\n📡 Test avec iUnlocker.com...');
    const response = await axios.get(`https://www.iunlocker.com/en/icloud-check/${imei}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      timeout: 15000
    });

    const dom = new JSDOM(response.data);
    const document = dom.window.document;
    const pageText = document.body.textContent || '';
    
    console.log('✅ Réponse reçue d\'iUnlocker');
    
    // Rechercher les indicateurs de statut
    const icloudOn = pageText.includes('iCloud Lock') && 
                    (pageText.includes(': ON') || pageText.includes('ON') || 
                     pageText.includes('Locked') || pageText.includes('Enabled'));
    
    const temporaryUnavailable = pageText.includes('Temporary unavailable') || 
                                 pageText.includes('Premium') || 
                                 pageText.includes('paid service');
    
    console.log(`📊 iCloud Lock détecté: ${icloudOn ? 'ON (Verrouillé)' : 'OFF (Libre)'}`);
    console.log(`💰 Service payant requis: ${temporaryUnavailable ? 'Oui' : 'Non'}`);
    
    // Extraire les informations visibles
    if (pageText.includes('IPHONE')) {
      const modelMatch = pageText.match(/IPHONE\s+\d+[^\n]*/i);
      if (modelMatch) console.log(`📱 Modèle détecté: ${modelMatch[0]}`);
    }
    
    return {
      service: 'iunlocker.com',
      isLocked: icloudOn,
      needsPremium: temporaryUnavailable,
      rawPageLength: pageText.length
    };
    
  } catch (error) {
    console.log(`❌ Erreur avec iUnlocker: ${error.message}`);
  }
  
  // Test 2: imeidata.net comme alternative
  try {
    console.log('\n📡 Test avec imeidata.net...');
    const response2 = await axios.get(`https://imeidata.net/check/${imei}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
      timeout: 15000
    });

    const dom2 = new JSDOM(response2.data);
    const document2 = dom2.window.document;
    
    const icloudStatus = document2.querySelector('.icloud-status')?.textContent?.trim();
    const findMyStatus = document2.querySelector('.findmy-status')?.textContent?.trim();
    const model = document2.querySelector('.device-model')?.textContent?.trim();
    
    console.log(`✅ Réponse reçue d'imeidata.net`);
    console.log(`📊 iCloud Status: ${icloudStatus || 'Non trouvé'}`);
    console.log(`📱 Find My: ${findMyStatus || 'Non trouvé'}`);
    console.log(`📱 Modèle: ${model || 'Non trouvé'}`);
    
    const isLocked = icloudStatus?.toLowerCase().includes('on') || icloudStatus?.toLowerCase().includes('locked');
    console.log(`🔒 Interprétation: ${isLocked ? 'VERROUILLÉ' : 'LIBRE'}`);
    
    return {
      service: 'imeidata.net',
      isLocked: isLocked,
      icloudStatus,
      findMyStatus,
      model
    };
    
  } catch (error) {
    console.log(`❌ Erreur avec imeidata.net: ${error.message}`);
  }
  
  // Test 3: Service direct simple
  console.log('\n📡 Test avec checkimei.com...');
  try {
    const response3 = await axios.get(`https://checkimei.com/check/${imei}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
      timeout: 10000
    });
    
    const pageText3 = response3.data;
    console.log(`✅ Réponse reçue de checkimei.com (${pageText3.length} caractères)`);
    
    // Rechercher des indicateurs de statut iCloud
    const hasICloudInfo = pageText3.includes('iCloud') || pageText3.includes('Activation Lock');
    console.log(`📊 Informations iCloud trouvées: ${hasICloudInfo ? 'Oui' : 'Non'}`);
    
  } catch (error) {
    console.log(`❌ Erreur avec checkimei.com: ${error.message}`);
  }
}

testICloudDirect().catch(console.error);