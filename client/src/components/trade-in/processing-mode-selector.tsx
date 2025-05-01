import { useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Zap, Clock, BadgeCheck, Loader2 } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface ProcessingModeSelectorProps {
  tradeInId: number;
  onProcessed: (result: any) => void;
}

export function ProcessingModeSelector({ tradeInId, onProcessed }: ProcessingModeSelectorProps) {
  const [selectedMode, setSelectedMode] = useState<string>("real_time_diagnostic");
  const { toast } = useToast();
  
  const processMutation = useMutation({
    mutationFn: async () => {
      if (selectedMode === "real_time_diagnostic") {
        const res = await apiRequest("POST", `/api/trade-ins/${tradeInId}/process-real-time`);
        return res.json();
      } else if (selectedMode === "admin_validation") {
        // Update the trade-in status to pending for admin review
        const res = await apiRequest("PATCH", `/api/trade-ins/${tradeInId}`, {
          status: "pending_review"
        });
        return res.json();
      }
      return null;
    },
    onSuccess: (data) => {
      if (data) {
        if (selectedMode === "real_time_diagnostic") {
          toast({
            title: "Processing complete",
            description: "Your trade-in has been processed successfully.",
          });
        } else {
          toast({
            title: "Submitted for review",
            description: "Your trade-in has been submitted for admin review. You'll be notified when it's processed.",
          });
        }
        onProcessed(data);
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Processing failed",
        description: error.message || "There was a problem processing your trade-in.",
        variant: "destructive",
      });
    },
  });
  
  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="text-center">Choose Processing Mode</CardTitle>
        <CardDescription className="text-center">
          Select how you want your trade-in to be evaluated
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="real_time_diagnostic" onValueChange={setSelectedMode}>
          <TabsList className="grid grid-cols-2 mb-8">
            <TabsTrigger value="real_time_diagnostic">Real-Time Diagnostic</TabsTrigger>
            <TabsTrigger value="admin_validation">Admin Validation</TabsTrigger>
          </TabsList>
          
          <TabsContent value="real_time_diagnostic">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Real-Time Diagnostic</CardTitle>
                </div>
                <CardDescription>
                  Get instant evaluation of your device based on AI analysis of photos and specifications.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <ul className="list-disc list-inside text-sm space-y-1">
                  <li>Immediate results - no waiting for manual review</li>
                  <li>AI-powered analysis of device condition</li>
                  <li>Automatic evaluation based on current market data</li>
                  <li>Instant trade-in value calculation</li>
                </ul>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="admin_validation">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <BadgeCheck className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Admin Validation</CardTitle>
                </div>
                <CardDescription>
                  Submit your trade-in for expert review by our administrator team.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <ul className="list-disc list-inside text-sm space-y-1">
                  <li>Detailed expert evaluation of your device</li>
                  <li>Manual review of photos and specifications</li>
                  <li>Personalized trade-in value assessment</li>
                  <li>Typically processed within 24-48 hours</li>
                </ul>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </CardContent>
      <CardFooter className="flex justify-center">
        <Button 
          className={cn(
            "w-full max-w-xs transition-all",
            selectedMode === "real_time_diagnostic" ? "bg-gradient-to-r from-blue-600 to-indigo-600" : ""
          )}
          onClick={() => processMutation.mutate()}
          disabled={processMutation.isPending}
        >
          {processMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Processing...
            </>
          ) : selectedMode === "real_time_diagnostic" ? (
            <>
              <Zap className="h-4 w-4 mr-2" />
              Process Now
            </>
          ) : (
            <>
              <Clock className="h-4 w-4 mr-2" />
              Submit for Review
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}