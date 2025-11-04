import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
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
  Euro,
  Shield,
  Wrench
} from "lucide-react";

interface AdminLayoutProps {
  children: React.ReactNode;
}

interface User {
  id: number;
  username: string;
  role: string;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const { data: user } = useQuery<User>({
    queryKey: ["/api/auth/me"],
  });

  const userRole = user?.role || 'client';
  const isAdmin = userRole === 'admin';
  const isManager = userRole === 'mid_admin';
  const isAdminOrManager = isAdmin || isManager;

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
                {/* Dashboard - Admin seulement */}
                {isAdmin && (
                  <SidebarLink href="/admin" icon={LayoutDashboard}>
                    Dashboard Admin
                  </SidebarLink>
                )}
                
                {/* Dashboard Manager - mid_admin */}
                {isManager && (
                  <SidebarLink href="/admin/mid" icon={LayoutDashboard}>
                    Dashboard Manager
                  </SidebarLink>
                )}
                
                {/* Estimations - Admin et Manager */}
                {isAdminOrManager && (
                  <SidebarLink href="/admin/estimations" icon={FileCheck}>
                    Estimations en attente
                  </SidebarLink>
                )}
                
                {/* Utilisateurs - Admin seulement */}
                {isAdmin && (
                  <SidebarLink href="/admin/users" icon={Users}>
                    Utilisateurs
                  </SidebarLink>
                )}
                
                {/* Pricing - Admin et Manager */}
                {isAdminOrManager && (
                  <SidebarLink href="/admin/pricing-rules" icon={Euro}>
                    Règles de Pricing
                  </SidebarLink>
                )}
                
                {/* Repairs - Admin et Manager */}
                {isAdminOrManager && (
                  <SidebarLink href="/admin/repairs" icon={Wrench}>
                    Réparations
                  </SidebarLink>
                )}
                
                {/* Rapports Crédits - Admin seulement */}
                {isAdmin && (
                  <SidebarLink href="/admin/credit-report" icon={Coins}>
                    Rapports Crédits
                  </SidebarLink>
                )}
                
                {/* Configuration Validation - Manager et Admin */}
                {isAdminOrManager && (
                  <SidebarLink href="/admin/config/validation" icon={Shield}>
                    Configuration Validation
                  </SidebarLink>
                )}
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