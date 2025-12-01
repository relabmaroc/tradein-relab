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
  CreditCard,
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
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export default function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  const [isMobile, setIsMobile] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  // Récupérer les crédits de la boutique
  const { data: creditsData } = useQuery<{ balance: number; shopId: number | null; shopName: string | null }>({
    queryKey: ['/api/user/credits'],
    enabled: isAuthenticated,
    refetchInterval: 30000, // Actualiser toutes les 30 secondes
  });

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

  // Simuler la récupération des notifications non lues
  useEffect(() => {
    if (isAuthenticated) {
      // Dans un cas réel, remplacer avec un appel API
      setUnreadNotifications(3);
    }
  }, [isAuthenticated]);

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
    }
    
    // Liens communs à tous les utilisateurs authentifiés
    if (isAuthenticated && user?.role !== "global_admin") {
      links.push(
        <NavigationMenuItem key="dashboard">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/dashboard">
              Tableau de bord
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
      
      links.push(
        <NavigationMenuItem key="trade-ins">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/trade-ins">
              Mes trade-ins
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
      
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
        <NavigationMenuItem key="support">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/support">
              Support
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );

    }
    
    // Liens pour les administrateurs et middle-admins
    if (user?.role === "admin" || user?.role === "mid_admin") {
      links.push(
        <NavigationMenuItem key="admin-validations">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/admin/estimations">
              Validations
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
      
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
    
    // Liens spécifiques aux admins uniquement
    if (user?.role === "admin") {
      links.push(
        <NavigationMenuItem key="admin-users">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/admin/users-management">
              Utilisateurs
            </Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
      
      links.push(
        <NavigationMenuItem key="admin-settings">
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href="/admin/settings">
              Paramètres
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
                  </>
                )}
                
                {user?.role !== "global_admin" && (
                  <>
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
                            {unreadNotifications > 0 && (
                              <Badge variant="secondary" className="ml-2">{unreadNotifications}</Badge>
                            )}
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
                  </>
                )}
                
                {(user?.role === "admin" || user?.role === "mid_admin") && (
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
                    
                    {/* La tarification est accessible aux administrateurs et aux gestionnaires */}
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
                    
                    <SheetClose asChild>
                      <Button variant="ghost" className="w-full justify-start" asChild>
                        <Link href="/admin/credits">
                          <div className="flex items-center">
                            <CreditCard className="mr-2 h-4 w-4" />
                            Crédits
                          </div>
                        </Link>
                      </Button>
                    </SheetClose>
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
        <DropdownMenuItem disabled>
          <CreditCard className="mr-2 h-4 w-4" />
          <span>Crédits: {creditsData?.balance ?? 0}</span>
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

  // Menu de notification (desktop)
  const NotificationMenu = () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative text-header-foreground hover:text-header-foreground/80 hover:bg-header-accent">
          <Bell className="h-5 w-5" />
          {unreadNotifications > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
              {unreadNotifications}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between p-2">
          <DropdownMenuLabel>Notifications</DropdownMenuLabel>
          <Button variant="ghost" size="sm" className="h-auto px-2 py-1 text-xs">
            Tout marquer comme lu
          </Button>
        </div>
        <DropdownMenuSeparator />
        <div className="max-h-80 overflow-y-auto">
          <div className="p-3 text-sm border-b">
            <div className="font-medium">Trade-in validé</div>
            <div className="text-muted-foreground">Votre iPhone 14 Pro a été validé</div>
            <div className="text-[11px] text-muted-foreground mt-1">Il y a 2 heures</div>
          </div>
          <div className="p-3 text-sm border-b bg-muted/30">
            <div className="font-medium">5 crédits ajoutés</div>
            <div className="text-muted-foreground">Votre achat de crédits a été effectué avec succès</div>
            <div className="text-[11px] text-muted-foreground mt-1">Il y a 3 jours</div>
          </div>
          <div className="p-3 text-sm">
            <div className="font-medium">Nouvelle validation requise</div>
            <div className="text-muted-foreground">Un admin doit valider votre nouveau trade-in</div>
            <div className="text-[11px] text-muted-foreground mt-1">Il y a 5 jours</div>
          </div>
        </div>
        <DropdownMenuSeparator />
        <div className="p-2">
          <Button variant="outline" size="sm" className="w-full" asChild>
            <Link href="/notifications">
              Voir toutes les notifications
            </Link>
          </Button>
        </div>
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
                <NotificationMenu />
                <UserMenu />
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}