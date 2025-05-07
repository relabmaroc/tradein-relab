import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { X, Send, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface TicketSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Schéma de validation pour le formulaire de ticket
const ticketFormSchema = z.object({
  subject: z
    .string()
    .min(3, { message: "Le sujet doit comporter au moins 3 caractères" })
    .max(100, { message: "Le sujet ne peut pas dépasser 100 caractères" }),
  message: z
    .string()
    .min(10, { message: "Le message doit comporter au moins 10 caractères" })
    .max(1000, { message: "Le message ne peut pas dépasser 1000 caractères" }),
});

type TicketFormValues = z.infer<typeof ticketFormSchema>;

export function TicketSupportModal({ isOpen, onClose }: TicketSupportModalProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [submitted, setSubmitted] = useState(false);

  const form = useForm<TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    defaultValues: {
      subject: "",
      message: "",
    },
  });

  // Mutation pour soumettre un ticket
  const submitTicketMutation = useMutation({
    mutationFn: async (data: TicketFormValues) => {
      const response = await apiRequest("POST", "/api/support-tickets", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Ticket envoyé",
        description: "Nous avons bien reçu votre demande et vous répondrons dans les plus brefs délais.",
      });
      setSubmitted(true);
      queryClient.invalidateQueries({ queryKey: ["/api/support-tickets"] });
      form.reset();
      setTimeout(() => {
        onClose();
        setSubmitted(false);
      }, 2000);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur lors de l'envoi",
        description: error.message || "Une erreur est survenue lors de l'envoi de votre ticket. Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: TicketFormValues) => {
    submitTicketMutation.mutate(data);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>Nouveau Ticket de Support</DialogTitle>
          <button
            onClick={onClose}
            className="rounded-full h-6 w-6 inline-flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X size={18} />
          </button>
        </DialogHeader>

        {submitted ? (
          <div className="py-6 text-center">
            <div className="mx-auto bg-green-100 text-green-800 rounded-full w-12 h-12 flex items-center justify-center mb-4">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900">Ticket envoyé avec succès!</h3>
            <p className="mt-2 text-sm text-gray-500">
              Notre équipe de support vous répondra dans les plus brefs délais.
            </p>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="subject"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sujet</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: Problème avec mon évaluation" {...field} />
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
                    <FormLabel>Votre message</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Décrivez votre problème en détail..."
                        className="min-h-[120px]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={submitTicketMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {submitTicketMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Envoi en cours...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Envoyer
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}