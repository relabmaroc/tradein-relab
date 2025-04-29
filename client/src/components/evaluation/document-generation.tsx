import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FileText, Download, ArrowRight, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { downloadTradeInDocument } from '@/lib/pdf';
import { Link } from 'wouter';

interface DocumentGenerationProps {
  tradeInId: number;
  deviceModel: string;
  evaluationValue: number;
}

export default function DocumentGeneration({
  tradeInId,
  deviceModel,
  evaluationValue
}: DocumentGenerationProps) {
  const { toast } = useToast();
  
  const handleDownload = async () => {
    try {
      await downloadTradeInDocument(tradeInId);
      toast({
        title: "Download started",
        description: "Your trade-in document is being downloaded.",
      });
    } catch (error) {
      console.error("Error downloading document:", error);
      toast({
        title: "Download failed",
        description: "There was an error downloading your document. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div>
      <h3 className="text-lg leading-6 font-medium text-gray-900">Trade-In Documentation</h3>
      <div className="mt-2 max-w-xl text-sm text-gray-500">
        <p>Your trade-in offer has been accepted. Here is your official documentation.</p>
      </div>
      
      <div className="mt-5">
        <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
          <div className="text-center">
            <FileText className="mx-auto h-16 w-16 text-primary-600" />
            <h4 className="mt-2 text-xl font-bold text-gray-900">Trade-In Offer Document</h4>
            <p className="mt-1 text-sm text-gray-500">Trade-In ID: TI-{String(tradeInId).padStart(6, '0')}</p>
            <p className="mt-1 text-sm text-gray-500">{deviceModel} - ${evaluationValue.toFixed(2)}</p>
            
            <div className="mt-6 inline-flex shadow-sm rounded-md">
              <Button onClick={handleDownload} className="inline-flex items-center">
                <Download className="mr-2 h-4 w-4" />
                Download PDF
              </Button>
            </div>
          </div>
          
          <div className="mt-8 border-t border-gray-200 pt-6">
            <h5 className="text-sm font-medium text-gray-900">Next Steps:</h5>
            <ul className="mt-2 text-sm text-gray-600 space-y-2">
              <li className="flex items-start">
                <span className="text-primary-600 font-bold mr-2">1.</span>
                <span>Bring your device and this document to your nearest trade-in location</span>
              </li>
              <li className="flex items-start">
                <span className="text-primary-600 font-bold mr-2">2.</span>
                <span>Our technician will verify the device condition matches your assessment</span>
              </li>
              <li className="flex items-start">
                <span className="text-primary-600 font-bold mr-2">3.</span>
                <span>Once verified, you'll receive your trade-in value via your preferred payment method</span>
              </li>
            </ul>
          </div>
        </div>
        
        <div className="mt-6 text-right">
          <Link href="/">
            <Button className="inline-flex items-center">
              Return to Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
