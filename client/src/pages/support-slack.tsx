import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { MessageCircle, Send, Loader2 } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";

// Composants UI
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

// Schéma de validation pour le formulaire de support
const supportFormSchema = z.object({
  subject: z
    .string()
    .min(3, { message: "Le sujet doit comporter au moins 3 caractères" })
    .max(100, { message: "Le sujet ne peut pas dépasser 100 caractères" }),
  message: z
    .string()
    .min(10, { message: "Le message doit comporter au moins 10 caractères" })
    .max(1000, { message: "Le message ne peut pas dépasser 1000 caractères" }),
});

// Types
type SupportFormValues = z.infer<typeof supportFormSchema>;
type Message = {
  id: string;
  ts: string;
  userId: number;
  username: string;
  subject: string;
  message: string;
  createdAt: string;
  isFromStaff: boolean;
  parentMessageId?: string;
};

export default function SupportPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState<"form" | "history">("form");

  // Formulaire de support
  const form = useForm<SupportFormValues>({
    resolver: zodResolver(supportFormSchema),
    defaultValues: {
      subject: "",
      message: "",
    },
  });

  // Requête pour obtenir l'historique des messages
  const { data: messageHistory, isLoading } = useQuery({
    queryKey: ["/api/support/history"],
    queryFn: () => apiRequest("GET", "/api/support/history").then(res => res.json()),
    enabled: viewMode === "history",
  });

  // Mutation pour envoyer un message de support
  const supportMutation = useMutation({
    mutationFn: async (data: SupportFormValues) => {
      return apiRequest("POST", "/api/support/message", data).then(res => res.json());
    },
    onSuccess: () => {
      toast({
        title: "Message envoyé",
        description: "Votre message a été transmis à notre équipe de support.",
      });
      form.reset();
      // Rafraîchir l'historique des messages
      queryClient.invalidateQueries({ queryKey: ["/api/support/history"] });
      setViewMode("history");
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: `Impossible d'envoyer votre message: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Soumission du formulaire
  const onSubmit = (data: SupportFormValues) => {
    supportMutation.mutate(data);
  };

  // Formatage de la date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  };

  return (
    <div className="container py-8 max-w-4xl mx-auto">
      <Card className="mb-8">
        <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Support client</CardTitle>
              <CardDescription className="text-white/80 mt-1">
                Contactez notre équipe pour obtenir de l'aide
              </CardDescription>
            </div>
            <div className="flex space-x-2">
              <Button
                variant={viewMode === "form" ? "secondary" : "ghost"}
                onClick={() => setViewMode("form")}
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                Nouveau message
              </Button>
              <Button
                variant={viewMode === "history" ? "secondary" : "ghost"}
                onClick={() => setViewMode("history")}
              >
                Historique
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {viewMode === "form" ? (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sujet</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Ex: Question sur mon évaluation"
                          {...field}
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
                          placeholder="Décrivez votre problème en détail..."
                          className="min-h-[150px]"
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
                    disabled={supportMutation.isPending}
                    className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                  >
                    {supportMutation.isPending ? (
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
          ) : (
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Historique de vos conversations</h3>
              <Separator />
              <ScrollArea className="h-[400px] pr-4">
                {isLoading ? (
                  <div className="flex justify-center items-center h-[350px]">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                  </div>
                ) : messageHistory?.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <MessageCircle className="h-12 w-12 mx-auto mb-3 opacity-20" />
                    <p>Vous n'avez pas encore de conversation avec notre équipe</p>
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => setViewMode("form")}
                    >
                      Démarrer une conversation
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {messageHistory?.map((message: Message) => (
                      <div key={message.id} className="space-y-2">
                        <div className={`flex ${message.isFromStaff ? 'justify-start' : 'justify-end'}`}>
                          <div
                            className={`max-w-[80%] rounded-lg p-4 ${
                              message.isFromStaff
                                ? "bg-muted"
                                : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white"
                            }`}
                          >
                            {!message.parentMessageId && (
                              <div className="mb-2">
                                <p className="font-semibold">{message.subject}</p>
                                <p className="text-xs opacity-70">
                                  {formatDate(message.createdAt)}
                                </p>
                              </div>
                            )}
                            <p className="whitespace-pre-wrap">{message.message}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Comment ça marche</CardTitle>
          <CardDescription>
            Informations sur notre système de support client
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-muted p-4 rounded-lg">
              <h3 className="font-medium mb-2">1. Envoyez votre message</h3>
              <p className="text-sm text-muted-foreground">
                Décrivez clairement votre problème ou votre question dans le formulaire.
              </p>
            </div>
            <div className="bg-muted p-4 rounded-lg">
              <h3 className="font-medium mb-2">2. Nous recevons votre demande</h3>
              <p className="text-sm text-muted-foreground">
                Notre équipe est notifiée immédiatement et examine votre demande.
              </p>
            </div>
            <div className="bg-muted p-4 rounded-lg">
              <h3 className="font-medium mb-2">3. Vous recevez une réponse</h3>
              <p className="text-sm text-muted-foreground">
                Consultez l'historique pour voir notre réponse, généralement sous 24h.
              </p>
            </div>
          </div>
          <p className="text-muted-foreground text-sm">
            Pour toute urgence, vous pouvez également nous contacter par téléphone au (01) 23 45 67 89.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}