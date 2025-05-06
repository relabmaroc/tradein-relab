import { useLocation } from 'wouter';
import { MessageCircle } from 'lucide-react';
import { Button } from './button';

/**
 * Composant TawkButton qui intègre la fonctionnalité Tawk.to dans un bouton
 * Ce composant a été simplifié pour rediriger vers la page Tawk.to dédiée
 */
export function TawkButton({ 
  variant = 'default', 
  size = 'default',
  showIcon = true,
  text = 'Chat Support',
  className = '',
}: { 
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link',
  size?: 'default' | 'sm' | 'lg' | 'icon',
  showIcon?: boolean,
  text?: string,
  className?: string,
}) {
  const [_, setLocation] = useLocation();

  // Fonction pour rediriger vers la page dédiée Tawk.to
  const openTawkPage = () => {
    setLocation('/support/tawk');
  };

  return (
    <Button 
      onClick={openTawkPage} 
      variant={variant} 
      size={size}
      className={className}
    >
      {showIcon && <MessageCircle className="h-4 w-4 mr-2" />}
      {text}
    </Button>
  );
}