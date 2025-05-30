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
  
  // Test 3: imei.org check-imei/lost-stolen
  console.log('\n📡 Test avec imei.org (lost-stolen check)...');
  try {
    const response3 = await axios.get(`https://imei.org/check-imei/lost-stolen/${imei}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
      timeout: 15000
    });
    
    const dom3 = new JSDOM(response3.data);
    const document3 = dom3.window.document;
    const pageText3 = document3.body.textContent || '';
    
    console.log(`✅ Réponse reçue d'imei.org (${pageText3.length} caractères)`);
    
    // Rechercher des indicateurs spécifiques
    const hasICloudInfo = pageText3.includes('iCloud') || pageText3.includes('Activation Lock');
    const hasLostStolen = pageText3.includes('Lost') || pageText3.includes('Stolen') || pageText3.includes('Blacklist');
    const hasCleanStatus = pageText3.includes('Clean') || pageText3.includes('Not Lost') || pageText3.includes('Not Stolen');
    
    console.log(`📊 Informations iCloud: ${hasICloudInfo ? 'Oui' : 'Non'}`);
    console.log(`🚫 Statut vol/perdu: ${hasLostStolen ? 'Problématique' : 'Non détecté'}`);
    console.log(`✅ Statut clean: ${hasCleanStatus ? 'Oui' : 'Non'}`);
    
    // Extraire des sections spécifiques si disponibles
    const statusElements = document3.querySelectorAll('.status, .result, .info, .check-result');
    if (statusElements.length > 0) {
      console.log(`📋 Éléments de statut trouvés: ${statusElements.length}`);
      statusElements.forEach((element, index) => {
        const text = element.textContent?.trim();
        if (text && text.length > 0 && text.length < 200) {
          console.log(`   ${index + 1}. ${text}`);
        }
      });
    }
    
    return {
      service: 'imei.org',
      hasICloudInfo,
      hasLostStolen,
      hasCleanStatus,
      statusElements: statusElements.length
    };
    
  } catch (error) {
    console.log(`❌ Erreur avec imei.org: ${error.message}`);
  }
}

testICloudDirect().catch(console.error);