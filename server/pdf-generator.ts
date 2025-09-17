import PDFDocument from 'pdfkit';
import { TradeIn, BuyerProfile, CustomerInfo } from '@shared/schema';

export async function generateTradeInDocument(tradeIn: TradeIn, userData: any): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      // Create a document
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50
      });
      
      // Buffers for PDF stream
      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        resolve(Buffer.concat(buffers));
      });
      
      // Add document header
      doc.fontSize(25)
         .font('Helvetica-Bold')
         .text('Trade-In Evaluation Document', { align: 'center' });
      
      doc.moveDown();
      doc.fontSize(12)
         .text(`Trade-In ID: TI-${String(tradeIn.id).padStart(6, '0')}`, { align: 'center' });
      doc.text(`Date: ${new Date().toLocaleDateString()}`, { align: 'center' });
      
      doc.moveDown(2);
      
      // Add user information
      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text('Customer Information');
      
      doc.fontSize(12)
         .font('Helvetica')
         .text(`Name: ${userData.username}`);
      
      if (userData.email) {
        doc.text(`Email: ${userData.email}`);
      }
      
      if (userData.phone) {
        doc.text(`Phone: ${userData.phone}`);
      }
      
      doc.moveDown(2);
      
      // Add device information
      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text('Device Information');
      
      doc.fontSize(12)
         .font('Helvetica')
         .text(`Device Type: ${tradeIn.deviceType}`);
      
      doc.text(`Model: ${tradeIn.deviceModel}`);
      
      if (tradeIn.serialNumber) {
        doc.text(`Serial Number: ${tradeIn.serialNumber}`);
      }
      
      // Add OCR results if available
      if (tradeIn.ocrResults && typeof tradeIn.ocrResults === 'object') {
        doc.moveDown();
        doc.fontSize(12)
           .font('Helvetica-Bold')
           .text('Specifications:');
        
        const specs = (tradeIn.ocrResults as any).specifications;
        if (specs && typeof specs === 'object') {
          Object.entries(specs).forEach(([key, value]) => {
            doc.fontSize(12)
               .font('Helvetica')
               .text(`${key}: ${value}`);
          });
        }
      }
      
      doc.moveDown(2);
      
      // Add feature checklist if available
      if (tradeIn.featureChecklist) {
        doc.fontSize(14)
           .font('Helvetica-Bold')
           .text('Feature Verification');
        
        doc.moveDown();
        
        // Convert JSON to readable format
        Object.entries(tradeIn.featureChecklist).forEach(([feature, verified]) => {
          const featureLabel = feature
            .split('-')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
          
          doc.fontSize(12)
             .font('Helvetica')
             .text(`${featureLabel}: ${verified ? '✓ Verified' : '✗ Not Verified'}`);
        });
      }
      
      doc.moveDown(2);
      
      // Add trade-in value
      doc.fontSize(16)
         .font('Helvetica-Bold')
         .text('Trade-In Value', { align: 'center' });
      
      doc.fontSize(20)
         .text(`$${tradeIn.evaluationValue?.toFixed(2)}`, { align: 'center' });
      
      doc.moveDown(2);
      
      // Add terms and conditions
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .text('Terms and Conditions:');
      
      doc.fontSize(10)
         .font('Helvetica')
         .text('1. This trade-in value is valid for 7 days from the date of this document.');
      
      doc.text('2. The device must be in the condition described during the evaluation process.');
      
      doc.text('3. The final trade-in value may be adjusted if the actual device condition differs from what was reported.');
      
      doc.text('4. By accepting this trade-in offer, you confirm that you are the legal owner of the device and have removed all personal data.');
      
      // Add signature area
      doc.moveDown(4);
      
      if (tradeIn.signature) {
        // Si la signature électronique existe, l'ajouter au document
        doc.fontSize(10)
          .text('Customer Signature:', { align: 'left' });
        
        // Convertir la signature base64 en image
        // Supprimer le préfixe data:image/png;base64, si présent
        const signatureData = tradeIn.signature.split(',')[1] || tradeIn.signature;
        
        // Dessiner l'image de la signature
        doc.image(Buffer.from(signatureData, 'base64'), {
          fit: [200, 100],
          align: 'left'
        });
        
        doc.text(`Date: ${new Date().toLocaleDateString()}`, { align: 'left' });
      } else {
        // Si pas de signature électronique, afficher une ligne pour signature manuelle
        doc.fontSize(10)
          .text('Customer Signature: _______________________________', { align: 'left' });
        
        doc.text('Date: _________________', { align: 'left' });
      }
      
      doc.moveDown();
      
      doc.text('Trade-In Specialist Signature: _______________________________', { align: 'left' });
      
      doc.text('Date: _________________', { align: 'left' });
      
      // Add footer
      doc.fontSize(10)
         .text('Trade-In Evaluation Platform', {
           align: 'center',
           y: doc.page.height - 50
         });
      
      // Finalize the PDF and end the stream
      doc.end();
      
    } catch (error) {
      reject(error);
    }
  });
}

