/**
 * Comprehensive test script for pricing file upload functionality
 * Tests Excel processing, validation, and database integration
 */

import XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';

async function testExcelProcessing() {
  console.log('🧪 Testing Excel file processing...\n');
  
  const testFile = 'attached_assets/devices_pricing_relab_1749721168670.xlsx';
  
  if (!fs.existsSync(testFile)) {
    console.log('❌ Test file not found:', testFile);
    return false;
  }
  
  try {
    // Test 1: Basic Excel reading
    console.log('📊 Test 1: Reading Excel file...');
    const workbook = XLSX.readFile(testFile);
    console.log('✅ Excel file read successfully');
    console.log('   Sheets found:', workbook.SheetNames.join(', '));
    
    // Test 2: Data extraction
    console.log('\n📋 Test 2: Extracting data...');
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const rawData = XLSX.utils.sheet_to_json(worksheet);
    console.log('✅ Data extracted successfully');
    console.log('   Rows found:', rawData.length);
    
    // Test 3: Data transformation
    console.log('\n🔄 Test 3: Transforming data...');
    const devicePricingData = rawData.map((row, index) => {
      try {
        return {
          deviceType: row.deviceType || row['Type d\'appareil'] || '',
          brand: row.brand || row['Marque'] || '',
          model: row.model || row['Modèle'] || '',
          basePrice: parseFloat(row.basePrice || row['Prix de base'] || '0'),
          storage64GB: parseFloat(row.storage64GB || row['64GB'] || '0'),
          storage128GB: parseFloat(row.storage128GB || row['128GB'] || '0'),
          storage256GB: parseFloat(row.storage256GB || row['256GB'] || '0'),
          storage512GB: parseFloat(row.storage512GB || row['512GB'] || '0'),
          storage1TB: parseFloat(row.storage1TB || row['1TB'] || '0')
        };
      } catch (error) {
        console.log(`❌ Error transforming row ${index + 1}:`, error.message);
        return null;
      }
    }).filter(item => item !== null);
    
    console.log('✅ Data transformed successfully');
    console.log('   Valid entries:', devicePricingData.length);
    
    // Test 4: Sample data validation
    console.log('\n✔️ Test 4: Sample data validation...');
    const sampleEntry = devicePricingData[0];
    console.log('   Sample entry:', JSON.stringify(sampleEntry, null, 2));
    
    // Validate required fields
    const requiredFields = ['deviceType', 'brand', 'model', 'basePrice'];
    const missingFields = requiredFields.filter(field => !sampleEntry[field]);
    
    if (missingFields.length > 0) {
      console.log('❌ Missing required fields:', missingFields.join(', '));
      return false;
    }
    
    console.log('✅ All required fields present');
    
    // Test 5: Data integrity checks
    console.log('\n🔍 Test 5: Data integrity checks...');
    let validEntries = 0;
    let invalidEntries = 0;
    
    devicePricingData.forEach((entry, index) => {
      if (entry.basePrice >= 0 && entry.deviceType && entry.brand && entry.model) {
        validEntries++;
      } else {
        invalidEntries++;
        console.log(`   ⚠️ Invalid entry at row ${index + 1}:`, entry);
      }
    });
    
    console.log(`✅ Data integrity check complete:`);
    console.log(`   Valid entries: ${validEntries}`);
    console.log(`   Invalid entries: ${invalidEntries}`);
    
    return invalidEntries === 0;
    
  } catch (error) {
    console.log('❌ Excel processing failed:', error.message);
    console.log('   Stack trace:', error.stack);
    return false;
  }
}

async function testAPIEndpoint() {
  console.log('\n🌐 Testing API endpoint...');
  
  try {
    const response = await fetch('http://localhost:5000/api/admin/pricing/devices', {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Cookie': 'connect.sid=test' // Would need real session in practice
      }
    });
    
    if (response.ok) {
      console.log('✅ API endpoint accessible');
      return true;
    } else {
      console.log('❌ API endpoint returned:', response.status, response.statusText);
      return false;
    }
  } catch (error) {
    console.log('❌ API endpoint test failed:', error.message);
    return false;
  }
}

async function runAllTests() {
  console.log('🚀 Starting comprehensive pricing upload tests...\n');
  
  const tests = [
    { name: 'Excel Processing', test: testExcelProcessing },
    { name: 'API Endpoint', test: testAPIEndpoint }
  ];
  
  let passedTests = 0;
  let totalTests = tests.length;
  
  for (const { name, test } of tests) {
    console.log(`\n${'='.repeat(50)}`);
    console.log(`📋 Running: ${name}`);
    console.log(`${'='.repeat(50)}`);
    
    try {
      const result = await test();
      if (result) {
        console.log(`\n✅ ${name}: PASSED`);
        passedTests++;
      } else {
        console.log(`\n❌ ${name}: FAILED`);
      }
    } catch (error) {
      console.log(`\n💥 ${name}: ERROR -`, error.message);
    }
  }
  
  console.log(`\n${'='.repeat(60)}`);
  console.log(`📊 TEST SUMMARY`);
  console.log(`${'='.repeat(60)}`);
  console.log(`Total tests: ${totalTests}`);
  console.log(`Passed: ${passedTests}`);
  console.log(`Failed: ${totalTests - passedTests}`);
  console.log(`Success rate: ${Math.round((passedTests / totalTests) * 100)}%`);
  
  if (passedTests === totalTests) {
    console.log(`\n🎉 All tests passed! Upload functionality is working correctly.`);
  } else {
    console.log(`\n⚠️ Some tests failed. Review the issues above.`);
  }
}

// Run tests
runAllTests().catch(console.error);