import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Smartphone,
  CreditCard,
  History,
  LogOut,
  Menu,
  X,
  Home,
  Settings,
  HelpCircle,
  User,
  BarChart,
  Shield,
  ChevronDown,
  PieChart,
  Cog,
  LucideIcon,
  UserCog,
  LayoutDashboard,
  CircleDollarSign,
  CheckSquare,
  Clipboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { cn } from "@/lib/utils";

// Type pour les items du menu de navigation
interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  roles?: string[];
}

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [location] = useLocation();
  const { user, isAuthenticated, openLoginModal, logout } = useAuth();

  // Items de navigation pour les utilisateurs connectés
  const navItems: NavItem[] = [
    {
      label: "Accueil",
      href: "/",
      icon: Home,
    },
    {
      label: "Évaluer un appareil",
      href: "/evaluation",
      icon: Smartphone,
    },
    {
      label: "Historique",
      href: "/history",
      icon: History,
    },
    {
      label: "Crédits",
      href: "/credits",
      icon: CreditCard,
    },
    {
      label: "Support",
      href: "/support",
      icon: HelpCircle,
    },
  ];

  // Items de navigation pour les administrateurs
  const adminItems: NavItem[] = [
    {
      label: "Tableau de bord Admin",
      href: "/admin",
      icon: LayoutDashboard,
      roles: ["admin"],
    },
    {
      label: "Tableau Validateur",
      href: "/admin/mid",
      icon: CheckSquare,
      roles: ["admin", "mid_admin"],
    },
    {
      label: "Gestion Manageur",
      href: "/manager",
      icon: Cog,
      roles: ["admin", "mid_admin"],
    },
    {
      label: "Rapports des crédits",
      href: "/admin/credit-report",
      icon: CircleDollarSign,
      roles: ["admin"],
    },
  ];

  // Fonction pour vérifier si l'utilisateur a un rôle spécifique
  const hasRole = (requiredRoles: string[] | undefined): boolean => {
    if (!requiredRoles || requiredRoles.length === 0) return true;
    if (!user) return false;
    return requiredRoles.includes(user.role);
  };

  // Filtrer les items de navigation en fonction du rôle
  const filteredAdminItems = adminItems.filter(item => hasRole(item.roles));

  // Fonction pour vérifier si un lien est actif
  const isActive = (href: string): boolean => {
    if (href === "/" && location === "/") return true;
    return location.startsWith(href) && href !== "/";
  };

  // Affichage du menu mobile
  const renderMobileMenu = () => (
    <div
      className={`lg:hidden fixed inset-0 bg-black bg-opacity-50 z-50 transition-opacity duration-200 ${
        mobileMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
      }`}
    >
      <div className="absolute top-0 right-0 w-64 h-full bg-white shadow-xl p-4">
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="absolute top-2 right-2 p-2 text-gray-500 hover:text-gray-700"
        >
          <X className="h-6 w-6" />
        </button>

        <div className="mt-10 space-y-4">
          {isAuthenticated ? (
            <>
              <div className="p-4 bg-gray-50 rounded-lg mb-4">
                <p className="font-medium text-gray-700">{user?.username}</p>
                <p className="text-sm text-gray-500">{user?.email}</p>
                <p className="text-sm flex items-center mt-1">
                  <Shield className="h-3 w-3 mr-1 text-primary-500" />
                  {user?.role === "admin"
                    ? "Administrateur"
                    : user?.role === "mid_admin"
                    ? "Validateur"
                    : "Client"}
                </p>
              </div>

              {/* Navigation principale */}
              <div className="space-y-1">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <a
                      className={`flex items-center px-4 py-2 text-sm rounded-md ${
                        isActive(item.href)
                          ? "bg-primary text-white"
                          : "text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      <item.icon className="h-4 w-4 mr-3 flex-shrink-0" />
                      {item.label}
                    </a>
                  </Link>
                ))}
              </div>

              {/* Section admin (si applicable) */}
              {filteredAdminItems.length > 0 && (
                <>
                  <div className="px-4 py-2">
                    <p className="text-xs font-medium text-gray-400 uppercase">
                      Administration
                    </p>
                  </div>
                  <div className="space-y-1">
                    {filteredAdminItems.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <a
                          className={`flex items-center px-4 py-2 text-sm rounded-md ${
                            isActive(item.href)
                              ? "bg-primary text-white"
                              : "text-gray-600 hover:bg-gray-100"
                          }`}
                        >
                          <item.icon className="h-4 w-4 mr-3 flex-shrink-0" />
                          {item.label}
                        </a>
                      </Link>
                    ))}
                  </div>
                </>
              )}

              <div className="pt-4 mt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="flex w-full items-center px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-md"
                >
                  <LogOut className="h-4 w-4 mr-3 flex-shrink-0" />
                  Déconnexion
                </button>
              </div>
            </>
          ) : (
            <>
              <Link href="/" onClick={() => setMobileMenuOpen(false)}>
                <a
                  className={`flex items-center px-4 py-2 text-sm rounded-md ${
                    isActive("/")
                      ? "bg-primary text-white"
                      : "text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  <Home className="h-4 w-4 mr-3 flex-shrink-0" />
                  Accueil
                </a>
              </Link>
              <div className="px-4 py-2">
                <Button
                  className="w-full"
                  onClick={() => {
                    openLoginModal();
                    setMobileMenuOpen(false);
                  }}
                >
                  <User className="h-4 w-4 mr-2" />
                  Connexion
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b bg-white">
        <div className="container flex h-16 items-center">
          <div className="flex items-center">
            <Link href="/">
              <a className="flex items-center space-x-2">
                <Smartphone className="h-6 w-6 text-primary" />
                <span className="font-bold text-lg hidden md:inline-block">
                  Trade-In Evaluation
                </span>
              </a>
            </Link>
          </div>

          {/* Navigation desktop */}
          <div className="hidden lg:flex lg:flex-1 lg:justify-center lg:ml-8">
            {isAuthenticated && (
              <NavigationMenu>
                <NavigationMenuList>
                  {navItems.map((item) => (
                    <NavigationMenuItem key={item.href}>
                      <Link href={item.href}>
                        <a
                          className={`group inline-flex h-9 w-max items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors focus:outline-none ${
                            isActive(item.href)
                              ? "bg-primary text-white"
                              : "bg-white text-gray-600 hover:bg-gray-100"
                          }`}
                        >
                          <item.icon className="h-4 w-4 mr-2" />
                          {item.label}
                        </a>
                      </Link>
                    </NavigationMenuItem>
                  ))}

                  {filteredAdminItems.length > 0 && (
                    <NavigationMenuItem>
                      <NavigationMenuTrigger className="bg-white data-[state=open]:bg-gray-100">
                        <Shield className="h-4 w-4 mr-2" />
                        Administration
                      </NavigationMenuTrigger>
                      <NavigationMenuContent>
                        <ul className="grid w-[350px] gap-2 p-4">
                          {filteredAdminItems.map((item) => (
                            <li key={item.href}>
                              <Link href={item.href}>
                                <a className="block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-gray-100">
                                  <div className="flex items-center">
                                    <item.icon className="h-4 w-4 mr-2 text-primary-500" />
                                    <div className="text-sm font-medium leading-none">
                                      {item.label}
                                    </div>
                                  </div>
                                </a>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </NavigationMenuContent>
                    </NavigationMenuItem>
                  )}
                </NavigationMenuList>
              </NavigationMenu>
            )}
          </div>

          {/* Actions utilisateur */}
          <div className="flex flex-1 items-center justify-end space-x-4">
            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative border border-gray-200 rounded-full h-8 w-8 p-0"
                  >
                    <span className="flex h-full w-full items-center justify-center rounded-full bg-muted">
                      <User className="h-4 w-4" />
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">
                        {user?.username}
                      </p>
                      <p className="text-xs leading-none text-muted-foreground">
                        {user?.email}
                      </p>
                      <div className="flex items-center mt-1">
                        <Shield className="h-3 w-3 mr-1 text-primary-500" />
                        <span className="text-xs">
                          {user?.role === "admin"
                            ? "Administrateur"
                            : user?.role === "mid_admin"
                            ? "Validateur"
                            : "Client"}
                        </span>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem className="cursor-pointer">
                      <User className="mr-2 h-4 w-4" />
                      <span>Mon profil</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer">
                      <CreditCard className="mr-2 h-4 w-4" />
                      <span>Mes crédits: {user?.credits || 0}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer">
                      <Settings className="mr-2 h-4 w-4" />
                      <span>Paramètres</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={logout}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Déconnexion</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button onClick={openLoginModal} className="flex items-center">
                <User className="h-4 w-4 mr-2" />
                Connexion
              </Button>
            )}

            {/* Bouton menu mobile */}
            <button
              className="lg:hidden p-2"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Menu mobile */}
      {renderMobileMenu()}
    </>
  );
}