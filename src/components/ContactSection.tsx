import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  X,
  ShieldCheck,
  Loader2
} from 'lucide-react';
import { ContactLead, SiteContent } from '../types';
import { FormattedText } from './FormattedText';
import { formatWhatsAppPhone } from '../utils/productHelpers';
import { DEFAULT_CONTACT_REASONS, DEFAULT_PRIVACY_NOTICE } from '../data/initialContent';

interface ContactSectionProps {
  prefilledSubject?: string;
  contactInfo?: SiteContent['contact'];
  onLeadSubmitted?: (lead: ContactLead) => Promise<boolean | void> | boolean | void;
}

interface ContactFormErrors {
  name?: string;
  email?: string;
  phone?: string;
  interest?: string;
  message?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LEGACY_TITLE = 'Contacto: ¿En qué podemos ayudarte?';
const LEGACY_SUBTITLE_PREFIX = 'Estamos listos para impulsar la productividad';
const LEGACY_BUTTON_TEXT = 'Enviar Solicitud a un Asesor LUMESA';

const WhatsAppBrandIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.34.14 11.92c0 2.1.55 4.15 1.59 5.96L0 24l6.29-1.65a11.9 11.9 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42ZM12.06 21.8h-.01a9.89 9.89 0 0 1-5.04-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.86 9.86 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.46-4.45 9.88-9.91 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z"
      fill="currentColor"
    />
  </svg>
);