export async function generateContractDocument(
  tradeIn: TradeIn, 
  buyerProfile: BuyerProfile, 
  customerInfo: CustomerInfo
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      // Create a document
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50
      });
      
      // Buffers for PDF stream
      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        resolve(Buffer.concat(buffers));
      });
      
      // Document header
      doc.fontSize(18)
         .font('Helvetica-Bold')
         .text('CONTRAT DE VENTE D\'APPAREILS ÉLECTRONIQUES D\'OCCASION', { align: 'center' });
      
      doc.moveDown(2);
      
      // Contract number and date
      const contractNumber = `CNT-${String(tradeIn.id).padStart(6, '0')}`;
      const contractDate = new Date().toLocaleDateString('fr-FR');
      
      doc.fontSize(12)
         .font('Helvetica')
         .text(`Contrat N° : ${contractNumber}`, { align: 'left' });
      doc.text(`Date : ${contractDate}`, { align: 'left' });
      
      doc.moveDown(2);
      
      // Parties section
      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text('Entre les soussignés :');
      
      doc.moveDown();
      
      // Vendeur (Seller - Customer)
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .text('LE VENDEUR :');
      
      doc.fontSize(11)
         .font('Helvetica')
         .text(`Nom et Prénom : ${customerInfo.firstName} ${customerInfo.lastName}`);
      doc.text(`N° CIN : ${customerInfo.idNumber}`);
      doc.text(`Adresse : ${customerInfo.address.line1}`);
      if (customerInfo.address.line2) {
        doc.text(`          ${customerInfo.address.line2}`);
      }
      doc.text(`          ${customerInfo.address.postalCode} ${customerInfo.address.city}`);
      doc.text(`          ${customerInfo.address.country}`);
      
      doc.moveDown();
      
      // Acquéreur (Buyer - Company)
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .text('L\'ACQUÉREUR :');
      
      doc.fontSize(11)
         .font('Helvetica')
         .text(`Raison sociale : ${buyerProfile.companyName}`);
      doc.text(`ICE : ${buyerProfile.ice}`);
      doc.text(`Adresse : ${buyerProfile.address.line1}`);
      if (buyerProfile.address.line2) {
        doc.text(`          ${buyerProfile.address.line2}`);
      }
      doc.text(`          ${buyerProfile.address.postalCode} ${buyerProfile.address.city}`);
      doc.text(`          ${buyerProfile.address.country}`);
      
      doc.moveDown(2);
      
      // Article 1 - Objet
      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text('Article 1 : Objet du contrat');
      
      doc.fontSize(11)
         .font('Helvetica')
         .text('Le vendeur cède à l\'acquéreur l\'appareil électronique suivant :');
      
      doc.moveDown();
      doc.text(`• Type d'appareil : ${tradeIn.deviceType}`);
      doc.text(`• Modèle : ${tradeIn.deviceModel}`);
      if (tradeIn.serialNumber) {
        doc.text(`• Numéro de série/IMEI : ${tradeIn.serialNumber}`);
      }
      
      // Add OCR specifications if available
      if (tradeIn.ocrResults && typeof tradeIn.ocrResults === 'object') {
        const specs = (tradeIn.ocrResults as any).specifications;
        if (specs && typeof specs === 'object') {
          if (specs.storage) {
            doc.text(`• Capacité : ${specs.storage}`);
          }
          if (specs.color) {
            doc.text(`• Couleur : ${specs.color}`);
          }
        }
      }
      
      doc.moveDown(2);
      
      // Article 2 - Prix
      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text('Article 2 : Prix');
      
      doc.fontSize(11)
         .font('Helvetica')
         .text(`Le prix de vente de l'appareil est fixé à : ${tradeIn.evaluationValue?.toFixed(2)} DH (${numberToWords(tradeIn.evaluationValue || 0)} dirhams)`);
      doc.text(`Date de fixation du prix : ${contractDate}`);
      
      doc.moveDown(2);
      
      // Article 3 - Conditions de vente
      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text('Article 3 : Conditions de vente');
      
      doc.fontSize(11)
         .font('Helvetica')
         .text('Le vendeur déclare que le produit n\'est pas un bien volé, ou perdu par un tiers. Il lui en revient donc la responsabilité de ce dernier. La signature du bon de cession de votre ancien appareil entraîne le transfert de propriété du produit au bénéfice du recycleur. Ce transfert est définitif et le produit repris ne pourra être rendu.');
      
      doc.moveDown();
      doc.text('Refurb Tech décline toute responsabilité en cas de perte de données qui n\'auraient pas été sauvegardées sur un autre support que l\'appareil objet de la reprise.');
      
      doc.moveDown();
      doc.text('Le vendeur certifie l\'exactitude des informations ci-dessus.');
      
      doc.moveDown(3);
      
      // Signatures section
      const signatureY = doc.y;
      
      // Vendeur signature
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .text('Signature du Vendeur :', 50, signatureY);
      
      // Acquéreur signature
      doc.text('Signature de l\'Acquéreur :', 300, signatureY);
      
      doc.moveDown(3);
      
      // If customer signature exists, add it
      if (tradeIn.signature) {
        try {
          const signatureData = tradeIn.signature.split(',')[1] || tradeIn.signature;
          doc.image(Buffer.from(signatureData, 'base64'), 50, doc.y, {
            fit: [150, 60]
          });
        } catch (error) {
          console.error('Error adding signature to contract:', error);
          // Continue without signature if there's an error
        }
      }
      
      // Date lines
      const dateY = doc.y + 70;
      doc.fontSize(10)
         .font('Helvetica')
         .text(`Date : ${contractDate}`, 50, dateY);
      doc.text(`Date : ${contractDate}`, 300, dateY);
      
      // Footer
      doc.fontSize(8)
         .text('Ce contrat est généré automatiquement par la plateforme Trade-In', {
           align: 'center',
           y: doc.page.height - 50
         });
      
      // Finalize the PDF and end the stream
      doc.end();
      
    } catch (error) {
      reject(error);
    }
  });
}

// Helper function to convert numbers to words (simplified French version)
function numberToWords(num: number): string {
  if (num === 0) return 'zéro';
  
  const ones = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'];
  const teens = ['dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  const tens = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante-dix', 'quatre-vingts', 'quatre-vingt-dix'];
  const hundreds = ['', 'cent', 'deux cents', 'trois cents', 'quatre cents', 'cinq cents', 'six cents', 'sept cents', 'huit cents', 'neuf cents'];
  
  const integerPart = Math.floor(num);
  
  if (integerPart < 10) {
    return ones[integerPart];
  } else if (integerPart < 20) {
    return teens[integerPart - 10];
  } else if (integerPart < 100) {
    const tensDigit = Math.floor(integerPart / 10);
    const onesDigit = integerPart % 10;
    return tens[tensDigit] + (onesDigit > 0 ? '-' + ones[onesDigit] : '');
  } else if (integerPart < 1000) {
    const hundredsDigit = Math.floor(integerPart / 100);
    const remainder = integerPart % 100;
    let result = hundreds[hundredsDigit];
    if (remainder > 0) {
      result += ' ' + numberToWords(remainder);
    }
    return result;
  }
  
  // For larger numbers, just return the number as string
  return integerPart.toString();
}
