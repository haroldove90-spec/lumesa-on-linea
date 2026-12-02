import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  UserPlus,
  ArrowRight,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  ShoppingBag
} from 'lucide-react';
import { CustomerProfile } from '../types';

interface CustomerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
  fromCheckout?: boolean;
  onAuthSuccess: (customer: CustomerProfile, token: string) => void;
}

export const CustomerAuthModal: React.FC<CustomerAuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login',
  fromCheckout = false,
  onAuthSuccess
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setErrorMessage('');
      setIsSubmitting(false);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Ingresa un correo electrónico válido.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setErrorMessage('Ingresa tu nombre completo.');
        return;
      }
      if (phone.trim().length < 8) {
        setErrorMessage('Ingresa un teléfono o WhatsApp válido (mínimo 8 dígitos).');
        return;
      }
      if (password.length < 6) {
        setErrorMessage('La contraseña debe tener al menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Las contraseñas no coinciden.');
        return;
      }
    } else if (!password) {
      setErrorMessage('Ingresa tu contraseña.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload =
        mode === 'register'
          ? {
              action: 'register',
              fullName: fullName.trim(),
              email: cleanEmail,
              phone: phone.trim(),
              companyName: companyName.trim(),
              password
            }
          : {
              action: 'login',
              email: cleanEmail,
              password
            };

      const res = await fetch('/api/customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.customer || !data?.token) {
        setErrorMessage(
          data?.error ||
            (mode === 'register'
              ? 'No se pudo crear tu cuenta. Intenta nuevamente.'
              : 'Correo o contraseña incorrectos.')
        );
        setIsSubmitting(false);
        return;
      }

      setPassword('');
      setConfirmPassword('');
      setIsSubmitting(false);
      onAuthSuccess(data.customer as CustomerProfile, String(data.token));
      onClose();
    } catch {
      setErrorMessage('Error de conexión con el servidor. Intenta de nuevo.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
      />

      {/* Modal Window */}
      <div className="relative bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl max-w-md w-full flex flex-col max-h-[92vh] overflow-hidden border border-slate-200 z-10 animate-in fade-in zoom-in-95 duration-200 font-['Plus_Jakarta_Sans',sans-serif]">
        {/* Header */}
        <div className="shrink-0 bg-[#102540] text-white px-5 py-4 flex items-center justify-between border-b border-[#1E3A5F]">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#183559] border border-[#2C4F7C] flex items-center justify-center text-[#F47B35] shrink-0">
              {mode === 'register' ? (
                <UserPlus className="w-5 h-5" />
              ) : (
                <User className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                {mode === 'register' ? 'Crear Cuenta de Cliente' : 'Mi Cuenta LUMESA'}
              </h3>
              <p className="text-xs text-slate-300 truncate">
                Compra en línea y da seguimiento a tus pedidos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition shrink-0 ml-2 cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="shrink-0 bg-slate-50 px-5 pt-4 pb-2 border-b border-slate-200">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/80 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage('');
              }}
              className={`py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#102540] shadow-xs'
                  : 'text-slate-600 hover:text-[#102540]'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMessage('');
              }}
              className={`py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#102540] shadow-xs'
                  : 'text-slate-600 hover:text-[#102540]'
              }`}
            >
              Crear Cuenta
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain min-h-0 p-5 sm:p-6 space-y-4">
            {fromCheckout && (
              <div className="p-3 rounded-xl bg-[#EEF5FC] border border-[#C7D9EC] text-[#102540] text-xs flex items-start gap-2.5">
                <ShoppingBag className="w-4 h-4 text-[#F47B35] shrink-0 mt-0.5" />
                <span>
                  Inicia sesión o regístrate para finalizar tu compra, guardar tus datos de envío/facturación y dar seguimiento en tiempo real a tu pedido.
                </span>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Ej. Carlos Mendoza"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setErrorMessage('');
                  }}
                  className="w-full text-sm bg-slate-50 text-slate-900 placeholder-slate-400 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white transition"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Correo electrónico *
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="correo@tuempresa.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrorMessage('');
                }}
                className="w-full text-sm bg-slate-50 text-slate-900 placeholder-slate-400 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white transition"
              />
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder="444 123 4567"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setErrorMessage('');
                    }}
                    className="w-full text-sm bg-slate-50 text-slate-900 placeholder-slate-400 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Empresa (opcional)
                  </label>
                  <input
                    type="text"
                    autoComplete="organization"
                    placeholder="Nombre de tu empresa"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full text-sm bg-slate-50 text-slate-900 placeholder-slate-400 px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white transition"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Contraseña *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : 'Ingresa tu contraseña'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMessage('');
                  }}
                  className="w-full text-sm bg-slate-50 text-slate-900 placeholder-slate-400 pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Confirmar contraseña *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Repite tu contraseña"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setErrorMessage('');
                    }}
                    className="w-full text-sm bg-slate-50 text-slate-900 placeholder-slate-400 pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F47B35] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showConfirmPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 sm:px-6 py-2.5 rounded-full bg-[#F47B35] hover:bg-[#df6822] text-white text-xs sm:text-sm font-bold transition flex items-center space-x-2 shadow-md cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Procesando...</span>
                </>
              ) : (
                <>
                  <span>
                    {mode === 'register'
                      ? fromCheckout
                        ? 'Registrarme y Comprar'
                        : 'Crear mi Cuenta'
                      : fromCheckout
                      ? 'Entrar y Comprar'
                      : 'Iniciar Sesión'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
