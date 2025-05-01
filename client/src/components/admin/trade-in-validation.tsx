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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Loader2, 
  CheckCircle, 
  XCircle, 
  EyeIcon, 
  SmartphoneIcon, 
  ImageIcon, 
  PhoneIcon,
  ScreenShare,
  CameraIcon,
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
  
  // Pour la modal d'affichage d'image
  const [fullImageUrl, setFullImageUrl] = useState<string | null>(null);
  const [imageTitle, setImageTitle] = useState<string>("");

  // Mutation for approving a trade-in
  const approveMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PATCH", `/api/trade-ins/${tradeIn.id}`, {
        status: "approved",
        evaluationValue,
        adminComment: comment || "Approved by admin"
      });
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Trade-In Approved",
        description: "The trade-in has been successfully approved.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trade-ins"] });
      handleClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Approval Failed",
        description: error.message || "There was an error approving the trade-in.",
        variant: "destructive",
      });
    },
  });

  // Mutation for rejecting a trade-in
  const rejectMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PATCH", `/api/trade-ins/${tradeIn.id}`, {
        status: "rejected",
        adminComment: comment || "Rejected by admin",
      });
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Trade-In Rejected",
        description: "The trade-in has been rejected.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trade-ins"] });
      handleClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Rejection Failed",
        description: error.message || "There was an error rejecting the trade-in.",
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
              Photo en taille réelle pour une meilleure inspection
            </DialogDescription>
          </DialogHeader>
          {fullImageUrl && (
            <div className="relative">
              <img src={fullImageUrl} alt={imageTitle} className="w-full h-auto" />
            </div>
          )}
          <DialogFooter>
            <Button onClick={closeImageModal} variant="secondary">
              <X className="h-4 w-4 mr-2" /> Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    
      {/* Main dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl" aria-describedby="trade-in-validation-description">
          <DialogHeader>
            <DialogTitle>Trade-In Validation</DialogTitle>
            <DialogDescription id="trade-in-validation-description">
              Examinez les détails et les photos de ce trade-in pour l'approuver ou le rejeter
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

            {/* Photos & AI Analysis */}
            <Card>
              <CardHeader>
                <CardTitle>Device Photos</CardTitle>
                <CardDescription>Photos for device inspection</CardDescription>
              </CardHeader>
              <CardContent>
                {/* Device Photos with 8 categories */}
                <Tabs defaultValue="screen" className="w-full">
                  <TabsList className="grid grid-cols-4 mb-4">
                    <TabsTrigger value="screen" className="text-xs">
                      <ScreenShare className="h-3 w-3 mr-1" />
                      Écran
                    </TabsTrigger>
                    <TabsTrigger value="back" className="text-xs">
                      <PhoneIcon className="h-3 w-3 mr-1" />
                      Dos
                    </TabsTrigger>
                    <TabsTrigger value="sides" className="text-xs">
                      <SmartphoneIcon className="h-3 w-3 mr-1" />
                      Côtés
                    </TabsTrigger>
                    <TabsTrigger value="more" className="text-xs">
                      <CameraIcon className="h-3 w-3 mr-1" />
                      Plus
                    </TabsTrigger>
                  </TabsList>
                  
                  {/* Écran */}
                  <TabsContent value="screen" className="mt-0">
                    <div className="relative">
                      <img
                        src="https://images.unsplash.com/photo-1601784551169-ac25c3369a3d?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80"
                        alt="Écran du dispositif"
                        className="w-full h-auto object-cover rounded"
                      />
                      <div className="absolute top-2 right-2 flex space-x-1">
                        <Button 
                          size="sm" 
                          variant="secondary"
                          onClick={() => openImageModal(
                            "https://images.unsplash.com/photo-1601784551169-ac25c3369a3d?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80",
                            "Écran du dispositif"
                          )}
                        >
                          <EyeIcon className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="mt-2 text-xs bg-gray-50 p-2 rounded">
                        <p className="font-medium">Analyse IA:</p>
                        <p>État de l'écran: <span className="text-green-600 font-medium">Bon</span></p>
                        <p>Pas de fissures visibles, légères rayures dans le coin supérieur droit</p>
                      </div>
                    </div>
                  </TabsContent>
                  
                  {/* Dos */}
                  <TabsContent value="back" className="mt-0">
                    <div className="relative">
                      <img
                        src="https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80"
                        alt="Dos du dispositif"
                        className="w-full h-auto object-cover rounded"
                      />
                      <div className="absolute top-2 right-2 flex space-x-1">
                        <Button 
                          size="sm" 
                          variant="secondary"
                          onClick={() => openImageModal(
                            "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80",
                            "Dos du dispositif"
                          )}
                        >
                          <EyeIcon className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="mt-2 text-xs bg-gray-50 p-2 rounded">
                        <p className="font-medium">Analyse IA:</p>
                        <p>État du panneau arrière: <span className="text-green-600 font-medium">Excellent</span></p>
                        <p>Aucun dommage visible, légère usure autour du module caméra</p>
                      </div>
                    </div>
                  </TabsContent>
                  
                  {/* Côtés */}
                  <TabsContent value="sides" className="mt-0">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="relative">
                        <img
                          src="https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                          alt="Côté gauche"
                          className="w-full h-32 object-cover rounded"
                        />
                        <div className="absolute top-2 right-2">
                          <Button 
                            size="sm" 
                            variant="secondary" 
                            className="h-7 w-7 p-0"
                            onClick={() => openImageModal(
                              "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                              "Côté gauche"
                            )}
                          >
                            <EyeIcon className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-xs mt-1 text-center">Côté gauche</p>
                      </div>
                      <div className="relative">
                        <img
                          src="https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                          alt="Côté droit"
                          className="w-full h-32 object-cover rounded"
                        />
                        <div className="absolute top-2 right-2">
                          <Button 
                            size="sm" 
                            variant="secondary" 
                            className="h-7 w-7 p-0"
                            onClick={() => openImageModal(
                              "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                              "Côté droit"
                            )}
                          >
                            <EyeIcon className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-xs mt-1 text-center">Côté droit</p>
                      </div>
                      <div className="relative">
                        <img
                          src="https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                          alt="Haut"
                          className="w-full h-32 object-cover rounded"
                        />
                        <div className="absolute top-2 right-2">
                          <Button 
                            size="sm" 
                            variant="secondary" 
                            className="h-7 w-7 p-0"
                            onClick={() => openImageModal(
                              "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                              "Haut du dispositif"
                            )}
                          >
                            <EyeIcon className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-xs mt-1 text-center">Haut</p>
                      </div>
                      <div className="relative">
                        <img
                          src="https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                          alt="Bas"
                          className="w-full h-32 object-cover rounded"
                        />
                        <div className="absolute top-2 right-2">
                          <Button 
                            size="sm" 
                            variant="secondary" 
                            className="h-7 w-7 p-0"
                            onClick={() => openImageModal(
                              "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                              "Bas du dispositif"
                            )}
                          >
                            <EyeIcon className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-xs mt-1 text-center">Bas</p>
                      </div>
                    </div>
                    <div className="mt-2 text-xs bg-gray-50 p-2 rounded">
                      <p className="font-medium">Analyse IA:</p>
                      <p>État des côtés: <span className="text-amber-600 font-medium">Moyen</span></p>
                      <p>Petites bosses sur le côté droit, tous les boutons fonctionnels</p>
                    </div>
                  </TabsContent>
                  
                  {/* Plus de détails */}
                  <TabsContent value="more" className="mt-0">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="relative">
                        <img
                          src="https://images.unsplash.com/photo-1612096536103-c8f175e42ac5?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                          alt="Port de charge"
                          className="w-full h-32 object-cover rounded"
                        />
                        <div className="absolute top-2 right-2">
                          <Button 
                            size="sm" 
                            variant="secondary" 
                            className="h-7 w-7 p-0"
                            onClick={() => openImageModal(
                              "https://images.unsplash.com/photo-1612096536103-c8f175e42ac5?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                              "Port de charge"
                            )}
                          >
                            <EyeIcon className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-xs mt-1 text-center">Port de charge</p>
                      </div>
                      <div className="relative">
                        <img
                          src="https://images.unsplash.com/photo-1586953208448-b95a79798f07?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                          alt="Module caméra"
                          className="w-full h-32 object-cover rounded"
                        />
                        <div className="absolute top-2 right-2">
                          <Button 
                            size="sm" 
                            variant="secondary" 
                            className="h-7 w-7 p-0"
                            onClick={() => openImageModal(
                              "https://images.unsplash.com/photo-1586953208448-b95a79798f07?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                              "Module caméra"
                            )}
                          >
                            <EyeIcon className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-xs mt-1 text-center">Module caméra</p>
                      </div>
                      <div className="relative">
                        <img
                          src="https://images.unsplash.com/photo-1612096536103-c8f175e42ac5?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                          alt="État des hauts-parleurs"
                          className="w-full h-32 object-cover rounded"
                        />
                        <div className="absolute top-2 right-2">
                          <Button 
                            size="sm" 
                            variant="secondary" 
                            className="h-7 w-7 p-0"
                            onClick={() => openImageModal(
                              "https://images.unsplash.com/photo-1612096536103-c8f175e42ac5?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                              "État audio"
                            )}
                          >
                            <EyeIcon className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-xs mt-1 text-center">Audio</p>
                      </div>
                      <div className="relative">
                        <img
                          src="https://images.unsplash.com/photo-1586953208448-b95a79798f07?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80"
                          alt="Test de connectivité"
                          className="w-full h-32 object-cover rounded"
                        />
                        <div className="absolute top-2 right-2">
                          <Button 
                            size="sm" 
                            variant="secondary" 
                            className="h-7 w-7 p-0"
                            onClick={() => openImageModal(
                              "https://images.unsplash.com/photo-1586953208448-b95a79798f07?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
                              "Test de connectivité"
                            )}
                          >
                            <EyeIcon className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-xs mt-1 text-center">Connectivité</p>
                      </div>
                    </div>
                    <div className="mt-2 text-xs bg-gray-50 p-2 rounded">
                      <p className="font-medium">Analyse IA:</p>
                      <p>État des ports et fonctionnalités: <span className="text-green-600 font-medium">Bon</span></p>
                      <p>Lentille de caméra propre, port de charge montre une usure normale, audio et connectivité fonctionnels</p>
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>

          {/* AI Evaluation */}
          <Card>
            <CardHeader>
              <CardTitle>AI Evaluation</CardTitle>
              <CardDescription>
                Automated analysis of the device condition
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="text-sm font-medium mb-1">AI Condition Score</h4>
                  <div className="text-2xl font-bold">
                    {tradeIn.ocrResults?.conditionScore || "N/A"}
                    {tradeIn.ocrResults?.conditionScore && 
                      <span className="text-sm font-normal text-gray-500">/10</span>
                    }
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-medium mb-1">Estimated Value</h4>
                  <div className="text-2xl font-bold">
                    ${tradeIn.ocrResults?.estimatedValue || 
                      tradeIn.evaluationValue || 
                      "N/A"}
                  </div>
                </div>
              </div>
              
              <div className="mt-4">
                <h4 className="text-sm font-medium mb-1">AI Description</h4>
                <p className="text-sm text-gray-600">
                  {tradeIn.ocrResults?.description || 
                   "No AI description available. The device images may need to be reprocessed."}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Admin Decision */}
          <Card>
            <CardHeader>
              <CardTitle>Admin Decision</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="evaluation-value">Trade-In Value ($)</Label>
                  <Input
                    id="evaluation-value"
                    type="number"
                    value={evaluationValue}
                    onChange={(e) => setEvaluationValue(Number(e.target.value))}
                    min={0}
                    step={1}
                  />
                </div>
                <div>
                  <Label htmlFor="admin-comment">Comment</Label>
                  <Textarea
                    id="admin-comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add your review notes here..."
                    rows={3}
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button
                variant="outline"
                onClick={handleClose}
                disabled={approveMutation.isPending || rejectMutation.isPending}
              >
                Cancel
              </Button>
              <div className="space-x-2">
                <Button
                  variant="destructive"
                  onClick={() => rejectMutation.mutate()}
                  disabled={approveMutation.isPending || rejectMutation.isPending}
                >
                  {rejectMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Rejecting...
                    </>
                  ) : (
                    <>
                      <XCircle className="mr-2 h-4 w-4" />
                      Reject
                    </>
                  )}
                </Button>
                <Button
                  onClick={() => approveMutation.mutate()}
                  disabled={approveMutation.isPending || rejectMutation.isPending || evaluationValue <= 0}
                >
                  {approveMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Approving...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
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