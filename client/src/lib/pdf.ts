/**
 * Client-side utility for handling PDF-related functionality
 */

/**
 * Download a trade-in document as PDF
 * @param tradeInId The ID of the trade-in to generate a document for
 */
export async function downloadTradeInDocument(tradeInId: number) {
  try {
    // Directly use the browser's download capability by creating a link
    const link = document.createElement('a');
    link.href = `/api/trade-ins/${tradeInId}/document`;
    link.download = `TradeIn-${tradeInId}.pdf`;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error('Error downloading trade-in document:', error);
    throw error;
  }
}
