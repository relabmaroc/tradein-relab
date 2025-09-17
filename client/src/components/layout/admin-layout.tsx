import { Link } from "wouter";
import Header from "@/components/layout/header";
import ChatSupportModal from "@/components/chat/chat-support-modal";
import { 
  Card, 
  CardContent 
} from "@/components/ui/card";
import {
  Coins,
  LineChart,
  LayoutDashboard,
  FileCheck, 
  Users,
  Settings,
  Euro
} from "lucide-react";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <ChatSupportModal />
      <Header />
      
      <div className="flex flex-1">
        {/* Sidebar Navigation */}
        <div className="w-64 flex-shrink-0 border-r bg-gray-50/40">
          <Card className="h-full rounded-none border-0">
            <CardContent className="p-0">
              <nav className="flex flex-col pt-6">
                <SidebarLink href="/admin" icon={LayoutDashboard}>
                  Dashboard
                </SidebarLink>
                <SidebarLink href="/admin/validations" icon={FileCheck}>
                  Validations
                </SidebarLink>
                <SidebarLink href="/admin/users" icon={Users}>
                  Utilisateurs
                </SidebarLink>
                <SidebarLink href="/admin/pricing-rules" icon={Euro}>
                  Règles de Pricing
                </SidebarLink>
                <SidebarLink href="/admin/credit-report" icon={Coins}>
                  Rapports Crédits
                </SidebarLink>
                <SidebarLink href="/admin/statistics" icon={LineChart}>
                  Statistiques
                </SidebarLink>
                <SidebarLink href="/admin/settings" icon={Settings}>
                  Paramètres
                </SidebarLink>
              </nav>
            </CardContent>
          </Card>
        </div>
        
        {/* Main Content */}
        <div className="flex-1 p-6">
          {children}
        </div>
      </div>
    </div>
  );
}

interface SidebarLinkProps {
  href: string;
  children: React.ReactNode;
  icon: React.ElementType;
}

function SidebarLink({ href, children, icon: Icon }: SidebarLinkProps) {
  return (
    <Link href={href}>
      <div className="flex items-center px-4 py-3 hover:bg-gray-100 transition-colors cursor-pointer">
        <Icon className="h-5 w-5 mr-3 text-primary-600" />
        <span className="text-sm font-medium">{children}</span>
      </div>
    </Link>
  );
}