export const ContactSection: React.FC<ContactSectionProps> = ({
  prefilledSubject = '',
  contactInfo,
  onLeadSubmitted
}) => {
  const rawTitle = (contactInfo?.title || '').trim();
  const title =
    rawTitle && rawTitle !== LEGACY_TITLE ? rawTitle : '¿En qué podemos ayudarte?';

  const rawSubtitle = (contactInfo?.subtitle || '').trim();
  const subtitle =
    rawSubtitle && !rawSubtitle.startsWith(LEGACY_SUBTITLE_PREFIX)
      ? rawSubtitle
      : 'Escríbenos para conocer tus necesidades y recibir asesoría sobre la renta o compra de equipos de impresión.';

  const whatsapp = contactInfo?.whatsapp || '524448123000';
  const whatsappCtaText =
    (contactInfo?.whatsappCtaText || '').trim() || 'Contacta a un asesor vía WhatsApp';
  const whatsappMessage =
    (contactInfo?.whatsappMessage || '').trim() ||
    'Hola LUMESA, me gustaría recibir asesoría sobre la renta o compra de equipos de impresión.';

  const emailSectionTitle =
    (contactInfo?.emailSectionTitle || '').trim() || 'Envíanos un correo electrónico';
  const emailSectionSubtitle =
    (contactInfo?.emailSectionSubtitle || '').trim() ||
    'Completa el siguiente formulario y envíanos tu solicitud.';

  const contactReasons =
    Array.isArray(contactInfo?.contactReasons) &&
    contactInfo!.contactReasons!.filter((r) => r && r.trim()).length > 0
      ? contactInfo!.contactReasons!.map((r) => r.trim()).filter(Boolean)
      : DEFAULT_CONTACT_REASONS;

  const maxMessageLength = Math.max(50, Number(contactInfo?.messageMaxLength) || 300);

  const rawButton = (contactInfo?.formButtonText || '').trim();
  const formButtonText =
    rawButton && rawButton !== LEGACY_BUTTON_TEXT ? rawButton : 'Enviar solicitud';

  const privacyNoticeTitle =
    (contactInfo?.privacyNoticeTitle || '').trim() || 'Aviso de Privacidad';
  const privacyNoticeContent =
    (contactInfo?.privacyNoticeContent || '').trim() || DEFAULT_PRIVACY_NOTICE;

  const successTitle = (contactInfo?.successTitle || '').trim() || '¡Solicitud enviada!';
  const successMessage =
    (contactInfo?.successMessage || '').trim() ||
    'Gracias por contactar a LUMESA. Hemos recibido tu información y nos pondremos en contacto contigo.';
  const errorMessageText =
    (contactInfo?.errorMessage || '').trim() ||
    'No pudimos enviar tu solicitud. Inténtalo nuevamente o contáctanos por WhatsApp.';

  const [formData, setFormData] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    interest: '',
    message: ''
  });

  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);

  useEffect(() => {
    if (prefilledSubject) {
      const prefilledText = `Solicito informes sobre: ${prefilledSubject}.`.slice(
        0,
        maxMessageLength
      );
      setFormData((prev) => ({
        ...prev,
        message: prefilledText
      }));
    }
  }, [prefilledSubject, maxMessageLength]);

  const clearFieldError = (field: keyof ContactFormErrors) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) {
      setSubmitError(null);
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: ContactFormErrors = {};

    if (!formData.name.trim()) {
      nextErrors.name = 'Este campo es obligatorio.';
    }

    if (!formData.email.trim()) {
      nextErrors.email = 'Este campo es obligatorio.';
    } else if (!EMAIL_REGEX.test(formData.email.trim())) {
      nextErrors.email = 'Ingresa un correo electrónico válido.';
    }

    if (!formData.phone.trim()) {
      nextErrors.phone = 'Este campo es obligatorio.';
    }

    if (!formData.interest.trim()) {
      nextErrors.interest = 'Este campo es obligatorio.';
    }

    if (!formData.message.trim()) {
      nextErrors.message = 'Este campo es obligatorio.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const resetForm = () => {
    setFormData({
      name: '',
      company: '',
      email: '',
      phone: '',
      interest: '',
      message: ''
    });
    setErrors({});
    setSubmitError(null);
  };

  const handleCloseSuccessModal = () => {
    setIsSuccessModalOpen(false);
    resetForm();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const newLead: ContactLead = {
        id: `LEAD-${Date.now().toString(36).toUpperCase()}`,
        name: formData.name.trim(),
        company: formData.company.trim() || undefined,
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        interest: formData.interest.trim(),
        message: formData.message.trim(),
        status: 'nuevo',
        createdAt: new Date().toISOString()
      };

      const saved = await onLeadSubmitted?.(newLead);
      if (saved === false) {
        setSubmitError(errorMessageText);
        return;
      }

      setIsSuccessModalOpen(true);
    } catch {
      setSubmitError(errorMessageText);
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappDirectUrl = `https://wa.me/${formatWhatsAppPhone(whatsapp)}?text=${encodeURIComponent(
    whatsappMessage
  )}`;

  const renderFieldError = (field: keyof ContactFormErrors) => {
    if (!errors[field]) return null;
    return (
      <div
        role="alert"
        className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200/80 text-xs font-medium text-red-600 flex items-center gap-1.5"
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-500" />
        <span>{errors[field]}</span>
      </div>
    );
  };

  return (
    <section
      id="contacto"
      className="relative overflow-hidden pt-10 pb-6 sm:pt-14 sm:pb-10 bg-gradient-to-b from-[#F8FAFD] via-white to-white font-['Plus_Jakarta_Sans',sans-serif]"
    >
      {/* Acentos geométricos diagonales sutiles de identidad LUMESA en esquinas superiores */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-0 h-[340px] overflow-hidden"
      >
        {/* Banda diagonal suave superior izquierda */}
        <svg
          viewBox="0 0 400 340"
          fill="none"
          className="absolute top-0 left-0 w-40 sm:w-72 md:w-96 h-full"
          preserveAspectRatio="none"
        >
          <polygon points="0,0 130,0 0,210" fill="#EBF2FA" opacity="0.85" />
          <polygon points="155,0 190,0 0,305 0,250" fill="#F1F5FB" opacity="0.7" />
        </svg>

        {/* Banda diagonal suave superior derecha (naranja y azul claro) */}
        <svg
          viewBox="0 0 420 340"
          fill="none"
          className="absolute top-0 right-0 w-44 sm:w-80 md:w-[420px] h-full"
          preserveAspectRatio="none"
        >
          <polygon points="270,0 385,0 170,340 80,340" fill="#FCE9DC" opacity="0.65" />
          <polygon points="395,0 420,0 420,165 255,340 205,340" fill="#E6EFF9" opacity="0.75" />
        </svg>
      </div>

      <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 1. ENCABEZADO PRINCIPAL (Barra naranja superior + Título + Subtítulo centrado) */}
        <header className="text-center">
          <div className="flex justify-center mb-4">
            <span
              aria-hidden="true"
              className="inline-block w-9 h-[4px] rounded-full bg-[#F27C36]"
            />
          </div>

          <h1 className="text-[26px] sm:text-4xl font-extrabold text-[#0D2545] tracking-tight leading-tight text-balance">
            <FormattedText text={title} />
          </h1>

          <p className="mt-3 text-sm sm:text-[15.5px] text-[#4B5B70] leading-relaxed max-w-lg mx-auto">
            <FormattedText text={subtitle} />
          </p>
        </header>

        {/* 2. BOTÓN PRINCIPAL DE WHATSAPP (Píldora verde sólida centrada) */}
        <div className="mt-6 sm:mt-7 flex justify-center">
          <a
            href={whatsappDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 sm:px-8 py-3 rounded-full bg-[#1FA84F] hover:bg-[#199143] active:bg-[#147A38] text-white font-semibold text-sm sm:text-[15px] shadow-[0_8px_20px_-6px_rgba(31,168,79,0.5)] transition-all"
          >
            <WhatsAppBrandIcon className="w-5 h-5 shrink-0" />
            <span>{whatsappCtaText}</span>
          </a>
        </div>

        {/* SEPARADOR VISUAL "— o —" */}
        <div
          className="my-6 sm:my-7 max-w-md mx-auto flex items-center gap-4"
          aria-hidden="true"
        >
          <div className="flex-1 h-px bg-slate-200" />
          <span className="text-xs font-bold text-[#0D2545]/70">o</span>
          <div className="flex-1 h-px bg-slate-200" />
        </div>

        {/* 3. ENCABEZADO INFORMATIVO DE CORREO ELECTRÓNICO */}
        <div className="text-center space-y-1.5 mb-6">
          <h2 className="text-xl sm:text-[26px] font-extrabold text-[#0D2545] tracking-tight leading-snug">
            <FormattedText text={emailSectionTitle} />
          </h2>
          <p className="text-xs sm:text-[14.5px] text-[#5B6B80]">
            <FormattedText text={emailSectionSubtitle} />
          </p>
        </div>

        {/* 4. TARJETA FLOTANTE DEL FORMULARIO (6 campos limpios, 1:1 con referencia visual) */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_14px_38px_-12px_rgba(13,37,69,0.14)] p-4 sm:p-7 space-y-3.5 sm:space-y-4"
        >
          {/* Fila 1: Nombre completo * | Empresa / Institución (2 columnas en desktop, 1 en móvil) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-3.5">
            <div>
              <label htmlFor="contact-name" className="sr-only">
                Nombre completo (obligatorio)
              </label>
              <input
                id="contact-name"
                type="text"
                autoComplete="name"
                placeholder="Nombre completo *"
                value={formData.name}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value });
                  clearFieldError('name');
                }}
                aria-invalid={!!errors.name}
                className={`w-full text-sm text-[#0D2545] placeholder-[#4B5B70] px-3.5 py-2.5 rounded-lg border bg-white focus:outline-none focus:ring-2 transition ${
                  errors.name
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                    : 'border-slate-300/90 hover:border-slate-400 focus:border-[#0D2545] focus:ring-[#0D2545]/10'
                }`}
              />
              {renderFieldError('name')}
            </div>

            <div>
              <label htmlFor="contact-company" className="sr-only">
                Empresa / Institución (opcional)
              </label>
              <input
                id="contact-company"
                type="text"
                autoComplete="organization"
                placeholder="Empresa / Institución"
                value={formData.company}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                className="w-full text-sm text-[#0D2545] placeholder-[#4B5B70] px-3.5 py-2.5 rounded-lg border border-slate-300/90 hover:border-slate-400 bg-white focus:outline-none focus:border-[#0D2545] focus:ring-2 focus:ring-[#0D2545]/10 transition"
              />
            </div>
          </div>

          {/* Campo 3: Correo electrónico * */}
          <div>
            <label htmlFor="contact-email" className="sr-only">
              Correo electrónico (obligatorio)
            </label>
            <input
              id="contact-email"
              type="email"
              autoComplete="email"
              placeholder="Correo electrónico *"
              value={formData.email}
              onChange={(e) => {
                setFormData({ ...formData, email: e.target.value });
                clearFieldError('email');
              }}
              aria-invalid={!!errors.email}
              className={`w-full text-sm text-[#0D2545] placeholder-[#4B5B70] px-3.5 py-2.5 rounded-lg border bg-white focus:outline-none focus:ring-2 transition ${
                errors.email
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                  : 'border-slate-300/90 hover:border-slate-400 focus:border-[#0D2545] focus:ring-[#0D2545]/10'
              }`}
            />
            {renderFieldError('email')}
          </div>

          {/* Campo 4: Teléfono / WhatsApp * */}
          <div>
            <label htmlFor="contact-phone" className="sr-only">
              Teléfono / WhatsApp (obligatorio)
            </label>
            <input
              id="contact-phone"
              type="tel"
              autoComplete="tel"
              placeholder="Teléfono / WhatsApp *"
              value={formData.phone}
              onChange={(e) => {
                setFormData({ ...formData, phone: e.target.value });
                clearFieldError('phone');
              }}
              aria-invalid={!!errors.phone}
              className={`w-full text-sm text-[#0D2545] placeholder-[#4B5B70] px-3.5 py-2.5 rounded-lg border bg-white focus:outline-none focus:ring-2 transition ${
                errors.phone
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                  : 'border-slate-300/90 hover:border-slate-400 focus:border-[#0D2545] focus:ring-[#0D2545]/10'
              }`}
            />
            {renderFieldError('phone')}
          </div>

          {/* Campo 5: Motivo de contacto * */}
          <div>
            <label htmlFor="contact-reason" className="sr-only">
              Motivo de contacto (obligatorio)
            </label>
            <div className="relative">
              <select
                id="contact-reason"
                value={formData.interest}
                onChange={(e) => {
                  setFormData({ ...formData, interest: e.target.value });
                  clearFieldError('interest');
                }}
                aria-invalid={!!errors.interest}
                className={`w-full appearance-none text-sm px-3.5 py-2.5 pr-10 rounded-lg border bg-white focus:outline-none focus:ring-2 transition cursor-pointer ${
                  formData.interest ? 'text-[#0D2545]' : 'text-[#4B5B70]'
                } ${
                  errors.interest
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                    : 'border-slate-300/90 hover:border-slate-400 focus:border-[#0D2545] focus:ring-[#0D2545]/10'
                }`}
              >
                <option value="" disabled>
                  Motivo de contacto *
                </option>
                {contactReasons.map((reason) => (
                  <option key={reason} value={reason} className="text-[#0D2545]">
                    {reason}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="w-4 h-4 text-[#0D2545] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
            </div>
            {renderFieldError('interest')}
          </div>

          {/* Campo 6: Cuéntanos brevemente sobre tu solicitud * */}
          <div>
            <label htmlFor="contact-message" className="sr-only">
              Cuéntanos brevemente sobre tu solicitud (obligatorio)
            </label>
            <textarea
              id="contact-message"
              rows={4}
              maxLength={maxMessageLength}
              placeholder="Cuéntanos brevemente sobre tu solicitud *"
              value={formData.message}
              onChange={(e) => {
                setFormData({
                  ...formData,
                  message: e.target.value.slice(0, maxMessageLength)
                });
                clearFieldError('message');
              }}
              aria-invalid={!!errors.message}
              className={`w-full text-sm text-[#0D2545] placeholder-[#4B5B70] px-3.5 py-2.5 rounded-lg border bg-white focus:outline-none focus:ring-2 transition resize-y ${
                errors.message
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                  : 'border-slate-300/90 hover:border-slate-400 focus:border-[#0D2545] focus:ring-[#0D2545]/10'
              }`}
            />
            <div className="mt-1 flex items-start justify-between gap-3">
              <div className="flex-1">{renderFieldError('message')}</div>
              <span className="text-[11px] font-medium text-slate-500 tabular-nums shrink-0 pt-0.5">
                {formData.message.length} / {maxMessageLength}
              </span>
            </div>
          </div>

          {/* Mensaje de error técnico (conservando datos capturados) */}
          {submitError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{submitError}</p>
                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1FA84F] hover:underline"
                >
                  <span>Contactar por WhatsApp ahora</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* Leyenda de Aviso de Privacidad */}
          <p className="text-center text-xs text-[#4B5B70] pt-1 leading-relaxed">
            Al enviar este formulario, aceptas nuestro{' '}
            <button
              type="button"
              onClick={() => setIsPrivacyModalOpen(true)}
              className="text-[#F27C36] hover:text-[#d96624] font-semibold underline underline-offset-2 transition-colors cursor-pointer"
            >
              {privacyNoticeTitle}
            </button>
            .
          </p>

          {/* Botón de envío corporativo */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-6 rounded-lg bg-[#0D2545] hover:bg-[#163661] active:bg-[#091A32] text-white font-bold text-sm sm:text-[15px] shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Enviando solicitud...</span>
              </>
            ) : (
              <span>{formButtonText}</span>
            )}
          </button>
        </form>
      </div>

      {/* ============================================================ */}
      {/* MODAL DE CONFIRMACIÓN DE ENVÍO EXITOSO (Con botón X)         */}
      {/* ============================================================ */}
      {isSuccessModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-success-title"
        >
          <div
            onClick={handleCloseSuccessModal}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity"
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 sm:p-8 text-center">
            <button
              type="button"
              onClick={handleCloseSuccessModal}
              aria-label="Cerrar confirmación"
              className="absolute top-3.5 right-3.5 p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 rounded-full bg-emerald-100 text-[#1FA84F] flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h3
              id="contact-success-title"
              className="text-xl sm:text-2xl font-extrabold text-[#0D2545] mb-2"
            >
              {successTitle}
            </h3>

            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              {successMessage}
            </p>

            <button
              type="button"
              onClick={handleCloseSuccessModal}
              className="w-full py-3 px-5 rounded-lg bg-[#0D2545] hover:bg-[#163661] text-white text-sm font-bold transition cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL DE AVISO DE PRIVACIDAD                                 */}
      {/* ============================================================ */}
      {isPrivacyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <div
            onClick={() => setIsPrivacyModalOpen(false)}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs transition-opacity"
          />
          <div className="relative z-10 w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[88vh] overflow-hidden">
            <div className="shrink-0 bg-[#0D2545] text-white px-5 py-4 flex items-center justify-between border-b border-[#1E3A5F]">
              <div className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck className="w-5 h-5 text-[#F27C36] shrink-0" />
                <h3
                  id="privacy-modal-title"
                  className="text-base sm:text-lg font-extrabold truncate"
                >
                  {privacyNoticeTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPrivacyModalOpen(false)}
                aria-label="Cerrar Aviso de Privacidad"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain min-h-0 p-5 sm:p-7 space-y-3 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {privacyNoticeContent}
            </div>

            <div className="shrink-0 px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setIsPrivacyModalOpen(false)}
                className="px-5 py-2.5 rounded-lg bg-[#0D2545] hover:bg-[#163661] text-white text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
