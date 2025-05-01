import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Menu, X, LogIn, UserCircle, Users, ChevronsUpDown, CreditCard, Coins, ShieldCheck, Settings } from "lucide-react";
import { NotificationBell } from "@/components/notifications/notification-bell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NavLinkProps {
  href: string;
  children: React.ReactNode;
  currentPath: string;
  onClick?: () => void;
}

const NavLink = ({ href, children, currentPath, onClick }: NavLinkProps) => {
  const isActive = currentPath === href;
  return (
    <Link href={href}>
      <span
        onClick={onClick}
        className={`border-transparent hover:text-primary-600 inline-flex items-center px-1 py-2 border-b-2 text-sm font-medium ${
          isActive ? "border-primary-600 text-primary-600" : "text-gray-700"
        } cursor-pointer`}
      >
        {children}
      </span>
    </Link>
  );
};

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [location] = useLocation();
  const { user, isAuthenticated, openLoginModal, logout } = useAuth();

  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  return (
    <header className="bg-white shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <Link href="/">
                <span className="text-primary-600 font-display font-bold text-xl cursor-pointer">
                  Trade-In Evaluation
                </span>
              </Link>
            </div>
            <nav className="hidden sm:ml-6 sm:flex sm:space-x-8 sm:items-center h-full" aria-label="Main Navigation">
              <NavLink href="/" currentPath={location}>Home</NavLink>
              {isAuthenticated && (
                <>
                  <NavLink href="/dashboard" currentPath={location}>Tableau de bord</NavLink>
                  <NavLink href="/history" currentPath={location}>Historique</NavLink>
                  <NavLink href="/credits" currentPath={location}>
                    <Coins className="h-4 w-4 mr-1" />
                    Crédits
                  </NavLink>
                  
                  {/* Menu pour les validateurs (mid-admin) */}
                  {(user?.role === 'mid_admin' || user?.role === 'admin') && (
                    <NavLink href="/admin/mid" currentPath={location}>
                      <ShieldCheck className="h-4 w-4 mr-1" />
                      Validateur
                    </NavLink>
                  )}
                  
                  {/* Menu pour les administrateurs */}
                  {user?.role === 'admin' && (
                    <NavLink href="/admin" currentPath={location}>
                      <Settings className="h-4 w-4 mr-1" />
                      Administration
                    </NavLink>
                  )}
                </>
              )}
              <NavLink href="/support" currentPath={location}>Support</NavLink>
            </nav>
          </div>
          <div className="hidden sm:ml-6 sm:flex sm:items-center">
            {isAuthenticated ? (
              <div className="flex items-center space-x-4">
                <NotificationBell />
                <Link href="/select-role">
                  <Button variant="outline" size="sm" className="flex items-center">
                    <UserCircle className="h-4 w-4 mr-2" />
                    <span>{user?.role === 'admin' ? 'Admin' : (user?.role === 'mid_admin' ? 'Gestionnaire' : 'Client')}</span>
                    <ChevronsUpDown className="h-3 w-3 ml-2 opacity-50" />
                  </Button>
                </Link>
                <span className="text-sm text-gray-700">
                  {user?.username}
                </span>
                <Button variant="outline" onClick={logout}>
                  Logout
                </Button>
              </div>
            ) : (
              <Button onClick={openLoginModal}>
                <LogIn className="h-4 w-4 mr-2" />
                Sign In
              </Button>
            )}
          </div>
          
          {/* Mobile menu button */}
          <div className="flex items-center sm:hidden">
            <button
              type="button"
              onClick={toggleMobileMenu}
              className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500"
              aria-controls="mobile-menu"
              aria-expanded={mobileMenuOpen}
            >
              <span className="sr-only">{mobileMenuOpen ? 'Close main menu' : 'Open main menu'}</span>
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="sm:hidden" id="mobile-menu">
          <div className="pt-2 pb-3 space-y-1">
            <Link href="/">
              <a
                onClick={closeMobileMenu}
                className={`${
                  location === "/"
                    ? "bg-primary-50 border-primary-600 text-primary-600"
                    : "border-transparent text-gray-700"
                } block pl-3 pr-4 py-2 border-l-4 text-base font-medium`}
              >
                Home
              </a>
            </Link>
            {user?.role === 'mid_admin' && (
              <Link href="/manager">
                <a
                  onClick={closeMobileMenu}
                  className={`${
                    location === "/manager"
                      ? "bg-primary-50 border-primary-600 text-primary-600"
                      : "border-transparent text-gray-700"
                  } block pl-3 pr-4 py-2 border-l-4 text-base font-medium`}
                >
                  Dashboard
                </a>
              </Link>
            )}
            {isAuthenticated && (
              <>
                <Link href="/dashboard">
                  <a
                    onClick={closeMobileMenu}
                    className={`${
                      location === "/dashboard"
                        ? "bg-primary-50 border-primary-600 text-primary-600"
                        : "border-transparent text-gray-700"
                    } block pl-3 pr-4 py-2 border-l-4 text-base font-medium`}
                  >
                    Summary
                  </a>
                </Link>
                <Link href="/history">
                  <a
                    onClick={closeMobileMenu}
                    className={`${
                      location === "/history"
                        ? "bg-primary-50 border-primary-600 text-primary-600"
                        : "border-transparent text-gray-700"
                    } block pl-3 pr-4 py-2 border-l-4 text-base font-medium`}
                  >
                    History
                  </a>
                </Link>
                <Link href="/credits">
                  <a
                    onClick={closeMobileMenu}
                    className={`${
                      location === "/credits"
                        ? "bg-primary-50 border-primary-600 text-primary-600"
                        : "border-transparent text-gray-700"
                    } flex items-center pl-3 pr-4 py-2 border-l-4 text-base font-medium`}
                  >
                    <Coins className="h-4 w-4 mr-2" />
                    Crédits
                  </a>
                </Link>
                {user?.role === 'admin' && (
                  <Link href="/admin">
                    <a
                      onClick={closeMobileMenu}
                      className={`${
                        location === "/admin"
                          ? "bg-primary-50 border-primary-600 text-primary-600"
                          : "border-transparent text-gray-700"
                      } block pl-3 pr-4 py-2 border-l-4 text-base font-medium`}
                    >
                      Admin
                    </a>
                  </Link>
                )}
              </>
            )}
            <Link href="/support">
              <a
                onClick={closeMobileMenu}
                className={`${
                  location === "/support"
                    ? "bg-primary-50 border-primary-600 text-primary-600"
                    : "border-transparent text-gray-700"
                } block pl-3 pr-4 py-2 border-l-4 text-base font-medium`}
              >
                Support
              </a>
            </Link>
          </div>
          <div className="pt-4 pb-3 border-t border-gray-200">
            {isAuthenticated ? (
              <div className="flex-col space-y-3 px-4">
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <div className="h-10 w-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-medium">
                        {user?.username.charAt(0).toUpperCase()}
                      </div>
                    </div>
                    <div className="ml-3">
                      <div className="text-base font-medium text-gray-800">{user?.username}</div>
                      <div className="text-sm font-medium text-gray-500">{user?.email}</div>
                    </div>
                  </div>
                  <NotificationBell />
                </div>
                
                <Link href="/select-role" onClick={closeMobileMenu}>
                  <Button variant="outline" size="sm" className="flex items-center w-full">
                    <UserCircle className="h-4 w-4 mr-2" />
                    <span>Changer de rôle ({user?.role === 'admin' ? 'Admin' : (user?.role === 'mid_admin' ? 'Gestionnaire' : 'Client')})</span>
                    <ChevronsUpDown className="h-3 w-3 ml-2 opacity-50" />
                  </Button>
                </Link>
                
                <Button 
                  variant="ghost" 
                  className="w-full" 
                  onClick={() => {
                    logout();
                    closeMobileMenu();
                  }}
                >
                  Logout
                </Button>
              </div>
            ) : (
              <div className="px-4">
                <Button 
                  onClick={() => {
                    openLoginModal();
                    closeMobileMenu();
                  }}
                  className="w-full"
                >
                  <LogIn className="h-4 w-4 mr-2" />
                  Sign In
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
