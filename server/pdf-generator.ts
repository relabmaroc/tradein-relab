import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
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
        doc.image(Buffer.from(signatureData, 'base64'), 50, doc.y, {
          fit: [200, 100]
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
         .text('Trade-In Evaluation Platform', 50, doc.page.height - 50, {
           width: doc.page.width - 100,
           align: 'center'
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
  customerInfo: CustomerInfo,
  options?: { currency?: string; contractUrl?: string }
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      // Extract options with defaults
      const currency = tradeIn.currency || options?.currency || 'MAD';
      const contractUrl = options?.contractUrl;
      
      // Color palette from website
      const colors = {
        primary: '#3B82F6',      // Blue primary
        secondary: '#F1F5F9',    // Light gray
        accent: '#EBF2FF',       // Very light blue
        text: '#1E293B',         // Dark gray text
        border: '#E2E8F0',       // Border gray
        white: '#FFFFFF'
      };
      
      // Currency formatting helpers
      const formatCurrency = (amount: number) => {
        if (currency === 'EUR') {
          return new Intl.NumberFormat('fr-FR', { 
            style: 'currency', 
            currency: 'EUR' 
          }).format(amount);
        } else {
          return `${amount.toFixed(2)} DH`;
        }
      };
      
      const getCurrencyWord = () => {
        return currency === 'EUR' ? 'euros' : 'dirhams';
      };
      
      // Helper function to draw rounded rectangles with color backgrounds
      const drawColoredBox = (x: number, y: number, width: number, height: number, color: string, radius = 5) => {
        doc.save();
        doc.fillColor(color);
        doc.roundedRect(x, y, width, height, radius);
        doc.fill();
        doc.restore();
      };
      
      // Create a document with optimized margins
      const doc = new PDFDocument({
        size: 'A4',
        margin: 25
      });
      
      // Buffers for PDF stream
      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        resolve(Buffer.concat(buffers));
      });
      
      // Modern header with blue background
      const headerHeight = 60;
      drawColoredBox(0, 0, doc.page.width, headerHeight, colors.primary);
      
      doc.fillColor(colors.white)
         .fontSize(16)
         .font('Helvetica-Bold')
         .text('CONTRAT DE VENTE', 50, 20, { align: 'center' });
      
      doc.fontSize(12)
         .font('Helvetica')
         .text('Appareils Électroniques d\'Occasion', 50, 38, { align: 'center' });
      
      // Reset text color and move down
      doc.fillColor(colors.text);
      doc.y = headerHeight + 15;
      
      // Contract info box
      const contractNumber = `CNT-${String(tradeIn.id).padStart(6, '0')}`;
      const contractDate = new Date().toLocaleDateString('fr-FR');
      const infoBoxY = doc.y;
      
      drawColoredBox(25, infoBoxY, doc.page.width - 50, 35, colors.accent);
      
      doc.fontSize(11)
         .font('Helvetica-Bold')
         .text(`Contrat N° : ${contractNumber}`, 35, infoBoxY + 8);
      doc.fontSize(11)
         .font('Helvetica')
         .text(`Date : ${contractDate}`, 35, infoBoxY + 22);
      
      doc.y = infoBoxY + 50;
      
      // Parties section with modern styling
      doc.fontSize(13)
         .font('Helvetica-Bold')
         .fillColor(colors.primary)
         .text('Entre les soussignés :', { align: 'center' });
      
      doc.fillColor(colors.text);
      doc.moveDown();
      
      // Seller and Buyer in two columns with boxes
      const leftCol = 30;
      const rightCol = doc.page.width / 2 + 15;
      const colWidth = doc.page.width / 2 - 45;
      const boxHeight = 85;
      const currentY = doc.y;
      
      // Seller box
      drawColoredBox(leftCol - 5, currentY - 5, colWidth + 10, boxHeight, colors.secondary);
      
      doc.fontSize(11)
         .font('Helvetica-Bold')
         .fillColor(colors.primary)
         .text('LE VENDEUR', leftCol, currentY, { width: colWidth });
      
      doc.fontSize(9)
         .font('Helvetica')
         .fillColor(colors.text)
         .text(`${customerInfo?.firstName || 'N/A'} ${customerInfo?.lastName || ''}`, leftCol, currentY + 15, { width: colWidth })
         .text(`CIN: ${customerInfo?.idNumber || 'N/A'}`, leftCol, currentY + 28, { width: colWidth })
         .text(`${customerInfo?.address?.line1 || 'N/A'}`, leftCol, currentY + 41, { width: colWidth });
      
      let yOffset = 54;
      if (customerInfo?.address?.line2) {
        doc.text(`${customerInfo.address.line2}`, leftCol, currentY + yOffset, { width: colWidth });
        yOffset += 13;
      }
      doc.text(`${customerInfo?.address?.postalCode || ''} ${customerInfo?.address?.city || ''}`, leftCol, currentY + yOffset, { width: colWidth });
      yOffset += 13;
      const customerInfoAny = customerInfo as any;
      if (customerInfoAny?.phone) {
        doc.text(`Tél : ${customerInfoAny.phone}`, leftCol, currentY + yOffset, { width: colWidth });
      }
      
      // Buyer box
      drawColoredBox(rightCol - 5, currentY - 5, colWidth + 10, boxHeight, colors.secondary);
      
      doc.fontSize(11)
         .font('Helvetica-Bold')
         .fillColor(colors.primary)
         .text('L\'ACQUÉREUR', rightCol, currentY, { width: colWidth });
      
      doc.fontSize(9)
         .font('Helvetica')
         .fillColor(colors.text)
         .text(`${buyerProfile?.companyName || 'N/A'}`, rightCol, currentY + 15, { width: colWidth })
         .text(`ICE: ${buyerProfile?.ice || 'N/A'}`, rightCol, currentY + 28, { width: colWidth })
         .text(`${buyerProfile?.address?.line1 || 'N/A'}`, rightCol, currentY + 41, { width: colWidth });
      
      yOffset = 54;
      if (buyerProfile?.address?.line2) {
        doc.text(`${buyerProfile.address.line2}`, rightCol, currentY + yOffset, { width: colWidth });
        yOffset += 13;
      }
      doc.text(`${buyerProfile?.address?.postalCode || ''} ${buyerProfile?.address?.city || ''}`, rightCol, currentY + yOffset, { width: colWidth });
      
      doc.y = currentY + boxHeight + 15;
      
      // Article 1 - Device Information with styled box
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .fillColor(colors.primary)
         .text('Article 1 : Objet du contrat');
      
      doc.fontSize(10)
         .font('Helvetica')
         .fillColor(colors.text)
         .text('Le vendeur cède à l\'acquéreur l\'appareil électronique suivant :');
      
      doc.moveDown(0.5);
      
      // Device info in styled box
      const deviceBoxY = doc.y;
      const deviceBoxHeight = 45;
      drawColoredBox(25, deviceBoxY, doc.page.width - 50, deviceBoxHeight, colors.accent, 8);
      
      // Add border
      doc.strokeColor(colors.border)
         .lineWidth(1)
         .roundedRect(25, deviceBoxY, doc.page.width - 50, deviceBoxHeight, 8)
         .stroke();
      
      doc.fontSize(10)
         .font('Helvetica-Bold')
         .fillColor(colors.text)
         .text(`${tradeIn.deviceType} - ${tradeIn.deviceModel}`, 35, deviceBoxY + 8);
      
      let deviceInfoY = deviceBoxY + 22;
      if (tradeIn.serialNumber) {
        doc.fontSize(9)
           .font('Helvetica')
           .text(`IMEI/Série: ${tradeIn.serialNumber}`, 35, deviceInfoY);
        deviceInfoY += 12;
      }
      
      // Add OCR specifications if available
      if (tradeIn.ocrResults && typeof tradeIn.ocrResults === 'object') {
        const specs = (tradeIn.ocrResults as any).specifications;
        if (specs && typeof specs === 'object') {
          let specsText = '';
          if (specs.storage) specsText += `${specs.storage} • `;
          if (specs.color) specsText += `${specs.color}`;
          if (specsText) {
            doc.fontSize(9)
               .text(specsText.replace(' • $', ''), 35, deviceInfoY);
          }
        }
      }
      
      doc.y = deviceBoxY + deviceBoxHeight + 12;
      
      // Article 2 - Prix with highlighted price box
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .fillColor(colors.primary)
         .text('Article 2 : Prix');
      
      doc.fontSize(10)
         .font('Helvetica')
         .fillColor(colors.text)
         .text('Le prix de vente de l\'appareil est fixé à :');
      
      // Price highlight box
      const priceBoxY = doc.y + 5;
      const priceBoxHeight = 35;
      drawColoredBox(25, priceBoxY, doc.page.width - 50, priceBoxHeight, colors.primary, 8);
      
      doc.fontSize(16)
         .font('Helvetica-Bold')
         .fillColor(colors.white)
         .text(`${formatCurrency(tradeIn.evaluationValue || 0)}`, 25, priceBoxY + 8, {
           width: doc.page.width - 50,
           align: 'center'
         });
      
      doc.fontSize(9)
         .font('Helvetica')
         .text(`(${numberToWords(tradeIn.evaluationValue || 0)} ${getCurrencyWord()})`, 25, priceBoxY + 22, {
           width: doc.page.width - 50,
           align: 'center'
         });
      
      doc.fontSize(9)
         .font('Helvetica')
         .fillColor(colors.text)
         .text(`Date de fixation : ${contractDate}`, 25, priceBoxY + priceBoxHeight + 5, { align: 'center' });
      
      doc.y = priceBoxY + priceBoxHeight + 20;
      
      // Article 3 - Conditions with better typography
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .fillColor(colors.primary)
         .text('Article 3 : Conditions de vente');
      
      doc.fontSize(9)
         .font('Helvetica')
         .fillColor(colors.text)
         .text('Le vendeur déclare que le produit n\'est pas un bien volé, ou perdu par un tiers. La signature du bon de cession entraîne le transfert définitif de propriété.', {
           align: 'justify',
           width: doc.page.width - 50
         });
      
      doc.moveDown(0.5);
      doc.text(`${buyerProfile?.companyName || 'L\'Acquéreur'} décline toute responsabilité en cas de perte de données non sauvegardées.`, {
         align: 'justify',
         width: doc.page.width - 50
       });
      
      doc.moveDown(0.5);
      doc.font('Helvetica-Bold')
         .text('Le vendeur certifie l\'exactitude des informations ci-dessus.', {
           align: 'center',
           width: doc.page.width - 50
         });
      
      doc.font('Helvetica');
      doc.moveDown(1.5);

      // Article 4 - Affectation de la valeur de reprise
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .fillColor(colors.primary)
         .text('Article 4 : Affectation de la valeur de reprise');

      doc.fontSize(9)
         .font('Helvetica')
         .fillColor(colors.text)
         .text(
           'Le client accepte expressément que le montant de la valeur de reprise, tel que défini après expertise technique du Terminal Cédé, soit exclusivement et intégralement affecté à l\'acquisition simultanée d\'un nouveau terminal neuf au sein de la boutique Orange. Cette valeur de reprise constitue un avoir immédiat non remboursable, non fractionnable et non convertible en numéraire.',
           { align: 'justify', width: doc.page.width - 50 }
         );

      doc.moveDown(0.5);
      doc.text(
        'Dans l\'éventualité où le prix du nouveau terminal est supérieur à la valeur de reprise, le Client s\'engage à régler la différence (l\'apport) par tout moyen de paiement accepté en boutique ou via une solution de financement partenaire, sous réserve d\'acceptation de son dossier.',
        { align: 'justify', width: doc.page.width - 50 }
      );

      doc.font('Helvetica');
      doc.moveDown(1.5);

      // Article 5 - Effacement des données
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .fillColor(colors.primary)
         .text('Article 5 : Effacement des données personnelles');

      doc.fontSize(9)
         .font('Helvetica')
         .fillColor(colors.text)
         .text(
           'L\'effacement des données personnelles contenues dans le Terminal Cédé est de la responsabilité exclusive du client. Le commercial Orange peut, à la demande du client, l\'accompagner dans cette démarche, sans que cela n\'engage la responsabilité de la boutique Orange en cas de données résiduelles.',
           { align: 'justify', width: doc.page.width - 50 }
         );

      doc.font('Helvetica');
      doc.moveDown(1.5);

      // Modern signatures section with boxes
      const sigSectionY = doc.y;
      const sigBoxHeight = 60;
      
      // Vendor signature box
      drawColoredBox(25, sigSectionY, (doc.page.width - 75) / 2, sigBoxHeight, colors.secondary, 8);
      doc.strokeColor(colors.border)
         .lineWidth(1)
         .roundedRect(25, sigSectionY, (doc.page.width - 75) / 2, sigBoxHeight, 8)
         .stroke();
      
      // Buyer signature box
      const buyerSigX = 25 + (doc.page.width - 75) / 2 + 25;
      drawColoredBox(buyerSigX, sigSectionY, (doc.page.width - 75) / 2, sigBoxHeight, colors.secondary, 8);
      doc.strokeColor(colors.border)
         .lineWidth(1)
         .roundedRect(buyerSigX, sigSectionY, (doc.page.width - 75) / 2, sigBoxHeight, 8)
         .stroke();
      
      // Labels
      doc.fontSize(10)
         .font('Helvetica-Bold')
         .fillColor(colors.primary)
         .text('Signature du Vendeur', 30, sigSectionY + 5, { width: (doc.page.width - 75) / 2 - 10 });
      
      doc.text('Signature de l\'Acquéreur', buyerSigX + 5, sigSectionY + 5, { width: (doc.page.width - 75) / 2 - 10 });
      
      // Add customer signature if exists
      if (tradeIn.signature) {
        try {
          const signatureData = tradeIn.signature.split(',')[1] || tradeIn.signature;
          doc.image(Buffer.from(signatureData, 'base64'), 30, sigSectionY + 18, {
            fit: [120, 35]
          });
        } catch (error) {
          console.error('Error adding signature to contract:', error);
        }
      }
      
      // Date at bottom of boxes
      doc.fontSize(8)
         .font('Helvetica')
         .fillColor(colors.text)
         .text(`Date : ${contractDate}`, 30, sigSectionY + sigBoxHeight - 12);
      doc.text(`Date : ${contractDate}`, buyerSigX + 5, sigSectionY + sigBoxHeight - 12);
      
      doc.y = sigSectionY + sigBoxHeight + 10;

      // Payment information section
      const customerInfoData = customerInfo as any;
      const buyerProfileData = buyerProfile as any;
      const hasPaymentInfo = customerInfoData?.rib || customerInfoData?.orangeMoneyNumber ||
                             buyerProfileData?.posSellerCode || buyerProfileData?.storeCode;

      if (hasPaymentInfo) {
        doc.moveDown(0.5);

        const payBoxY = doc.y;
        const payBoxHeight = 10 + (customerInfoData?.rib ? 14 : 0) +
                             (customerInfoData?.orangeMoneyNumber ? 14 : 0) +
                             (buyerProfileData?.posSellerCode ? 14 : 0) +
                             (buyerProfileData?.storeCode ? 14 : 0) + 10;

        drawColoredBox(25, payBoxY, doc.page.width - 50, payBoxHeight, colors.accent, 6);
        doc.strokeColor(colors.border)
           .lineWidth(1)
           .roundedRect(25, payBoxY, doc.page.width - 50, payBoxHeight, 6)
           .stroke();

        doc.fontSize(10)
           .font('Helvetica-Bold')
           .fillColor(colors.primary)
           .text('Modalités de paiement', 35, payBoxY + 8);

        let payY = payBoxY + 22;
        doc.fontSize(9).font('Helvetica').fillColor(colors.text);

        if (customerInfoData?.rib) {
          doc.text(`RIB : ${customerInfoData.rib}`, 35, payY, { width: doc.page.width - 70 });
          payY += 14;
        }
        if (customerInfoData?.orangeMoneyNumber) {
          doc.text(`Orange Money : ${customerInfoData.orangeMoneyNumber}`, 35, payY, { width: doc.page.width - 70 });
          payY += 14;
        }
        if (buyerProfileData?.posSellerCode) {
          doc.text(`Code vendeur POS : ${buyerProfileData.posSellerCode}`, 35, payY, { width: doc.page.width - 70 });
          payY += 14;
        }
        if (buyerProfileData?.storeCode) {
          doc.text(`Code magasin : ${buyerProfileData.storeCode}`, 35, payY, { width: doc.page.width - 70 });
          payY += 14;
        }

        doc.y = payBoxY + payBoxHeight + 10;
      }

      // Add modern footer with separator line
      const footerY = doc.page.height - 60;
      
      // Draw separator line
      doc.strokeColor(colors.border)
         .lineWidth(1)
         .moveTo(25, footerY - 10)
         .lineTo(doc.page.width - 25, footerY - 10)
         .stroke();
      
      // Modern QR code styling if URL provided
      if (contractUrl) {
        QRCode.toDataURL(contractUrl, {
          width: 60,
          margin: 1,
          color: {
            dark: colors.primary,
            light: colors.white
          }
        }).then((qrDataUrl) => {
          try {
            const base64Data = qrDataUrl.split(',')[1];
            const qrBuffer = Buffer.from(base64Data, 'base64');
            
            // QR code with modern styling - positioned in top right with background
            const qrX = doc.page.width - 90;
            const qrY = 70;
            
            // QR background box
            drawColoredBox(qrX - 10, qrY - 5, 80, 80, colors.white, 8);
            doc.strokeColor(colors.border)
               .lineWidth(1)
               .roundedRect(qrX - 10, qrY - 5, 80, 80, 8)
               .stroke();
            
            // Add QR code
            doc.image(qrBuffer, qrX, qrY, {
              fit: [60, 60]
            });
            
            // QR label
            doc.fontSize(7)
               .font('Helvetica')
               .fillColor(colors.text)
               .text('Contrat numérique', qrX - 10, qrY + 65, {
                 width: 80,
                 align: 'center'
               });
          } catch (error) {
            console.error('Error adding QR code:', error);
          }
          
          // Modern footer
          doc.fontSize(8)
             .font('Helvetica')
             .fillColor(colors.text)
             .text('Ce contrat est généré automatiquement par la plateforme Trade-In', 25, footerY, {
               width: doc.page.width - 120,
               align: 'center'
             });
          
          doc.fontSize(7)
             .fillColor('#666666')
             .text('Document sécurisé et authentifié', 25, footerY + 12, {
               width: doc.page.width - 120,
               align: 'center'
             });
          
          doc.end();
        }).catch((error) => {
          console.error('Error generating QR code:', error);
          
          // Footer without QR
          doc.fontSize(8)
             .font('Helvetica')
             .fillColor(colors.text)
             .text('Ce contrat est généré automatiquement par la plateforme Trade-In', 25, footerY, {
               width: doc.page.width - 50,
               align: 'center'
             });
          
          doc.end();
        });
      } else {
        // Footer without QR code
        doc.fontSize(8)
           .font('Helvetica')
           .fillColor(colors.text)
           .text('Ce contrat est généré automatiquement par la plateforme Trade-In', 25, footerY, {
             width: doc.page.width - 50,
             align: 'center'
           });
        
        doc.fontSize(7)
           .fillColor('#666666')
           .text('Document sécurisé et authentifié', 25, footerY + 12, {
             width: doc.page.width - 50,
             align: 'center'
           });
        
        doc.end();
      }
      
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
