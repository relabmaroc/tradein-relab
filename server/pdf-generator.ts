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
      const currency = tradeIn.currency || options?.currency || 'MAD';
      const contractUrl = options?.contractUrl;

      // ── Palette ──────────────────────────────────────────────────────
      const colors = {
        primary:   '#1a56b0',
        secondary: '#F1F5F9',
        accent:    '#EBF2FF',
        text:      '#1E293B',
        border:    '#CBD5E1',
        white:     '#FFFFFF',
        lightGray: '#F8FAFC',
      };

      // ── Layout constants ──────────────────────────────────────────────
      const MARGIN   = 40;
      const PAGE_W   = 595.28;
      const PAGE_H   = 841.89;
      const CONTENT_W = PAGE_W - MARGIN * 2;
      const FOOTER_H  = 30;
      const HEADER_H  = 50;
      const BODY_TOP  = HEADER_H + 10;
      const BODY_BOT  = PAGE_H - FOOTER_H - 10;

      // ── Helpers ───────────────────────────────────────────────────────
      const formatCurrency = (amount: number) => {
        if (currency === 'EUR') {
          return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
        }
        return `${amount.toFixed(2)} DH`;
      };
      const getCurrencyWord = () => (currency === 'EUR' ? 'euros' : 'dirhams');

      const fillBox = (x: number, y: number, w: number, h: number, color: string, radius = 4) => {
        doc.save().fillColor(color).roundedRect(x, y, w, h, radius).fill().restore();
      };
      const strokeBox = (x: number, y: number, w: number, h: number, radius = 4) => {
        doc.save().strokeColor(colors.border).lineWidth(0.5).roundedRect(x, y, w, h, radius).stroke().restore();
      };

      // ── Document ──────────────────────────────────────────────────────
      const doc = new PDFDocument({ size: 'A4', margin: MARGIN, autoFirstPage: false });
      const buffers: Buffer[] = [];
      doc.on('data', (b: Buffer) => buffers.push(b));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      const contractNumber = `CNT-${String(tradeIn.id).padStart(6, '0')}`;
      const contractDate   = new Date().toLocaleDateString('fr-FR');
      let pageNum = 0;

      // ── Per-page header & footer ───────────────────────────────────────
      const addPageDecorations = () => {
        // Header bar
        fillBox(0, 0, PAGE_W, HEADER_H, colors.primary, 0);
        doc.fillColor(colors.white)
           .fontSize(13).font('Helvetica-Bold')
           .text('CONTRAT DE VENTE', MARGIN, 10, { width: PAGE_W - MARGIN * 2, align: 'center' });
        doc.fontSize(8).font('Helvetica')
           .text("Appareils Électroniques d'Occasion", MARGIN, 26, { width: PAGE_W - MARGIN * 2, align: 'center' });

        // Footer bar
        fillBox(0, PAGE_H - FOOTER_H, PAGE_W, FOOTER_H, colors.secondary, 0);
        doc.strokeColor(colors.border).lineWidth(0.5)
           .moveTo(0, PAGE_H - FOOTER_H).lineTo(PAGE_W, PAGE_H - FOOTER_H).stroke();
        doc.fillColor('#64748B').fontSize(7).font('Helvetica')
           .text(
             `Contrat N° ${contractNumber}  •  ${contractDate}  •  Document généré automatiquement`,
             MARGIN, PAGE_H - FOOTER_H + 8,
             { width: PAGE_W - MARGIN * 2 - 40, align: 'left' }
           );
        doc.text(`Page ${pageNum}`, PAGE_W - MARGIN - 30, PAGE_H - FOOTER_H + 8, { width: 30, align: 'right' });

        // Reset cursor below header
        doc.fillColor(colors.text);
        doc.y = BODY_TOP;
      };

      const newPage = () => {
        pageNum++;
        doc.addPage({ size: 'A4', margin: MARGIN });
        addPageDecorations();
      };

      // ── Ensure enough space or break ──────────────────────────────────
      const ensureSpace = (needed: number) => {
        if (doc.y + needed > BODY_BOT) newPage();
      };

      // ── Section title ─────────────────────────────────────────────────
      const sectionTitle = (text: string) => {
        ensureSpace(28);
        const sy = doc.y;
        fillBox(MARGIN, sy, CONTENT_W, 18, colors.accent, 3);
        doc.strokeColor(colors.primary).lineWidth(2)
           .moveTo(MARGIN, sy).lineTo(MARGIN, sy + 18).stroke();
        doc.fillColor(colors.primary).fontSize(10).font('Helvetica-Bold')
           .text(text, MARGIN + 8, sy + 4, { width: CONTENT_W - 16 });
        doc.y = sy + 24;
        doc.fillColor(colors.text);
      };

      // ── Body text ─────────────────────────────────────────────────────
      const bodyText = (text: string, indent = 0) => {
        const lineH = 13;
        const lines = Math.ceil(text.length / 90) + 1;
        ensureSpace(lines * lineH);
        doc.fontSize(9).font('Helvetica').fillColor(colors.text)
           .text(text, MARGIN + indent, doc.y, { width: CONTENT_W - indent, align: 'justify' });
        doc.y += 4;
      };

      // ═══════════════════════ PAGE 1 ════════════════════════════════════
      newPage();

      // ── Info strip (contrat N° + date) ───────────────────────────────
      const stripY = doc.y;
      fillBox(MARGIN, stripY, CONTENT_W, 22, colors.accent, 4);
      strokeBox(MARGIN, stripY, CONTENT_W, 22);
      doc.fillColor(colors.primary).fontSize(9).font('Helvetica-Bold')
         .text(`Contrat N° : ${contractNumber}`, MARGIN + 8, stripY + 6, { width: CONTENT_W / 2 - 8 });
      doc.fillColor(colors.text).font('Helvetica')
         .text(`Date : ${contractDate}`, MARGIN + CONTENT_W / 2, stripY + 6, { width: CONTENT_W / 2 - 8, align: 'right' });
      doc.y = stripY + 32;

      // ── Parties ───────────────────────────────────────────────────────
      doc.fillColor(colors.primary).fontSize(10).font('Helvetica-Bold')
         .text('Entre les soussignés :', MARGIN, doc.y, { align: 'center', width: CONTENT_W });
      doc.y += 14;

      const colW = (CONTENT_W - 12) / 2;
      const partiesY = doc.y;
      const boxH = 80;

      fillBox(MARGIN, partiesY, colW, boxH, colors.secondary, 4);
      strokeBox(MARGIN, partiesY, colW, boxH);
      fillBox(MARGIN + colW + 12, partiesY, colW, boxH, colors.secondary, 4);
      strokeBox(MARGIN + colW + 12, partiesY, colW, boxH);

      const ci = customerInfo as any;
      const bp = buyerProfile as any;

      doc.fillColor(colors.primary).fontSize(9).font('Helvetica-Bold')
         .text('LE VENDEUR', MARGIN + 6, partiesY + 6, { width: colW - 12 });
      doc.fillColor(colors.text).fontSize(8).font('Helvetica')
         .text(`${ci?.firstName || ''} ${ci?.lastName || ''}`, MARGIN + 6, partiesY + 19, { width: colW - 12 })
         .text(`CIN : ${ci?.idNumber || 'N/A'}`,              MARGIN + 6, partiesY + 31, { width: colW - 12 })
         .text(ci?.address?.line1 || '',                      MARGIN + 6, partiesY + 43, { width: colW - 12 })
         .text(`${ci?.address?.postalCode || ''} ${ci?.address?.city || ''}`, MARGIN + 6, partiesY + 55, { width: colW - 12 });
      if (ci?.phone) {
        doc.text(`Tél : ${ci.phone}`, MARGIN + 6, partiesY + 67, { width: colW - 12 });
      }

      const rx = MARGIN + colW + 18;
      doc.fillColor(colors.primary).fontSize(9).font('Helvetica-Bold')
         .text("L'ACQUÉREUR", rx, partiesY + 6, { width: colW - 12 });
      doc.fillColor(colors.text).fontSize(8).font('Helvetica')
         .text(bp?.companyName || 'N/A', rx, partiesY + 19, { width: colW - 12 })
         .text(`ICE : ${bp?.ice || 'N/A'}`, rx, partiesY + 31, { width: colW - 12 })
         .text(bp?.address?.line1 || '', rx, partiesY + 43, { width: colW - 12 })
         .text(`${bp?.address?.postalCode || ''} ${bp?.address?.city || ''}`, rx, partiesY + 55, { width: colW - 12 });

      doc.y = partiesY + boxH + 12;

      // ── Article 1 : Objet ─────────────────────────────────────────────
      sectionTitle('Article 1 : Objet du contrat');
      bodyText("Le vendeur cède à l'acquéreur l'appareil électronique suivant, dans l'état décrit ci-après :");
      doc.y += 2;

      const devY = doc.y;
      const devH = tradeIn.serialNumber ? 38 : 26;
      fillBox(MARGIN, devY, CONTENT_W, devH, colors.accent, 4);
      strokeBox(MARGIN, devY, CONTENT_W, devH);
      doc.fillColor(colors.text).fontSize(9).font('Helvetica-Bold')
         .text(`${tradeIn.deviceType} — ${tradeIn.deviceModel}`, MARGIN + 8, devY + 6);
      if (tradeIn.serialNumber) {
        doc.fontSize(8).font('Helvetica')
           .text(`N° de série : ${tradeIn.serialNumber}`, MARGIN + 8, devY + 20);
      }
      if ((tradeIn as any).deviceStorage) {
        doc.fontSize(8).font('Helvetica')
           .text(`Capacité : ${(tradeIn as any).deviceStorage}`, MARGIN + CONTENT_W / 2, devY + 20);
      }
      doc.y = devY + devH + 10;

      // ── Article 2 : Prix ──────────────────────────────────────────────
      sectionTitle('Article 2 : Prix de cession');
      bodyText("Le prix de vente de l'appareil est fixé à :");
      doc.y += 2;

      ensureSpace(42);
      const priceY = doc.y;
      fillBox(MARGIN, priceY, CONTENT_W, 38, colors.primary, 4);
      doc.fillColor(colors.white).fontSize(16).font('Helvetica-Bold')
         .text(formatCurrency(tradeIn.evaluationValue || 0), MARGIN, priceY + 6, { width: CONTENT_W, align: 'center' });
      doc.fontSize(8).font('Helvetica')
         .text(`(${numberToWords(tradeIn.evaluationValue || 0)} ${getCurrencyWord()})`, MARGIN, priceY + 24, { width: CONTENT_W, align: 'center' });
      doc.y = priceY + 48;

      // ── Article 3 : Conditions ────────────────────────────────────────
      sectionTitle('Article 3 : Conditions de vente');
      bodyText("Le vendeur déclare que le produit n'est pas un bien volé, ou perdu par un tiers. La signature du bon de cession entraîne le transfert définitif de propriété.");
      bodyText(`${bp?.companyName || "L'Acquéreur"} décline toute responsabilité en cas de perte de données non sauvegardées.`);
      doc.fontSize(9).font('Helvetica-Bold').fillColor(colors.text)
         .text("Le vendeur certifie l'exactitude des informations ci-dessus.", MARGIN, doc.y, { width: CONTENT_W, align: 'center' });
      doc.y += 10;

      // ── Article 4 : Affectation ───────────────────────────────────────
      sectionTitle("Article 4 : Affectation de la valeur de reprise");
      bodyText(
        "Le client accepte expressément que le montant de la valeur de reprise, tel que défini après expertise technique du Terminal Cédé, soit exclusivement et intégralement affecté à l'acquisition simultanée d'un nouveau terminal neuf au sein de la boutique Orange. Cette valeur de reprise constitue un avoir immédiat non remboursable, non fractionnable et non convertible en numéraire."
      );
      bodyText(
        "Dans l'éventualité où le prix du nouveau terminal est supérieur à la valeur de reprise, le Client s'engage à régler la différence (l'apport) par tout moyen de paiement accepté en boutique ou via une solution de financement partenaire, sous réserve d'acceptation de son dossier."
      );

      // ── Article 5 : Données personnelles ─────────────────────────────
      sectionTitle("Article 5 : Effacement des données personnelles");
      bodyText(
        "L'effacement des données personnelles contenues dans le Terminal Cédé est de la responsabilité exclusive du client. Le commercial Orange peut, à la demande du client, l'accompagner dans cette démarche, sans que cela n'engage la responsabilité de la boutique Orange en cas de données résiduelles."
      );

      // ── Payment info (if any) ─────────────────────────────────────────
      const hasPayment = ci?.rib || ci?.orangeMoneyNumber || bp?.posSellerCode || bp?.storeCode;
      if (hasPayment) {
        sectionTitle('Modalités de paiement');
        const payLines = [
          ci?.rib                && `RIB : ${ci.rib}`,
          ci?.orangeMoneyNumber  && `Orange Money : ${ci.orangeMoneyNumber}`,
          bp?.posSellerCode      && `Code vendeur POS : ${bp.posSellerCode}`,
          bp?.storeCode          && `Code magasin : ${bp.storeCode}`,
        ].filter(Boolean) as string[];
        const payH = 14 + payLines.length * 14 + 8;
        ensureSpace(payH);
        const payY = doc.y;
        fillBox(MARGIN, payY, CONTENT_W, payH, colors.accent, 4);
        strokeBox(MARGIN, payY, CONTENT_W, payH);
        let pyc = payY + 8;
        doc.fontSize(8).font('Helvetica').fillColor(colors.text);
        for (const line of payLines) {
          doc.text(line, MARGIN + 10, pyc, { width: CONTENT_W - 20 });
          pyc += 14;
        }
        doc.y = payY + payH + 10;
      }

      // ── Signatures ────────────────────────────────────────────────────
      ensureSpace(90);
      const sigY  = doc.y;
      const sigW  = (CONTENT_W - 12) / 2;
      const sigH  = 75;

      fillBox(MARGIN, sigY, sigW, sigH, colors.lightGray, 4);
      strokeBox(MARGIN, sigY, sigW, sigH);
      fillBox(MARGIN + sigW + 12, sigY, sigW, sigH, colors.lightGray, 4);
      strokeBox(MARGIN + sigW + 12, sigY, sigW, sigH);

      doc.fillColor(colors.primary).fontSize(9).font('Helvetica-Bold')
         .text('Signature du Vendeur', MARGIN + 6, sigY + 6, { width: sigW - 12 });
      doc.text("Signature de l'Acquéreur", MARGIN + sigW + 18, sigY + 6, { width: sigW - 12 });

      if (tradeIn.signature) {
        try {
          const sigData = tradeIn.signature.split(',')[1] || tradeIn.signature;
          doc.image(Buffer.from(sigData, 'base64'), MARGIN + 6, sigY + 18, { fit: [sigW - 20, 40] });
        } catch { /* ignore bad signature data */ }
      }

      doc.fillColor(colors.text).fontSize(7).font('Helvetica')
         .text(`Date : ${contractDate}`, MARGIN + 6, sigY + sigH - 13)
         .text(`Date : ${contractDate}`, MARGIN + sigW + 18, sigY + sigH - 13);

      doc.y = sigY + sigH + 8;

      // ── QR code (async, then finalize) ────────────────────────────────
      const finalize = () => doc.end();

      if (contractUrl) {
        QRCode.toDataURL(contractUrl, { width: 60, margin: 1 })
          .then((qrDataUrl) => {
            try {
              const qrBuf = Buffer.from(qrDataUrl.split(',')[1], 'base64');
              ensureSpace(70);
              const qrY = doc.y;
              fillBox(MARGIN, qrY, 70, 70, colors.white, 4);
              strokeBox(MARGIN, qrY, 70, 70);
              doc.image(qrBuf, MARGIN + 5, qrY + 5, { fit: [60, 60] });
              doc.fillColor('#64748B').fontSize(6).font('Helvetica')
                 .text('Vérification en ligne', MARGIN, qrY + 68, { width: 70, align: 'center' });
            } catch { /* ignore */ }
            finalize();
          })
          .catch(() => finalize());
      } else {
        finalize();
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
