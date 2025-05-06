import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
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
import { LifeBuoy, MessageSquare, Phone, Mail, Headphones, Ticket, ArrowRight, MessageCircle, HeadphonesIcon } from "lucide-react";
import { TawkButton } from "@/components/ui/tawk-button";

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
          <Card className="overflow-hidden">
            <CardHeader className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
              <CardTitle className="flex items-center">
                <Ticket className="h-5 w-5 mr-2" />
                Tickets de Support
              </CardTitle>
              <CardDescription className="text-blue-100">
                Gérer vos demandes d'assistance
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="text-sm text-gray-600">
                Créez et suivez vos tickets de support dans notre nouveau système de gestion de tickets.
              </p>
            </CardContent>
            <CardFooter className="bg-muted/50 py-2 flex justify-end">
              <Link href="/support/tickets">
                <Button variant="outline" size="sm" className="text-blue-600">
                  Voir mes tickets <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              </Link>
            </CardFooter>
          </Card>
          
          <Card className="overflow-hidden">
            <CardHeader className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
              <CardTitle className="flex items-center">
                <Headphones className="h-5 w-5 mr-2" />
                Chat Support en Direct
              </CardTitle>
              <CardDescription className="text-emerald-100">
                Assistance immédiate via Tawk.to
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="text-sm text-gray-600">
                Discutez immédiatement avec notre équipe de support via notre système de chat en direct intégré avec Tawk.to.
              </p>
            </CardContent>
            <CardFooter className="bg-muted/50 py-2 flex justify-end">
              {/* Intégration du bouton Tawk.to qui ouvre directement le chat */}
              <TawkButton 
                variant="outline" 
                size="sm" 
                className="text-emerald-600"
                text="Démarrer un chat" 
                showIcon={false}
              />
            </CardFooter>
          </Card>
          
          <Card className="overflow-hidden">
            <CardHeader className="bg-gradient-to-br from-purple-500 to-indigo-600 text-white">
              <CardTitle className="flex items-center">
                <MessageCircle className="h-5 w-5 mr-2" />
                Support Slack
              </CardTitle>
              <CardDescription className="text-purple-100">
                Nouvelle interface simplifiée
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="text-sm text-gray-600">
                Utilisez notre nouvelle interface Slack pour communiquer directement avec l'équipe de support.
              </p>
            </CardContent>
            <CardFooter className="bg-muted/50 py-2 flex justify-end">
              <Link href="/support/slack">
                <Button variant="outline" size="sm" className="text-purple-600">
                  Accéder à Slack <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              </Link>
            </CardFooter>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <LifeBuoy className="h-5 w-5 mr-2 text-primary-600" />
                Centre d'Aide
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500">
                Parcourez notre base de connaissances et nos questions fréquemment posées.
              </p>
              <Button variant="link" className="mt-2 p-0 h-auto">
                Visiter le Centre d'Aide
              </Button>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Phone className="h-5 w-5 mr-2 text-primary-600" />
                Support Téléphonique
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500">
                Appelez notre service client pour une assistance immédiate.
              </p>
              <p className="text-sm font-medium mt-2">
                1-800-TRADE-IN
              </p>
              <p className="text-xs text-gray-500">
                Disponible du lundi au vendredi, de 9h à 17h
              </p>
            </CardContent>
          </Card>
          
          <Card className="overflow-hidden">
            <CardHeader className="bg-gradient-to-br from-amber-500 to-yellow-600 text-white">
              <CardTitle className="flex items-center">
                <HeadphonesIcon className="h-5 w-5 mr-2" />
                Support Tawk.to
              </CardTitle>
              <CardDescription className="text-amber-100">
                Interface de chat moderne
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="text-sm text-gray-600">
                Essayez notre nouvelle interface de chat Tawk.to pour une assistance immédiate et personnalisée.
              </p>
            </CardContent>
            <CardFooter className="bg-muted/50 py-2 flex justify-end">
              <Link href="/support/tawk">
                <Button variant="outline" size="sm" className="text-amber-600">
                  Accéder à Tawk.to <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              </Link>
            </CardFooter>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Mail className="h-5 w-5 mr-2 text-primary-600" />
                Support Email
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500">
                Envoyez un email à notre équipe pour les demandes non urgentes.
              </p>
              <p className="text-sm font-medium mt-2">
                support@tradein.com
              </p>
              <p className="text-xs text-gray-500">
                Temps de réponse typique: 24-48 heures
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
                Soumettre un Ticket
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
                        Ticket Soumis
                      </h3>
                      <div className="mt-2 text-sm text-green-700">
                        <p>
                          Merci pour votre message. Notre équipe de support examinera votre demande et reviendra vers vous dès que possible.
                        </p>
                      </div>
                      <div className="mt-4">
                        <Button
                          type="button"
                          onClick={() => setSubmitted(false)}
                          size="sm"
                          className="bg-green-100 text-green-800 hover:bg-green-200"
                        >
                          Soumettre une autre demande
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
                              Veuillez{" "}
                              <Button 
                                variant="link" 
                                className="p-0 h-auto text-yellow-800 font-semibold underline"
                                onClick={openLoginModal}
                              >
                                vous connecter
                              </Button>{" "}
                              pour soumettre un ticket de support.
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
                          <FormLabel>Sujet</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="Brève description de votre problème" 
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
                              placeholder="Veuillez fournir des détails sur votre problème ou question" 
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
                        {submitTicketMutation.isPending ? "Envoi en cours..." : "Envoyer le ticket"}
                      </Button>
                    </div>
                  </form>
                </Form>
              )}
            </CardContent>
          </Card>
          
          <div className="mt-6">
            <h3 className="text-lg font-medium text-gray-900">Questions fréquemment posées</h3>
            <div className="mt-4 space-y-4">
              <div>
                <h4 className="text-sm font-medium text-gray-900">Combien de temps dure le processus d'évaluation de reprise ?</h4>
                <p className="mt-1 text-sm text-gray-500">
                  L'évaluation en ligne prend généralement 5 à 10 minutes. Une fois approuvée, la vérification en personne prend environ 15 à 30 minutes dans un centre de reprise.
                </p>
              </div>
              
              <div>
                <h4 className="text-sm font-medium text-gray-900">Quels appareils sont éligibles à la reprise ?</h4>
                <p className="mt-1 text-sm text-gray-500">
                  Nous acceptons les smartphones, tablettes, ordinateurs portables et montres connectées des principaux fabricants comme Apple, Samsung, Google et Microsoft, généralement jusqu'à 5 ans d'âge.
                </p>
              </div>
              
              <div>
                <h4 className="text-sm font-medium text-gray-900">Comment la valeur de reprise est-elle déterminée ?</h4>
                <p className="mt-1 text-sm text-gray-500">
                  Les valeurs sont déterminées en fonction du modèle de l'appareil, des spécifications, de l'état et de la demande actuelle du marché. Notre système utilise l'IA pour analyser les images et vos réponses afin de fournir une estimation précise.
                </p>
              </div>
              
              <div>
                <h4 className="text-sm font-medium text-gray-900">Que se passe-t-il si mon appareil est refusé lors de la vérification en personne ?</h4>
                <p className="mt-1 text-sm text-gray-500">
                  Si votre appareil ne correspond pas à l'état décrit, nous vous proposerons une offre ajustée en fonction de son état réel. Vous pourrez alors accepter la nouvelle offre ou conserver votre appareil.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
