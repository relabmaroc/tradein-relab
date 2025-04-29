import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/components/auth/auth-provider";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { LifeBuoy, MessageSquare, Phone, Mail } from "lucide-react";

const supportSchema = z.object({
  subject: z.string().min(3, { message: "Subject must be at least 3 characters" }),
  message: z.string().min(10, { message: "Message must be at least 10 characters" }),
});

type SupportFormValues = z.infer<typeof supportSchema>;

export default function Support() {
  const { isAuthenticated, openLoginModal, user } = useAuth();
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);

  const form = useForm<SupportFormValues>({
    resolver: zodResolver(supportSchema),
    defaultValues: {
      subject: "",
      message: "",
    },
  });

  // Submit support ticket mutation
  const submitTicketMutation = useMutation({
    mutationFn: async (data: SupportFormValues) => {
      if (!isAuthenticated) {
        throw new Error("Authentication required");
      }
      
      const response = await apiRequest('POST', '/api/support-tickets', data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Support ticket submitted",
        description: "We've received your request and will get back to you soon.",
      });
      setSubmitted(true);
      form.reset();
    },
    onError: (error: Error) => {
      if (error.message === "Authentication required") {
        toast({
          title: "Authentication required",
          description: "Please sign in to submit a support ticket.",
        });
        openLoginModal();
      } else {
        toast({
          title: "Submission failed",
          description: error.message || "There was an error submitting your support ticket. Please try again.",
          variant: "destructive",
        });
      }
    },
  });

  const onSubmit = (values: SupportFormValues) => {
    if (!isAuthenticated) {
      openLoginModal();
      return;
    }
    
    submitTicketMutation.mutate(values);
  };

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900">Support</h1>
      
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Support Contact Information */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <LifeBuoy className="h-5 w-5 mr-2 text-primary-600" />
                Help Center
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500">
                Browse our knowledge base and frequently asked questions.
              </p>
              <Button variant="link" className="mt-2 p-0 h-auto">
                Visit Help Center
              </Button>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Phone className="h-5 w-5 mr-2 text-primary-600" />
                Phone Support
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500">
                Call our customer service team for immediate assistance.
              </p>
              <p className="text-sm font-medium mt-2">
                1-800-TRADE-IN
              </p>
              <p className="text-xs text-gray-500">
                Available Monday-Friday, 9AM-5PM EST
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Mail className="h-5 w-5 mr-2 text-primary-600" />
                Email Support
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500">
                Send an email to our support team for non-urgent inquiries.
              </p>
              <p className="text-sm font-medium mt-2">
                support@tradein.com
              </p>
              <p className="text-xs text-gray-500">
                Typical response time: 24-48 hours
              </p>
            </CardContent>
          </Card>
        </div>
        
        {/* Support Ticket Form */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <MessageSquare className="h-5 w-5 mr-2 text-primary-600" />
                Submit a Support Ticket
              </CardTitle>
            </CardHeader>
            <CardContent>
              {submitted ? (
                <div className="bg-green-50 p-4 rounded-md">
                  <div className="flex">
                    <div className="flex-shrink-0">
                      <LifeBuoy className="h-5 w-5 text-green-400" />
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-green-800">
                        Ticket Submitted
                      </h3>
                      <div className="mt-2 text-sm text-green-700">
                        <p>
                          Thank you for your message. Our support team will review your request and get back to you as soon as possible.
                        </p>
                      </div>
                      <div className="mt-4">
                        <Button
                          type="button"
                          onClick={() => setSubmitted(false)}
                          size="sm"
                          className="bg-green-100 text-green-800 hover:bg-green-200"
                        >
                          Submit Another Request
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    {!isAuthenticated && (
                      <div className="bg-yellow-50 p-4 rounded-md mb-4">
                        <div className="flex">
                          <div className="ml-3">
                            <p className="text-sm text-yellow-700">
                              Please{" "}
                              <Button 
                                variant="link" 
                                className="p-0 h-auto text-yellow-800 font-semibold underline"
                                onClick={openLoginModal}
                              >
                                sign in
                              </Button>{" "}
                              to submit a support ticket.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    <FormField
                      control={form.control}
                      name="subject"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Subject</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="Brief description of your issue" 
                              {...field}
                              disabled={!isAuthenticated || submitTicketMutation.isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="message"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Message</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Please provide details about your issue or question" 
                              rows={6}
                              {...field}
                              disabled={!isAuthenticated || submitTicketMutation.isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="flex justify-end">
                      <Button 
                        type="submit"
                        disabled={!isAuthenticated || submitTicketMutation.isPending}
                      >
                        {submitTicketMutation.isPending ? "Submitting..." : "Submit Ticket"}
                      </Button>
                    </div>
                  </form>
                </Form>
              )}
            </CardContent>
          </Card>
          
          <div className="mt-6">
            <h3 className="text-lg font-medium text-gray-900">Frequently Asked Questions</h3>
            <div className="mt-4 space-y-4">
              <div>
                <h4 className="text-sm font-medium text-gray-900">How long does the trade-in evaluation process take?</h4>
                <p className="mt-1 text-sm text-gray-500">
                  The online evaluation typically takes 5-10 minutes. Once approved, in-person verification takes about 15-30 minutes at a trade-in location.
                </p>
              </div>
              
              <div>
                <h4 className="text-sm font-medium text-gray-900">What devices are eligible for trade-in?</h4>
                <p className="mt-1 text-sm text-gray-500">
                  We accept smartphones, tablets, laptops, and smartwatches from major manufacturers like Apple, Samsung, Google, and Microsoft, typically up to 5 years old.
                </p>
              </div>
              
              <div>
                <h4 className="text-sm font-medium text-gray-900">How is my trade-in value determined?</h4>
                <p className="mt-1 text-sm text-gray-500">
                  Values are determined based on the device model, specifications, condition, and current market demand. Our system uses AI to analyze images and your responses to provide an accurate estimate.
                </p>
              </div>
              
              <div>
                <h4 className="text-sm font-medium text-gray-900">What happens if my device is rejected during in-person verification?</h4>
                <p className="mt-1 text-sm text-gray-500">
                  If your device doesn't match the condition described, we'll provide an adjusted offer based on its actual condition. You can then accept the new offer or keep your device.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
