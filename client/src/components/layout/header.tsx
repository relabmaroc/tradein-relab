import { Link } from "wouter";
import { useState, useEffect } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useQuery } from "@tanstack/react-query";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  Smartphone,
  User,
  ChevronDown,
  LogOut,
  Settings,
  Menu,
  X,
  Bell,
  ShieldAlert,
  BarChart,
  Users,
  FileText,
  PanelLeft,
  Headphones,
  Wrench,
  Building2,
  Store,
  Zap,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { NotificationBell } from "@/components/notifications/notification-bell";

export default function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  const [isMobile, setIsMobile] = useState(false);
  // Vérifier la taille de l'écran pour le mode mobile
  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkIsMobile();
    window.addEventListener("resize", checkIsMobile);
    
    return () => {
      window.removeEventListener("resize", checkIsMobile);
    };
  }, []);

  // Récupérer les initiales de l'utilisateur pour l'avatar
  const getUserInitials = () => {
    if (!user) return "?";
    
    const username = user.username;
    return username.charAt(0).toUpperCase();
  };

  // Générer les liens de navigation en fonction du rôle
  const getNavLinks = () => {
    const links = [];
    
    // Lien pour le super admin (global_admin)
    if (user?.role === "global_admin") {
      links.push(
        <NavigationMenuItem key="global-admin">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/global-admin">
              Administration Globale
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
      links.push(
        <NavigationMenuItem key="global-evaluation">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/evaluation">Nouvelle évaluation</Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
      links.push(
        <NavigationMenuItem key="global-quick-estimate">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/quick-estimate">Estimation rapide</Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
    }
    
    // Liens communs à tous les utilisateurs authentifiés
    if (isAuthenticated && user?.role !== "global_admin") {
      const isManagerRole = user?.role === "manager" || user?.role === "store_manager";

      if (!isManagerRole) {
        const dashboardHref = "/dashboard";
        links.push(
          <NavigationMenuItem key="dashboard">
            <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
              <Link href={dashboardHref}>
                Tableau de bord
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        );
      }
      
      if (user?.role !== "brand_manager" && !isManagerRole) {
        links.push(
          <NavigationMenuItem key="trade-ins">
            <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
              <Link href="/trade-ins">
                Mes trade-ins
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        );
      }
      
      if (user?.role === "commercial" || user?.role === "admin" || user?.role === "mid_admin" || user?.role === "brand_manager") {
        links.push(
          <NavigationMenuItem key="evaluation">
            <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
              <Link href="/evaluation">
                Nouvelle évaluation
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        );
        links.push(
          <NavigationMenuItem key="quick-estimate">
            <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
              <Link href="/quick-estimate">Estimation rapide</Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        );
      }

      if (user?.role === "manager" || user?.role === "store_manager") {
        links.push(
          <NavigationMenuItem key="manager-reporting">
            <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
              <Link href="/manager/reporting">
                Reporting
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        );
      }
      
      links.push(
        <NavigationMenuItem key="support">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/support">
              Support
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );

    }
    
    // Liens pour les administrateurs, middle-admins et admin validation
    if (user?.role === "admin" || user?.role === "mid_admin" || user?.role === "validation_admin") {
      links.push(
        <NavigationMenuItem key="admin-validations">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/admin/estimations">
              Validations
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
      
      if (user?.role !== "validation_admin") {
        links.push(
          <NavigationMenuItem key="admin-pricing">
            <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
              <Link href="/admin/pricing">Prix & Décotes</Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        );
        
        links.push(
          <NavigationMenuItem key="admin-market-kpi">
            <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
              <Link href="/admin/market-kpi">
                KPI Marché
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        );
        
        links.push(
          <NavigationMenuItem key="admin-test-config">
            <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
              <Link href="/admin/mid">
                Configuration des Tests
              </Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        );
      }
    }
    
    // Liens spécifiques aux admins uniquement
    if (user?.role === "admin") {
      links.push(
        <NavigationMenuItem key="admin-boutiques">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/admin/boutiques">
              Boutiques
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
      links.push(
        <NavigationMenuItem key="admin-users">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/admin/users-management">
              Utilisateurs
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
      
    }
    
    return links;
  };

  // Menu mobile
  const MobileMenu = () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden text-header-foreground hover:text-header-foreground/80 hover:bg-header-accent">
          <Menu className="h-6 w-6" />
          <span className="sr-only">Menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="bg-header border-header-border">
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between mb-6">
            <div className="font-semibold text-lg text-header-foreground">Trade-In Evaluation</div>
            <SheetClose asChild>
              <Button variant="ghost" size="icon" className="text-header-foreground hover:text-header-foreground/80 hover:bg-header-accent">
                <X className="h-5 w-5" />
              </Button>
            </SheetClose>
          </div>
          
          <div className="flex flex-col space-y-4">
            {!isAuthenticated ? (
              <>
                <SheetClose asChild>
                  <Button className="w-full" variant="default" asChild>
                    <Link href="/auth">Se connecter</Link>
                  </Button>
                </SheetClose>
              </>
            ) : (
              <>
                <div className="flex items-center mb-4 p-2 bg-header-accent rounded-lg">
                  <Avatar className="mr-2">
                    <AvatarFallback>{getUserInitials()}</AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col">
                    <span className="font-medium text-header-foreground">{user?.username}</span>
                    <span className="text-xs text-header-foreground/70">{user?.role}</span>
                  </div>
                </div>
                
                {user?.role === "global_admin" && (
                  <>
                    <div className="pt-2 pb-2">
                      <div className="text-sm font-medium text-header-foreground/70 pl-1">Super Admin</div>
                    </div>
                    
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                        <Link href="/global-admin">
                          <div className="flex items-center">
                            <Settings className="mr-2 h-4 w-4" />
                            Administration Globale
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                        <Link href="/evaluation">
                          <div className="flex items-center">
                            <Smartphone className="mr-2 h-4 w-4" />
                            Nouvelle évaluation
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                        <Link href="/quick-estimate">
                          <div className="flex items-center">
                            <Zap className="mr-2 h-4 w-4" />
                            Estimation rapide
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                  </>
                )}
                
                {user?.role !== "global_admin" && (
                  <>
                    {user?.role !== "manager" && user?.role !== "store_manager" && (
                      <SheetClose asChild>
                        <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                          <Link href="/dashboard">
                            <div className="flex items-center">
                              <BarChart className="mr-2 h-4 w-4" />
                              Tableau de bord
                            </div>
                          </Link>
                        </Button>
                      </SheetClose>
                    )}
                
                    {user?.role !== "brand_manager" && user?.role !== "manager" && user?.role !== "store_manager" && (
                      <SheetClose asChild>
                        <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                          <Link href="/trade-ins">
                            <div className="flex items-center">
                              <Smartphone className="mr-2 h-4 w-4" />
                              Mes trade-ins
                            </div>
                          </Link>
                        </Button>
                      </SheetClose>
                    )}
                    
                    {(user?.role === "commercial" || user?.role === "admin" || user?.role === "mid_admin" || user?.role === "brand_manager") && (
                      <>
                        <SheetClose asChild>
                          <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                            <Link href="/evaluation">
                              <div className="flex items-center">
                                <Smartphone className="mr-2 h-4 w-4" />
                                Nouvelle évaluation
                              </div>
                            </Link>
                          </Button>
                        </SheetClose>
                        <SheetClose asChild>
                          <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                            <Link href="/quick-estimate">
                              <div className="flex items-center">
                                <Zap className="mr-2 h-4 w-4" />
                                Estimation rapide
                              </div>
                            </Link>
                          </Button>
                        </SheetClose>
                      </>
                    )}

                    {(user?.role === "manager" || user?.role === "store_manager") && (
                      <SheetClose asChild>
                        <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                          <Link href="/manager/reporting">
                            <div className="flex items-center">
                              <BarChart className="mr-2 h-4 w-4" />
                              Reporting
                            </div>
                          </Link>
                        </Button>
                      </SheetClose>
                    )}
                    
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                        <Link href="/support">
                          <div className="flex items-center">
                            <Headphones className="mr-2 h-4 w-4" />
                            Support
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                    
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start text-header-foreground hover:text-header-foreground hover:bg-header-accent" asChild>
                        <Link href="/notifications">
                          <div className="flex items-center">
                            <Bell className="mr-2 h-4 w-4" />
                            Notifications
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                  </>
                )}
                
                {(user?.role === "admin" || user?.role === "mid_admin" || user?.role === "validation_admin") && (
                  <>
                    <div className="pt-2 pb-2">
                      <div className="text-sm font-medium text-header-foreground/70 pl-1">Administration</div>
                    </div>
                    
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start" asChild>
                        <Link href="/admin/trade-ins">
                          <div className="flex items-center">
                            <PanelLeft className="mr-2 h-4 w-4" />
                            Validations
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                    
                    {user?.role !== "validation_admin" && (
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start" asChild>
                        <Link href="/admin/mid?tab=tests">
                          <div className="flex items-center">
                            <Settings className="mr-2 h-4 w-4" />
                            Configuration des tests
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                    )}
                    
                    {/* La tarification et KPI sont réservés aux admin et manager */}
                    {user?.role !== "validation_admin" && (<>
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start" asChild>
                        <Link href="/admin/pricing">
                          <div className="flex items-center">
                            <Settings className="mr-2 h-4 w-4" />
                            Tarification
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                    
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start" asChild>
                        <Link href="/admin/market-kpi">
                          <div className="flex items-center">
                            <BarChart className="mr-2 h-4 w-4" />
                            KPI Marché
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                    
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start" asChild>
                        <Link href="/admin/price-config">
                          <div className="flex items-center">
                            <Settings className="mr-2 h-4 w-4" />
                            Config Prix Dynamique
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                    
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start" asChild>
                        <Link href="/admin/mid">
                          <div className="flex items-center">
                            <Settings className="mr-2 h-4 w-4" />
                            Configuration des Tests
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                    </>)}
                    
                  </>
                )}
                
                <div className="mt-auto">
                  <Button 
                    variant="destructive" 
                    className="w-full justify-start" 
                    onClick={() => {
                      logout();
                    }}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    Déconnexion
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );

  // Menu utilisateur (desktop)
  const UserMenu = () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-10 w-10 rounded-full text-header-foreground hover:text-header-foreground/80 hover:bg-header-accent">
          <Avatar>
            <AvatarFallback className="text-[#16181d]">{getUserInitials()}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Mon compte</DropdownMenuLabel>
        <DropdownMenuItem disabled>
          <User className="mr-2 h-4 w-4" />
          <span>{user?.username}</span>
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <ShieldAlert className="mr-2 h-4 w-4" />
          <span>Rôle: {user?.role}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <div className="flex items-center">
              <User className="mr-2 h-4 w-4" />
              Profil
            </div>
          </Link>
        </DropdownMenuItem>
        {user?.role === "global_admin" && (
          <DropdownMenuItem asChild>
            <Link href="/global-admin">
              <div className="flex items-center">
                <Settings className="mr-2 h-4 w-4" />
                Administration Globale
              </div>
            </Link>
          </DropdownMenuItem>
        )}
        {user?.role === "admin" && (
          <>
            <DropdownMenuItem asChild>
              <Link href="/admin/boutiques">
                <div className="flex items-center">
                  <Store className="mr-2 h-4 w-4" />
                  Boutiques
                </div>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/users-management">
                <div className="flex items-center">
                  <Users className="mr-2 h-4 w-4" />
                  Utilisateurs
                </div>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/reports">
                <div className="flex items-center">
                  <FileText className="mr-2 h-4 w-4" />
                  Rapports
                </div>
              </Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={logout}>
          <LogOut className="mr-2 h-4 w-4" />
          Déconnexion
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );


  return (
    <header className="sticky top-0 z-40 border-b border-header-border bg-header shadow-lg backdrop-blur-sm">
      <div className="container flex h-16 items-center">
        <div className="flex items-center justify-between w-full">
          {/* Logo et titre */}
          <div className="flex items-center gap-2">
            {isMobile && <MobileMenu />}
            <Link href="/">
              <div className="flex items-center gap-2 text-header-foreground hover:text-header-foreground/80 transition-colors">
                <Smartphone className="h-5 w-5" />
                <span className="font-bold text-lg hidden sm:inline-block">Trade-In Evaluation</span>
                <span className="font-bold text-lg sm:hidden">TIE</span>
              </div>
            </Link>
          </div>
          
          {/* Navigation principale - visible sur desktop uniquement */}
          <div className="hidden md:flex">
            <NavigationMenu>
              <NavigationMenuList>
                {getNavLinks()}
              </NavigationMenuList>
            </NavigationMenu>
          </div>
          
          {/* Actions utilisateur */}
          <div className="flex items-center gap-1 md:gap-2">
            {!isAuthenticated ? (
              <div className="flex items-center space-x-2">
                <Link href="/auth">
                  <Button className="w-full">Se connecter</Button>
                </Link>
              </div>
            ) : (
              <>
                <NotificationBell />
                <UserMenu />
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}