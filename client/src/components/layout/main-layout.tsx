import { ReactNode } from "react";
import Header from "./header";
import { TawkWidget } from "./tawk-widget";
import { TawkFloatingButton } from "./tawk-floating-button";

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Intégration invisible du widget Tawk.to */}
      <TawkWidget />
      
      {/* Bouton flottant pour ouvrir le chat Tawk.to */}
      <TawkFloatingButton />
      
      <Header />
      <main className="flex-1">
        {children}
      </main>
      <footer className="border-t py-6 md:py-8">
        <div className="container flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="text-center md:text-left text-sm text-gray-500">
            &copy; {new Date().getFullYear()} Trade-In Evaluation. Tous droits réservés.
          </div>
          <div className="flex items-center gap-4">
            <p className="text-sm text-gray-500">
              Plateforme d'évaluation de trade-in propulsée par l'IA
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}