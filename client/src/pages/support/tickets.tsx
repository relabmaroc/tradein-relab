import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Link } from 'wouter';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Ticket, Clock, CheckCircle, AlertCircle, MessageSquare, RefreshCcw } from 'lucide-react';

// Définir les schémas et types
const ticketSchema = z.object({
  subject: z.string().min(5, { message: 'Le sujet doit comporter au moins 5 caractères' }),
  description: z.string().min(10, { message: 'La description doit comporter au moins 10 caractères' }),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
});

type TicketFormValues = z.infer<typeof ticketSchema>;

interface SupportTicket {
  id: number;
  userId: number;
  subject: string;
  description: string;
  status: 'open' | 'pending' | 'closed' | 'reopened';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  assignedTo?: number;
}

export default function SupportTicketsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isNewTicketOpen, setIsNewTicketOpen] = useState(false);

  // Formulaire pour un nouveau ticket
  const form = useForm<TicketFormValues>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      subject: '',
      description: '',
      priority: 'medium',
    },
  });

  // Récupérer les tickets existants
  const { data: tickets, isLoading } = useQuery<SupportTicket[]>({
    queryKey: ['/api/support/my-tickets'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/support/my-tickets');
      return res.json();
    },
  });

  // Mutation pour créer un nouveau ticket
  const createTicketMutation = useMutation({
    mutationFn: async (ticketData: TicketFormValues) => {
      const res = await apiRequest('POST', '/api/support/tickets', ticketData);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: 'Ticket créé',
        description: 'Votre ticket de support a été créé avec succès.',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/support/my-tickets'] });
      setIsNewTicketOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: 'Erreur',
        description: `Impossible de créer le ticket: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Gérer la soumission du formulaire
  const onSubmit = (data: TicketFormValues) => {
    createTicketMutation.mutate(data);
  };

  // Helper pour obtenir le badge de statut
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open':
        return <Badge variant="default" className="bg-blue-500">Ouvert</Badge>;
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">En attente</Badge>;
      case 'closed':
        return <Badge variant="outline" className="bg-gray-100 text-gray-800 border-gray-300">Fermé</Badge>;
      case 'reopened':
        return <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300">Réouvert</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  // Helper pour obtenir l'icône de priorité
  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'low':
        return <Badge variant="outline" className="bg-blue-50 text-blue-800 border-blue-200">Basse</Badge>;
      case 'medium':
        return <Badge variant="outline" className="bg-green-50 text-green-800 border-green-200">Moyenne</Badge>;
      case 'high':
        return <Badge variant="outline" className="bg-orange-50 text-orange-800 border-orange-200">Haute</Badge>;
      case 'urgent':
        return <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">Urgente</Badge>;
      default:
        return <Badge>{priority}</Badge>;
    }
  };

  // Helper pour formater les dates
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Tickets de support</h1>
          <p className="text-muted-foreground">Gérez vos demandes d'assistance</p>
        </div>
        <Dialog open={isNewTicketOpen} onOpenChange={setIsNewTicketOpen}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-br from-blue-500 to-indigo-600">
              <MessageSquare className="mr-2 h-4 w-4" />
              Nouveau ticket
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[525px]">
            <DialogHeader>
              <DialogTitle>Créer un nouveau ticket de support</DialogTitle>
              <DialogDescription>
                Décrivez votre problème ou votre question en détail pour que nous puissions mieux vous aider.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sujet</FormLabel>
                      <FormControl>
                        <Input placeholder="Sujet de votre demande" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Décrivez votre problème en détail..."
                          className="resize-none min-h-[120px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priorité</FormLabel>
                      <FormControl>
                        <select
                          className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          {...field}
                        >
                          <option value="low">Basse</option>
                          <option value="medium">Moyenne</option>
                          <option value="high">Haute</option>
                          <option value="urgent">Urgente</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsNewTicketOpen(false)}>
                    Annuler
                  </Button>
                  <Button type="submit" disabled={createTicketMutation.isPending}>
                    {createTicketMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Envoyer
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Separator className="my-6" />

      {isLoading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : tickets && tickets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {tickets.map((ticket) => (
            <Card key={ticket.id} className="overflow-hidden">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg font-bold line-clamp-1">
                    {ticket.subject}
                  </CardTitle>
                  {getStatusBadge(ticket.status)}
                </div>
                <CardDescription className="flex items-center mt-1 text-xs">
                  <Clock className="h-3 w-3 mr-1" />
                  {formatDate(ticket.createdAt)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm line-clamp-3">{ticket.description}</p>
                <div className="flex items-center mt-3">
                  <Ticket className="h-4 w-4 mr-1 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground mr-2">ID: {ticket.id}</span>
                  {getPriorityBadge(ticket.priority)}
                </div>
              </CardContent>
              <CardFooter className="bg-muted/50 py-2 px-6 flex justify-between">
                <span className="text-xs text-muted-foreground">
                  {ticket.status === 'closed' 
                    ? `Fermé le ${ticket.closedAt ? formatDate(ticket.closedAt) : 'N/A'}`
                    : `Mis à jour le ${formatDate(ticket.updatedAt)}`}
                </span>
                <Link href={`/support/tickets/${ticket.id}`}>
                  <Button variant="link" size="sm" className="p-0 h-auto text-blue-600">
                    Voir les détails
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <div className="bg-muted p-8 rounded-lg inline-block mb-4">
            <Ticket className="h-10 w-10 text-muted-foreground mx-auto" />
          </div>
          <h3 className="text-lg font-medium">Aucun ticket de support</h3>
          <p className="text-muted-foreground mt-1 mb-6">
            Vous n'avez pas encore créé de ticket de support. Cliquez sur "Nouveau ticket" pour commencer.
          </p>
          <Button onClick={() => setIsNewTicketOpen(true)}>
            <MessageSquare className="mr-2 h-4 w-4" />
            Créer un ticket
          </Button>
        </div>
      )}
    </div>
  );
}