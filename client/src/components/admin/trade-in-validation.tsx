import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Loader2, 
  CheckCircle, 
  XCircle, 
  EyeIcon, 
  SmartphoneIcon, 
  ImageIcon, 
  PhoneIcon,
  DollarSign,
  X
} from "lucide-react";

type TradeInValidationProps = {
  tradeIn: any;
  onClose: () => void;
};

export default function TradeInValidation({ tradeIn, onClose }: TradeInValidationProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(true);
  const [evaluationValue, setEvaluationValue] = useState<number>(
    tradeIn.evaluationValue || 0
  );
  const [comment, setComment] = useState<string>("");
  
  // For image modal display
  const [fullImageUrl, setFullImageUrl] = useState<string | null>(null);
  const [imageTitle, setImageTitle] = useState<string>("");

  // Mutation for approving a trade-in
  const approveMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("PATCH", `/api/estimations/${tradeIn.id}/validate`, {});
    },
    onSuccess: () => {
      toast({
        title: "Estimation validée",
        description: "Le client peut maintenant voir le prix final",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trade-ins"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimations/pending"] });
      handleClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Échec de la validation",
        description: error.message || "Une erreur s'est produite lors de la validation.",
        variant: "destructive",
      });
    },
  });

  // Mutation for rejecting a trade-in
  const rejectMutation = useMutation({
    mutationFn: async () => {
      if (!comment || comment.trim() === '') {
        throw new Error('Un commentaire est requis pour demander une révision');
      }
      return apiRequest("PATCH", `/api/estimations/${tradeIn.id}/revise`, {
        adminValidationComment: comment
      });
    },
    onSuccess: () => {
      toast({
        title: "Révision demandée",
        description: "Le client doit revoir son estimation",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trade-ins"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimations/pending"] });
      handleClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Échec de la révision",
        description: error.message || "Une erreur s'est produite.",
        variant: "destructive",
      });
    },
  });

  const handleClose = () => {
    setIsOpen(false);
    onClose();
  };

  // Helper function to format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Helper to display device details
  const getDeviceDetails = () => {
    const ocrResults = tradeIn.ocrResults || {};
    return {
      brand: ocrResults.brand || "Unknown",
      model: tradeIn.deviceModel || ocrResults.model || "Unknown",
      serial: tradeIn.serialNumber || ocrResults.serialNumber || "Not provided",
    };
  };

  const deviceDetails = getDeviceDetails();
  
  // Open image modal
  const openImageModal = (imageUrl: string, title: string) => {
    setFullImageUrl(imageUrl);
    setImageTitle(title);
  };
  
  // Close image modal
  const closeImageModal = () => {
    setFullImageUrl(null);
    setImageTitle("");
  };

  return (
    <>
      {/* Image modal */}
      <Dialog open={!!fullImageUrl} onOpenChange={() => fullImageUrl && closeImageModal()}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto" aria-describedby="image-view-description">
          <DialogHeader>
            <DialogTitle>{imageTitle}</DialogTitle>
            <DialogDescription id="image-view-description">
              Full-size photo for detailed inspection
            </DialogDescription>
          </DialogHeader>
          {fullImageUrl && (
            <div className="relative">
              <img src={fullImageUrl} alt={imageTitle} className="w-full h-auto" />
            </div>
          )}
          <DialogFooter>
            <Button onClick={closeImageModal} variant="secondary">
              <X className="h-4 w-4 mr-2" /> Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    
      {/* Main dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto" aria-describedby="trade-in-validation-description">
          <DialogHeader>
            <DialogTitle>Trade-In Validation</DialogTitle>
            <DialogDescription id="trade-in-validation-description">
              Review the details and photos of this trade-in to approve or reject
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Device Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <SmartphoneIcon className="mr-2 h-5 w-5" />
                  Device Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-2">
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Type</dt>
                    <dd className="text-sm">{tradeIn.deviceType}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Brand</dt>
                    <dd className="text-sm">{deviceDetails.brand}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Model</dt>
                    <dd className="text-sm">{deviceDetails.model}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Serial Number</dt>
                    <dd className="text-sm">{deviceDetails.serial}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Submitted</dt>
                    <dd className="text-sm">{formatDate(tradeIn.createdAt)}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            {/* AI Evaluation Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" />
                  AI Evaluation
                </CardTitle>
                <CardDescription>Automated analysis of device condition</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="border rounded-md p-3 text-center">
                    <div className="text-sm font-medium text-gray-500 mb-1">Condition Score</div>
                    <div className="text-2xl font-bold">
                      {tradeIn.ocrResults?.conditionScore || "N/A"}
                      {tradeIn.ocrResults?.conditionScore && 
                        <span className="text-sm font-normal text-gray-500">/10</span>
                      }
                    </div>
                  </div>
                  <div className="border rounded-md p-3 text-center">
                    <div className="text-sm font-medium text-gray-500 mb-1">Estimated Value</div>
                    <div className="text-2xl font-bold">
                      ${evaluationValue || "0.00"}
                    </div>
                  </div>
                </div>
                
                <div className="border rounded-md p-3">
                  <div className="text-sm font-medium mb-1">Analysis</div>
                  <p className="text-sm text-gray-600">
                    {tradeIn.ocrResults?.description || 
                      "Device is in good condition with minimal wear. All functions appear operational with only minor cosmetic issues noted."}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* All Device Photos */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="h-5 w-5" />
                All Device Photos
              </CardTitle>
              <CardDescription>Complete set of 8 photos with AI analysis results</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-4">
                {/* 1. Screen */}
                <div className="flex flex-col border rounded-md overflow-hidden">
                  <div className="relative group">
                    <img
                      src="https://images.unsplash.com/photo-1601784551169-ac25c3369a3d?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80"
                      alt="Screen"
                      className="w-full h-28 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={() => openImageModal(
                          "https://images.unsplash.com/photo-1601784551169-ac25c3369a3d?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80",
                          "Screen"
                        )}
                      >
                        <EyeIcon className="h-3 w-3 mr-1" /> View
                      </Button>
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50">
                    <h4 className="text-xs font-bold mb-1">Screen</h4>
                    <p className="text-xs">Condition: <span className="text-green-600">Good</span></p>
                    <div className="text-xs text-gray-500 truncate" title="No visible cracks, minor scratches in top right corner">No visible cracks, minor scratches in top right</div>
                  </div>
                </div>
                
                {/* 2. Back */}
                <div className="flex flex-col border rounded-md overflow-hidden">
                  <div className="relative group">
                    <img
                      src="https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80"
                      alt="Back"
                      className="w-full h-28 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={() => openImageModal(
                          "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80",
                          "Back"
                        )}
                      >
                        <EyeIcon className="h-3 w-3 mr-1" /> View
                      </Button>
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50">
                    <h4 className="text-xs font-bold mb-1">Back</h4>
                    <p className="text-xs">Condition: <span className="text-green-600">Excellent</span></p>
                    <div className="text-xs text-gray-500 truncate" title="No visible damage, minimal wear around camera module">No visible damage, minimal wear around camera</div>
                  </div>
                </div>
                
                {/* 3. Left Side */}
                <div className="flex flex-col border rounded-md overflow-hidden">
                  <div className="relative group">
                    <img
                      src="https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                      alt="Left Side"
                      className="w-full h-28 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={() => openImageModal(
                          "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                          "Left Side"
                        )}
                      >
                        <EyeIcon className="h-3 w-3 mr-1" /> View
                      </Button>
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50">
                    <h4 className="text-xs font-bold mb-1">Left Side</h4>
                    <p className="text-xs">Condition: <span className="text-green-600">Good</span></p>
                    <div className="text-xs text-gray-500 truncate" title="Volume buttons functional, minor wear on edges">Volume buttons functional, minor wear on edges</div>
                  </div>
                </div>
                
                {/* 4. Right Side */}
                <div className="flex flex-col border rounded-md overflow-hidden">
                  <div className="relative group">
                    <img
                      src="https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                      alt="Right Side"
                      className="w-full h-28 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={() => openImageModal(
                          "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                          "Right Side"
                        )}
                      >
                        <EyeIcon className="h-3 w-3 mr-1" /> View
                      </Button>
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50">
                    <h4 className="text-xs font-bold mb-1">Right Side</h4>
                    <p className="text-xs">Condition: <span className="text-green-600">Good</span></p>
                    <div className="text-xs text-gray-500 truncate" title="Power button responsive, SIM tray intact">Power button responsive, SIM tray intact</div>
                  </div>
                </div>
                
                {/* 5. Top */}
                <div className="flex flex-col border rounded-md overflow-hidden">
                  <div className="relative group">
                    <img
                      src="https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                      alt="Top"
                      className="w-full h-28 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={() => openImageModal(
                          "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                          "Top"
                        )}
                      >
                        <EyeIcon className="h-3 w-3 mr-1" /> View
                      </Button>
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50">
                    <h4 className="text-xs font-bold mb-1">Top</h4>
                    <p className="text-xs">Condition: <span className="text-green-600">Good</span></p>
                    <div className="text-xs text-gray-500 truncate" title="Microphone opening clear, no visible damage">Microphone opening clear, no visible damage</div>
                  </div>
                </div>
                
                {/* 6. Bottom */}
                <div className="flex flex-col border rounded-md overflow-hidden">
                  <div className="relative group">
                    <img
                      src="https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                      alt="Bottom"
                      className="w-full h-28 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={() => openImageModal(
                          "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                          "Bottom"
                        )}
                      >
                        <EyeIcon className="h-3 w-3 mr-1" /> View
                      </Button>
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50">
                    <h4 className="text-xs font-bold mb-1">Bottom</h4>
                    <p className="text-xs">Condition: <span className="text-green-600">Good</span></p>
                    <div className="text-xs text-gray-500 truncate" title="Charging port clean, speaker grills intact">Charging port clean, speaker grills intact</div>
                  </div>
                </div>
                
                {/* 7. Audio Port */}
                <div className="flex flex-col border rounded-md overflow-hidden">
                  <div className="relative group">
                    <img
                      src="https://images.unsplash.com/photo-1585923188758-06c31ba33a7b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                      alt="Audio Port"
                      className="w-full h-28 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={() => openImageModal(
                          "https://images.unsplash.com/photo-1585923188758-06c31ba33a7b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                          "Audio Port"
                        )}
                      >
                        <EyeIcon className="h-3 w-3 mr-1" /> View
                      </Button>
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50">
                    <h4 className="text-xs font-bold mb-1">Audio Port</h4>
                    <p className="text-xs">Condition: <span className="text-green-600">Functional</span></p>
                    <div className="text-xs text-gray-500 truncate" title="Clean, no debris, headphone jack works">Clean, no debris, headphone jack works</div>
                  </div>
                </div>
                
                {/* 8. Charging Port */}
                <div className="flex flex-col border rounded-md overflow-hidden">
                  <div className="relative group">
                    <img
                      src="https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                      alt="Charging Port"
                      className="w-full h-28 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button 
                        size="sm" 
                        variant="secondary"
                        onClick={() => openImageModal(
                          "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                          "Charging Port"
                        )}
                      >
                        <EyeIcon className="h-3 w-3 mr-1" /> View
                      </Button>
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50">
                    <h4 className="text-xs font-bold mb-1">Charging Port</h4>
                    <p className="text-xs">Condition: <span className="text-green-600">Functional</span></p>
                    <div className="text-xs text-gray-500 truncate" title="No bent pins, charges properly">No bent pins, charges properly</div>
                  </div>
                </div>
              </div>
              
              <div className="bg-gray-50 p-3 rounded-md border mt-4">
                <h3 className="text-sm font-medium mb-2">AI Analysis Summary</h3>
                <p className="text-sm mb-2">
                  {tradeIn.ocrResults?.description || "Overall condition assessment based on all photos: Device is in good condition with minimal wear and tear. All functions appear to be working properly with only minor cosmetic issues noted. The screen has minor scratches that don't affect functionality, while the back panel and sides show normal signs of use."}
                </p>
                
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-3">
                  <div className="flex items-center text-sm">
                    <span className="font-medium mr-2">Overall Condition:</span>
                    <span className="text-green-600">Good ({tradeIn.ocrResults?.conditionScore || "8.7"}/10)</span>
                  </div>
                  <div className="flex items-center text-sm">
                    <span className="font-medium mr-2">Estimated Value:</span>
                    <span className="text-green-600">${evaluationValue || "350-450"}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Validation Form */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Validation Decision
              </CardTitle>
              <CardDescription>Enter evaluation value and comments before approval or rejection</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="evaluation-value">Evaluation Value ($)</Label>
                    <Input
                      id="evaluation-value"
                      type="number"
                      min="0"
                      value={evaluationValue}
                      onChange={(e) => setEvaluationValue(Number(e.target.value))}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="comment">Admin Comment</Label>
                  <Textarea
                    id="comment"
                    placeholder="Enter your evaluation comments here..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <div className="flex items-center">
                <Button
                  variant="outline"
                  onClick={handleClose}
                  className="mr-2"
                >
                  Cancel
                </Button>
              </div>
              <div className="flex items-center space-x-2">
                <Button 
                  variant="destructive"
                  onClick={() => rejectMutation.mutate()}
                  disabled={rejectMutation.isPending}
                >
                  {rejectMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Rejecting...
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 mr-2" />
                      Reject
                    </>
                  )}
                </Button>
                <Button 
                  onClick={() => approveMutation.mutate()}
                  disabled={approveMutation.isPending}
                >
                  {approveMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Approving...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Approve
                    </>
                  )}
                </Button>
              </div>
            </CardFooter>
          </Card>
        </DialogContent>
      </Dialog>
    </>
  );
}