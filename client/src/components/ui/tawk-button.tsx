import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MessageCircle } from "lucide-react";
import { ChatSupportModal } from "@/components/chat/chat-support-modal";

interface TawkButtonProps {
  text?: string;
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
  showIcon?: boolean;
}

/**
 * Composant TawkButton qui ouvre une fenêtre de chat directement dans l'application
 * au lieu d'ouvrir une nouvelle fenêtre ou rediriger l'utilisateur
 */
export function TawkButton({
  text = "Chat Support",
  variant = "default",
  size = "default",
  className = "",
  showIcon = true
}: TawkButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const openChatModal = () => {
    setIsModalOpen(true);
  };

  return (
    <>
      <Button 
        onClick={openChatModal} 
        variant={variant} 
        size={size}
        className={className}
      >
        {showIcon && <MessageCircle className="h-4 w-4 mr-2" />}
        {text}
      </Button>

      <ChatSupportModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}