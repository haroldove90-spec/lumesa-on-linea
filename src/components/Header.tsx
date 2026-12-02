import React, { useState, useRef, useEffect } from 'react';
import {
  ShoppingCart,
  Menu,
  X,
  Search,
  ShieldCheck,
  Home,
  Building2,
  Store,
  PhoneCall,
  ArrowRight,
  User
} from 'lucide-react';
import { AppSection, CartItem, AdminUser, AdminRole, CustomerProfile, BrandLogoSize } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  cartItems: CartItem[];
  onOpenCart: () => void;
  onOpenQuickQuote: () => void;
  onOpenAdmin: () => void;
  onSelectRoleAndOpenAdmin?: (role: AdminRole) => void;
  currentUser?: AdminUser | null;
  currentCustomer?: CustomerProfile | null;
  onOpenCustomerAccount?: () => void;
  showCustomerPortal?: boolean;
  showSoftware?: boolean;
  logoUrl?: string;
  logoSize?: BrandLogoSize;
  onSearchCatalog?: (query: string) => void;
}

const HEADER_BAR_HEIGHT_MAP: Record<BrandLogoSize, string> = {
  sm: 'h-16 lg:h-[68px]',
  md: 'h-16 lg:h-[72px]',
  lg: 'h-[72px] lg:h-[80px]',
  xl: 'h-[76px] lg:h-[88px]',
  '2xl': 'h-[82px] lg:h-[96px]'
};

const DESKTOP_LOGO_SIZE_MAP: Record<BrandLogoSize, string> = {
  sm: 'h-9 xl:h-10 max-w-[165px]',
  md: 'h-11 xl:h-12 max-w-[205px]',
  lg: 'h-12 xl:h-14 max-w-[245px]',
  xl: 'h-14 xl:h-16 max-w-[285px]',
  '2xl': 'h-16 xl:h-[74px] max-w-[330px]'
};

