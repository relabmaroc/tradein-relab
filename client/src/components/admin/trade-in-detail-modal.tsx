import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { TradeIn } from "@shared/schema";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Smartphone,
  Clipboard,
  Loader2,
  CheckCircle2,
  XCircle,
  Star,
  Package,
  Calendar,
  User,
  ImageIcon,
  AlertCircle
} from "lucide-react";
import TradeInValidation from "./trade-in-validation";

interface TradeInDetailModalProps {
  tradeInId: number | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function TradeInDetailModal({
  tradeInId,
  isOpen,
  onClose,
}: TradeInDetailModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("details");

  // Fetch trade-in details
  const {
    data: tradeIn,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["/api/trade-ins", tradeInId],
    queryFn: async () => {
      if (!tradeInId) return null;
      const res = await apiRequest("GET", `/api/trade-ins/${tradeInId}`);
      return res.json();
    },
    enabled: !!tradeInId && isOpen,
  });

  // Reset tab on new trade-in
  useEffect(() => {
    if (isOpen) {
      setActiveTab("details");
    }
  }, [tradeInId, isOpen]);

  // If we get an error
  useEffect(() => {
    if (error) {
      toast({
        title: "Error loading trade-in",
        description: "There was a problem loading the trade-in details.",
        variant: "destructive",
      });
    }
  }, [error, toast]);

