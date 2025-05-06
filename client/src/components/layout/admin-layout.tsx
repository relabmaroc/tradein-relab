import { Link } from "wouter";
import MainLayout from "@/components/layout/main-layout";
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
  Settings
} from "lucide-react";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  return (
    <MainLayout>
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex flex-col md:flex-row gap-6">
          {/* Sidebar Navigation */}
          <div className="w-full md:w-64 flex-shrink-0">
            <Card>
              <CardContent className="p-0">
                <nav className="flex flex-col">
                  <SidebarLink href="/admin" icon={LayoutDashboard}>
                    Dashboard
                  </SidebarLink>
                  <SidebarLink href="/admin/validations" icon={FileCheck}>
                    Validations
                  </SidebarLink>
                  <SidebarLink href="/admin/users" icon={Users}>
                    Utilisateurs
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
          <div className="flex-1">
            {children}
          </div>
        </div>
      </div>
    </MainLayout>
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