const MOBILE_LOGO_SIZE_MAP: Record<BrandLogoSize, string> = {
  sm: 'h-7 sm:h-8 max-w-[130px]',
  md: 'h-9 sm:h-10 max-w-[155px]',
  lg: 'h-10 sm:h-11 max-w-[175px]',
  xl: 'h-11 sm:h-12 max-w-[195px]',
  '2xl': 'h-12 sm:h-14 max-w-[215px]'
};

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onSelectSection,
  cartItems,
  onOpenCart,
  onOpenAdmin,
  currentCustomer,
  onOpenCustomerAccount,
  showCustomerPortal = false,
  logoUrl,
  logoSize = 'md',
  onSearchCatalog
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');

  const searchInputRef = useRef<HTMLInputElement>(null);

  const totalCartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const resolvedLogoSrc = logoUrl?.trim() || '/lumesalogo.png';
  const resolvedLogoSize: BrandLogoSize = HEADER_BAR_HEIGHT_MAP[logoSize] ? logoSize : 'md';

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = headerSearch.trim();
    if (onSearchCatalog) {
      onSearchCatalog(trimmed);
    } else {
      onSelectSection('tienda');
    }
    setSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const isEquiposActive =
    activeSection === 'tienda' ||
    activeSection === 'renta_venta' ||
    (activeSection as string) === 'hardware';

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 bg-[#102540] text-white border-b border-[#1E3A5F] shadow-md font-['Plus_Jakarta_Sans',sans-serif]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className={`relative flex items-center justify-between ${HEADER_BAR_HEIGHT_MAP[resolvedLogoSize]} gap-4 transition-all duration-200`}>
          {/* Left: Mobile Hamburger + Desktop Brand Logo */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen((prev) => !prev);
                setSearchOpen(false);
              }}
              className="lg:hidden p-2 -ml-2 rounded-lg text-white hover:bg-white/10 transition cursor-pointer"
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            >
              {mobileMenuOpen ? (
                <X className="w-6 h-6 text-[#F27C36]" />
              ) : (
                <Menu className="w-6 h-6 text-white" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectSection('inicio');
                setMobileMenuOpen(false);
              }}
              className="hidden lg:flex items-center focus:outline-none p-0 bg-transparent border-0 cursor-pointer shrink-0"
              title="LUMESA"
            >
              <img
                src={resolvedLogoSrc}
                alt="LUMESA"
                className={`${DESKTOP_LOGO_SIZE_MAP[resolvedLogoSize]} w-auto object-contain transition-all duration-200 hover:opacity-90 select-none`}
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith('/lumesalogo.png')) {
                    e.currentTarget.src = '/lumesalogo.png';
                  }
                }}
              />
            </button>
          </div>

          {/* Mobile Centered Logo */}
          <button
            type="button"
            onClick={() => {
              onSelectSection('inicio');
              setMobileMenuOpen(false);
            }}
            className="lg:hidden absolute left-1/2 -translate-x-1/2 flex items-center focus:outline-none p-0 bg-transparent border-0 cursor-pointer"
            title="LUMESA"
          >
            <img
              src={resolvedLogoSrc}
              alt="LUMESA"
              className={`${MOBILE_LOGO_SIZE_MAP[resolvedLogoSize]} w-auto object-contain transition-all duration-200 select-none`}
              onError={(e) => {
                if (!e.currentTarget.src.endsWith('/lumesalogo.png')) {
                  e.currentTarget.src = '/lumesalogo.png';
                }
              }}
            />
          </button>

          {/* Center: Clean Desktop Navigation Links */}
          <nav
            aria-label="Navegación principal"
            className="hidden lg:flex items-center gap-7 xl:gap-9"
          >
            <button
              type="button"
              onClick={() => onSelectSection('inicio')}
              className={`relative py-2 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeSection === 'inicio'
                  ? 'text-white font-bold'
                  : 'text-slate-200 hover:text-white font-medium'
              }`}
            >
              <span>Inicio</span>
              {activeSection === 'inicio' && (
                <span className="absolute left-0 right-0 -bottom-0.5 h-[3px] rounded-full bg-[#F27C36]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('tienda')}
              className={`relative py-2 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isEquiposActive
                  ? 'text-white font-bold'
                  : 'text-slate-200 hover:text-white font-medium'
              }`}
            >
              <span>Equipos</span>
              {isEquiposActive && (
                <span className="absolute left-0 right-0 -bottom-0.5 h-[3px] rounded-full bg-[#F27C36]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('nosotros')}
              className={`relative py-2 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeSection === 'nosotros'
                  ? 'text-white font-bold'
                  : 'text-slate-200 hover:text-white font-medium'
              }`}
            >
              <span>Nosotros</span>
              {activeSection === 'nosotros' && (
                <span className="absolute left-0 right-0 -bottom-0.5 h-[3px] rounded-full bg-[#F27C36]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('contacto')}
              className={`relative py-2 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeSection === 'contacto'
                  ? 'text-white font-bold'
                  : 'text-slate-200 hover:text-white font-medium'
              }`}
            >
              <span>Contacto</span>
              {activeSection === 'contacto' && (
                <span className="absolute left-0 right-0 -bottom-0.5 h-[3px] rounded-full bg-[#F27C36]" />
              )}
            </button>
          </nav>

          {/* Right: Minimal Icon Actions (Search, Cart, optional Customer Account, discreet Admin) */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                setMobileMenuOpen(false);
              }}
              className={`p-2 rounded-lg transition cursor-pointer ${
                searchOpen
                  ? 'bg-white/15 text-[#F27C36]'
                  : 'text-white hover:bg-white/10'
              }`}
              aria-label="Buscar equipos"
              title="Buscar equipos"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              className="relative p-2 rounded-lg text-white hover:bg-white/10 transition cursor-pointer"
              aria-label={`Carrito de compras con ${totalCartCount} productos`}
              title="Carrito de Compras"
            >
              <ShoppingCart className="w-5 h-5" />
              {totalCartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F27C36] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums shadow-sm">
                  {totalCartCount}
                </span>
              )}
            </button>

            {/* Customer Account Button (shown only when Portal de Clientes is enabled in CMS) */}
            {showCustomerPortal && (
              <button
                type="button"
                onClick={() => {
                  if (onOpenCustomerAccount) {
                    onOpenCustomerAccount();
                  } else {
                    onSelectSection('mi_cuenta');
                  }
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activeSection === 'mi_cuenta'
                    ? 'bg-[#F47B35] text-white'
                    : currentCustomer
                    ? 'bg-[#1B3A63] text-white border border-[#2D5282] hover:border-[#F47B35]'
                    : 'text-slate-100 hover:bg-white/10'
                }`}
                title={currentCustomer ? `Mi Cuenta: ${currentCustomer.fullName}` : 'Mi Cuenta / Iniciar Sesión'}
                aria-label="Mi Cuenta de Cliente"
              >
                <User className="w-4 h-4 text-[#F47B35] shrink-0" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {currentCustomer ? currentCustomer.fullName.split(' ')[0] : 'Mi Cuenta'}
                </span>
              </button>
            )}

            {/* Discreet Admin access on desktop */}
            <button
              type="button"
              onClick={onOpenAdmin}
              className={`hidden lg:flex p-2 rounded-lg transition cursor-pointer ${
                activeSection === 'admin'
                  ? 'bg-[#F27C36] text-white'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
              title="Panel de Administración LUMESA"
              aria-label="Panel Admin"
            >
              <ShieldCheck className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Quick Search Bar */}
      {searchOpen && (
        <div className="bg-[#0B1B30] border-t border-[#1E3A5F] px-4 sm:px-6 lg:px-8 py-3">
          <form
            onSubmit={handleSearchSubmit}
            className="max-w-2xl mx-auto flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder="Buscar equipo por modelo (ej. MA3500cix, MZ2501ci)..."
                className="w-full bg-white text-slate-900 placeholder-slate-400 text-sm pl-10 pr-9 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#F27C36]"
              />
              {headerSearch && (
                <button
                  type="button"
                  onClick={() => setHeaderSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 bg-[#F27C36] hover:bg-[#d96624] text-white text-sm font-bold rounded-lg transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buscar
            </button>
          </form>
        </div>
      )}

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#102540] border-t border-[#1E3A5F] px-4 pt-3 pb-6 space-y-3 shadow-2xl">
          <div className="space-y-1">
            {/* Inicio */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('inicio');
                closeMobileMenu();
              }}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition cursor-pointer ${
                activeSection === 'inicio'
                  ? 'bg-[#1B375B] text-white'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Home className={`w-4 h-4 ${activeSection === 'inicio' ? 'text-[#F27C36]' : 'text-slate-400'}`} />
              <span className={activeSection === 'inicio' ? 'text-[#F27C36] font-bold' : ''}>Inicio</span>
            </button>

            {/* Equipos */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('tienda');
                closeMobileMenu();
              }}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition cursor-pointer ${
                isEquiposActive
                  ? 'bg-[#1B375B] text-white'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Store className={`w-4 h-4 ${isEquiposActive ? 'text-[#F27C36]' : 'text-slate-400'}`} />
              <span className={isEquiposActive ? 'text-[#F27C36] font-bold' : ''}>Equipos</span>
            </button>

            {/* Nosotros */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('nosotros');
                closeMobileMenu();
              }}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition cursor-pointer ${
                activeSection === 'nosotros'
                  ? 'bg-[#1B375B] text-white'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Building2 className={`w-4 h-4 ${activeSection === 'nosotros' ? 'text-[#F27C36]' : 'text-slate-400'}`} />
              <span className={activeSection === 'nosotros' ? 'text-[#F27C36] font-bold' : ''}>Nosotros</span>
            </button>

            {/* Contacto */}
            <button
              type="button"
              onClick={() => {
                onSelectSection('contacto');
                closeMobileMenu();
              }}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition cursor-pointer ${
                activeSection === 'contacto'
                  ? 'bg-[#1B375B] text-white'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <PhoneCall className={`w-4 h-4 ${activeSection === 'contacto' ? 'text-[#F27C36]' : 'text-slate-400'}`} />
              <span className={activeSection === 'contacto' ? 'text-[#F27C36] font-bold' : ''}>Contacto</span>
            </button>

            {/* Mi Cuenta (Cliente) — shown only when Portal de Clientes is enabled */}
            {showCustomerPortal && (
              <button
                type="button"
                onClick={() => {
                  if (onOpenCustomerAccount) {
                    onOpenCustomerAccount();
                  } else {
                    onSelectSection('mi_cuenta');
                  }
                  closeMobileMenu();
                }}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition cursor-pointer ${
                  activeSection === 'mi_cuenta'
                    ? 'bg-[#1B375B] text-white'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <User className={`w-4 h-4 ${activeSection === 'mi_cuenta' ? 'text-[#F27C36]' : 'text-[#F47B35]'}`} />
                <span className={activeSection === 'mi_cuenta' ? 'text-[#F27C36] font-bold' : ''}>
                  {currentCustomer ? `Mi Cuenta (${currentCustomer.fullName.split(' ')[0]})` : 'Mi Cuenta / Mis Pedidos'}
                </span>
              </button>
            )}
          </div>

          <div className="pt-2">
            <PWAInstallButton variant="header" />
          </div>

          {/* Unified Admin Access in Mobile Drawer */}
          <div className="pt-3 border-t border-[#1E3A5F] space-y-2">
            <div className="text-xs font-semibold text-slate-400 px-1">
              Administración
            </div>

            <button
              type="button"
              onClick={() => {
                onOpenAdmin();
                setMobileMenuOpen(false);
              }}
              className="w-full py-2.5 px-3.5 bg-[#173254] hover:bg-[#1E3E66] text-white rounded-xl text-xs font-bold text-left flex items-center justify-between transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#F27C36]" />
                <span>Acceso Administrativo LUMESA</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
