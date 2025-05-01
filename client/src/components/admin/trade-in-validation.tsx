import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogFooter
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
import { Loader2, CheckCircle, XCircle, EyeIcon, SmartphoneIcon } from "lucide-react";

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

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Trade-In Validation</DialogTitle>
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
              <CardDescription>Photos submitted by the user</CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              {tradeIn.photoUrl ? (
                <div className="relative">
                  <img
                    src={`/uploads/${tradeIn.photoUrl}`}
                    alt="Device"
                    className="w-full h-auto max-h-40 object-cover rounded"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    className="absolute bottom-2 right-2"
                  >
                    <EyeIcon className="h-4 w-4 mr-1" /> Expand
                  </Button>
                </div>
              ) : (
                <div className="text-muted text-center p-4 border rounded">
                  No photos available
                </div>
              )}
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
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <XCircle className="h-4 w-4 mr-2" />
                )}
                Reject
              </Button>
              <Button
                variant="default"
                onClick={() => approveMutation.mutate()}
                disabled={approveMutation.isPending || rejectMutation.isPending}
              >
                {approveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <CheckCircle className="h-4 w-4 mr-2" />
                )}
                Approve
              </Button>
            </div>
          </CardFooter>
        </Card>
      </DialogContent>
    </Dialog>
  );
}