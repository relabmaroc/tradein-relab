import PDFDocument from 'pdfkit';
import { TradeIn } from '@shared/schema';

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
      if (tradeIn.ocrResults) {
        doc.moveDown();
        doc.fontSize(12)
           .font('Helvetica-Bold')
           .text('Specifications:');
        
        const specs = tradeIn.ocrResults.specifications;
        if (specs) {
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
