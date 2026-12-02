import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff
} from 'lucide-react';
import { AdminRole, AdminUser } from '../../types';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AdminUser | null;
  initialRole?: AdminRole;
  onLogin: (user: AdminUser, token?: string) => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onLogin
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIdentifier(currentUser?.email || '');
      setPassword('');
      setShowPassword(false);
      setErrorMessage('');
      setIsSubmitting(false);
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleConfirmLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedIdentifier = identifier.trim();

    if (trimmedIdentifier.length < 2) {
      setErrorMessage('Ingresa tu usuario o correo administrativo.');
      return;
    }

    if (!password) {
      setErrorMessage('Ingresa tu contraseña de acceso administrativo.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: trimmedIdentifier,
          password
        })
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.ok || !data?.user) {
        setErrorMessage(
          data?.error || 'Usuario o contraseña incorrectos. Verifica tus credenciales administrativas.'
        );
        setIsSubmitting(false);
        return;
      }

      onLogin(
        {
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role,
          roleLabel: data.user.roleLabel
        },
        data.token
      );
      setPassword('');
      setShowPassword(false);
      setErrorMessage('');
      setIsSubmitting(false);
      onClose();
    } catch {
      setErrorMessage('No se pudo conectar con el servidor de autenticación. Intenta de nuevo.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/85 backdrop-blur-md transition-opacity"
      />

      {/* Centered Modal Window */}
      <div className="relative bg-[#182F4F] text-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-md w-full flex flex-col max-h-[92vh] overflow-hidden border border-[#394B61] z-10 animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="shrink-0 bg-[#000000] px-5 py-4 flex items-center justify-between border-b border-[#394B61]">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#182F4F] border border-[#394B61] flex items-center justify-center text-[#F27C36] shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#F27C36]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-white truncate">
                Acceso Administrativo
              </h3>
              <p className="text-xs text-slate-300 truncate">
                Gestión Autoadministrable LUMESA
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-900 transition shrink-0 ml-2 cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleConfirmLogin} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain min-h-0 p-5 sm:p-6 space-y-4">
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Ingresa con tu usuario o correo electrónico. Desde el panel principal podrás navegar por todos los módulos y roles administrativos.
            </p>

            <div className="space-y-4 pt-1">
              <div>
                <label
                  htmlFor="admin-login-identifier"
                  className="block text-xs font-semibold text-slate-200 mb-1.5"
                >
                  Usuario o Correo Electrónico
                </label>
                <input
                  id="admin-login-identifier"
                  type="text"
                  required
                  autoComplete="username"
                  autoFocus
                  placeholder="Ej. haroldo90@hotmail.com o admin_123"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setErrorMessage('');
                  }}
                  className="w-full text-sm bg-[#0b1626] text-white placeholder-slate-500 px-3.5 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] transition"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-login-password"
                  className="block text-xs font-semibold text-slate-200 mb-1.5"
                >
                  Contraseña de Seguridad
                </label>
                <div className="relative">
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Ingresa tu contraseña administrativa"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMessage('');
                    }}
                    className="w-full text-sm bg-[#0b1626] text-white placeholder-slate-500 pl-3.5 pr-11 py-2.5 rounded-xl border border-[#394B61] focus:outline-none focus:border-[#F27C36] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center justify-center text-slate-400 hover:text-white focus:outline-none transition cursor-pointer"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-950/80 border border-red-700 text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Actions Footer */}
          <div className="shrink-0 px-5 py-4 bg-[#0b1626] border-t border-[#394B61] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-[#394B61] text-slate-300 hover:text-white hover:border-slate-400 text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 sm:px-6 py-2.5 rounded-xl bg-[#F27C36] hover:bg-[#d96624] text-white text-xs sm:text-sm font-bold transition flex items-center space-x-2 shadow-lg cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verificando...</span>
                </>
              ) : (
                <>
                  <span>Ingresar al Panel</span>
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
