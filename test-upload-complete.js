/**
 * Test complet de l'upload de fichiers avec authentification
 */
import fs from 'fs';
import FormData from 'form-data';
import axios from 'axios';

const BASE_URL = 'http://localhost:5000';

async function testCompleteUpload() {
  try {
    console.log('🔐 Étape 1: Authentification');
    
    // Login first
    const loginResponse = await axios.post(`${BASE_URL}/api/auth/login`, {
      username: 'admin',
      password: 'admin123'
    });
    
    console.log('✅ Connexion réussie');
    
    // Extract session cookie
    const cookies = loginResponse.headers['set-cookie'];
    const sessionCookie = cookies ? cookies.find(cookie => cookie.startsWith('connect.sid')) : null;
    
    if (!sessionCookie) {
      throw new Error('Session cookie not found');
    }
    
    console.log('🍪 Cookie de session récupéré');
    
    // Test device pricing upload
    console.log('\n📤 Étape 2: Test upload prix des appareils');
    
    const form = new FormData();
    
    // Create test Excel data
    const testData = `Type d'appareil,Marque,Modèle,Stockage,Prix de base
iPhone,Apple,iPhone 14,128GB,700
iPhone,Apple,iPhone 14,256GB,800`;
    
    // Save as CSV for testing
    fs.writeFileSync('test-devices.csv', testData);
    form.append('file', fs.createReadStream('test-devices.csv'));
    
    const uploadResponse = await axios.post(
      `${BASE_URL}/api/admin/pricing/devices/upload`,
      form,
      {
        headers: {
          ...form.getHeaders(),
          'Cookie': sessionCookie
        }
      }
    );
    
    console.log('✅ Upload réussi:', uploadResponse.data);
    
    // Clean up
    fs.unlinkSync('test-devices.csv');
    
    console.log('\n🎉 Test complet réussi!');
    
  } catch (error) {
    console.error('❌ Erreur lors du test:', error.response?.data || error.message);
  }
}

// Run test
testCompleteUpload();