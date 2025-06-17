const XLSX = require('xlsx');

// Créer des données de test avec des conditions extrêmes qui génèrent des baisses de prix importantes
const testData = [
  {
    device_model: 'iPhone 13',
    storage: '128GB', 
    quantity_in_stock: 100,
    resale_price: 450,
    sell_through_rate: '20%',
    days_in_stock: 150
  },
  {
    device_model: 'iPhone 14',
    storage: '256GB',
    quantity_in_stock: 120, 
    resale_price: 620,
    sell_through_rate: '15%',
    days_in_stock: 180
  },
  {
    device_model: 'Samsung Galaxy S22',
    storage: '128GB',
    quantity_in_stock: 200,
    resale_price: 420,
    sell_through_rate: '10%', 
    days_in_stock: 200
  },
  {
    device_model: 'iPhone 15',
    storage: '128GB',
    quantity_in_stock: 80,
    resale_price: 650,
    sell_through_rate: '25%',
    days_in_stock: 120
  },
  {
    device_model: 'Samsung Galaxy S21',
    storage: '256GB',
    quantity_in_stock: 150,
    resale_price: 380,
    sell_through_rate: '18%',
    days_in_stock: 160
  }
];

// Créer un nouveau workbook
const wb = XLSX.utils.book_new();
const ws = XLSX.utils.json_to_sheet(testData);

// Ajouter la feuille au workbook
XLSX.utils.book_append_sheet(wb, ws, 'Market Data');

// Sauvegarder le fichier
XLSX.writeFile(wb, 'test-extreme-penalties.xlsx');

console.log('Fichier Excel créé avec succès: test-extreme-penalties.xlsx');
console.log('Données avec conditions extrêmes pour générer de vraies baisses de prix:');
testData.forEach(item => {
  console.log(`- ${item.device_model} ${item.storage}: ${item.quantity_in_stock} unités, taux ${item.sell_through_rate}, ${item.days_in_stock} jours`);
});