  // Format date helper
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("fr-FR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Get status color
  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "text-green-600 bg-green-50 border-green-200";
      case "approved":
        return "text-blue-600 bg-blue-50 border-blue-200";
      case "rejected":
        return "text-red-600 bg-red-50 border-red-200";
      case "pending":
      default:
        return "text-amber-600 bg-amber-50 border-amber-200";
    }
  };

  // For validation only
  if (tradeIn && !isLoading && tradeIn.status === "pending") {
    return (
      <TradeInValidation
        tradeIn={tradeIn}
        onClose={onClose}
      />
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Trade-In Details
            {tradeIn && (
              <span className="text-sm font-normal text-gray-500 ml-2">
                ID: TI-{String(tradeIn.id).padStart(6, "0")}
              </span>
            )}
          </DialogTitle>
          <DialogDescription>
            {isLoading ? (
              "Loading trade-in information..."
            ) : tradeIn ? (
              <span className="inline-flex items-center gap-1">
                <span
                  className={`px-2 py-0.5 rounded-full text-sm font-medium ${getStatusColor(
                    tradeIn.status
                  )}`}
                >
                  {tradeIn.status.charAt(0).toUpperCase() + tradeIn.status.slice(1)}
                </span>
                <span className="text-gray-500">
                  • Last updated: {formatDate(tradeIn.updatedAt)}
                </span>
              </span>
            ) : (
              "No trade-in selected"
            )}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
          </div>
        ) : !tradeIn ? (
          <div className="text-center py-8 text-gray-500">
            <AlertCircle className="h-12 w-12 mx-auto text-amber-500 mb-2" />
            <p>Trade-in information not available</p>
          </div>
        ) : (
          <div className="space-y-6">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="details" className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4" />
                  <span>Device Details</span>
                </TabsTrigger>
                <TabsTrigger value="evaluation" className="flex items-center gap-2">
                  <Clipboard className="h-4 w-4" />
                  <span>Evaluation</span>
                </TabsTrigger>
                <TabsTrigger value="history" className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span>History</span>
                </TabsTrigger>
              </TabsList>

              {/* Device Details Tab */}
              <TabsContent value="details" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Package className="h-5 w-5 text-gray-500" />
                      <h3 className="font-medium">Device Information</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                      <div className="text-sm text-gray-500">Type</div>
                      <div className="text-sm font-medium">{tradeIn.deviceType}</div>
                      
                      <div className="text-sm text-gray-500">Model</div>
                      <div className="text-sm font-medium">{tradeIn.deviceModel}</div>
                      
                      <div className="text-sm text-gray-500">Serial Number</div>
                      <div className="text-sm font-medium">{tradeIn.serialNumber || "N/A"}</div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <User className="h-5 w-5 text-gray-500" />
                      <h3 className="font-medium">Customer Information</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                      <div className="text-sm text-gray-500">User ID</div>
                      <div className="text-sm font-medium">{tradeIn.userId}</div>
                      
                      <div className="text-sm text-gray-500">Submitted Date</div>
                      <div className="text-sm font-medium">{formatDate(tradeIn.createdAt)}</div>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-5 w-5 text-gray-500" />
                    <h3 className="font-medium">Device Photos</h3>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {tradeIn.photoUrl ? (
                      <div className="relative group">
                        <img
                          src={`/uploads/${tradeIn.photoUrl}`}
                          alt="Device"
                          className="w-full h-40 object-cover rounded-md border"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-md">
                          <Button variant="secondary" size="sm">
                            <ImageIcon className="h-4 w-4 mr-1" /> View
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center h-40 border rounded-md bg-gray-50 text-gray-400">
                        No photos available
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              {/* Evaluation Tab */}
              <TabsContent value="evaluation" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border rounded-md p-4 space-y-3">
                    <h3 className="font-medium flex items-center gap-2">
                      <Star className="h-5 w-5 text-amber-500" />
                      Condition Score
                    </h3>
                    {tradeIn.ocrResults?.conditionScore ? (
                      <div className="text-center">
                        <div className="text-4xl font-bold">
                          {tradeIn.ocrResults.conditionScore}
                          <span className="text-base font-normal text-gray-500">/10</span>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">
                          AI-Generated Score
                        </p>
                      </div>
                    ) : (
                      <div className="text-center text-gray-500 py-6">
                        No condition score available
                      </div>
                    )}
                  </div>

                  <div className="border rounded-md p-4 space-y-3">
                    <h3 className="font-medium flex items-center gap-2">
                      <DollarSign className="h-5 w-5 text-green-500" />
                      Trade-In Value
                    </h3>
                    <div className="text-center">
                      <div className="text-4xl font-bold">
                        ${tradeIn.evaluationValue?.toFixed(2) || "0.00"}
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        {tradeIn.status === "approved" || tradeIn.status === "completed"
                          ? "Approved Value"
                          : tradeIn.status === "rejected"
                          ? "Rejected"
                          : "Estimated Value"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border rounded-md p-4 space-y-3">
                  <h3 className="font-medium">Device Analysis</h3>
                  <p className="text-sm text-gray-600">
                    {tradeIn.ocrResults?.description || "No device analysis available."}
                  </p>
                </div>
                
                {tradeIn.featureChecklist && Object.keys(tradeIn.featureChecklist).length > 0 && (
                  <div className="border rounded-md p-4 space-y-3">
                    <h3 className="font-medium">Feature Checklist</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {Object.entries(tradeIn.featureChecklist).map(([key, value]) => (
                        <div key={key} className="flex items-center space-x-2">
                          {value ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          ) : (
                            <XCircle className="h-4 w-4 text-red-500" />
                          )}
                          <span className="text-sm">{key}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </TabsContent>

              {/* History Tab */}
              <TabsContent value="history" className="space-y-4 mt-4">
                <div className="border rounded-md p-4">
                  <h3 className="font-medium mb-4">Status Timeline</h3>
                  <div className="space-y-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 h-10 w-10 flex items-center justify-center rounded-full bg-blue-100">
                        <CalendarPlus className="h-5 w-5 text-blue-600" />
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium">Trade-in Created</div>
                        <div className="text-sm text-gray-500">{formatDate(tradeIn.createdAt)}</div>
                        <div className="text-sm mt-1">User submitted the trade-in request</div>
                      </div>
                    </div>

                    {tradeIn.status !== "pending" && (
                      <div className="flex items-start">
                        <div className="flex-shrink-0 h-10 w-10 flex items-center justify-center rounded-full bg-amber-100">
                          <ClipboardCheck className="h-5 w-5 text-amber-600" />
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium">Trade-in Reviewed</div>
                          <div className="text-sm text-gray-500">{formatDate(tradeIn.updatedAt)}</div>
                          <div className="text-sm mt-1">
                            Admin reviewed and {tradeIn.status} the trade-in
                          </div>
                        </div>
                      </div>
                    )}

                    {tradeIn.status === "completed" && (
                      <div className="flex items-start">
                        <div className="flex-shrink-0 h-10 w-10 flex items-center justify-center rounded-full bg-green-100">
                          <CheckCircle2 className="h-5 w-5 text-green-600" />
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium">Trade-in Completed</div>
                          <div className="text-sm text-gray-500">{formatDate(tradeIn.updatedAt)}</div>
                          <div className="text-sm mt-1">
                            Trade-in has been completed and payment processed
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="border rounded-md p-4">
                  <h3 className="font-medium mb-3">Admin Comments</h3>
                  <div className="text-sm text-gray-600">
                    {tradeIn.adminComment ? (
                      <div className="bg-gray-50 p-3 rounded border">
                        {tradeIn.adminComment}
                      </div>
                    ) : (
                      <p className="italic text-gray-500">No admin comments available</p>
                    )}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Icons needed that aren't imported at the top
const DollarSign = (props) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 2v20" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
);

const CalendarPlus = (props) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8" />
    <path d="M16 2v4" />
    <path d="M8 2v4" />
    <path d="M3 10h18" />
    <path d="M18 16h6" />
    <path d="M21 13v6" />
  </svg>
);

const ClipboardCheck = (props) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
    <path d="M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2H9z" />
    <path d="m9 14 2 2 4-4" />
  </svg>
);