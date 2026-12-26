import React, { useEffect, useRef, useState } from 'react';
import { ConfirmationResult } from 'firebase/auth';
import { BookOpen, Languages, Moon, Phone, QrCode, ShieldCheck, Sun } from 'lucide-react';
import {
  auth,
  getRedirectResult,
  googleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
} from '../lib/firebase';
import type { Language } from '../types';
import { getText } from '../i18n/translations';
import { CompanyLogo } from './CompanyLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareAppQrModal } from './ShareAppQrModal';
import { downloadUserGuidePdf } from '../utils/exportReports';

interface LoginScreenProps {
  lang: Language;
  onToggleLang: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  lang,
  onToggleLang,
  isDark,
  onToggleTheme,
}) => {
  const t = getText(lang);
  const [mode, setMode] = useState<'google' | 'phone'>('google');
  const [loading, setLoading] = useState(false);
  const [checkingRedirect, setCheckingRedirect] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [downloadingGuide, setDownloadingGuide] = useState(false);
  const [shareQrOpen, setShareQrOpen] = useState(false);
  const recaptchaRef = useRef<HTMLDivElement>(null);

  const isInAppWebView =
    typeof navigator !== 'undefined' &&
    /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger/i.test(navigator.userAgent);

  const isMobileBrowser =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const isSameAuthOrigin =
    typeof window !== 'undefined' &&
    window.location.hostname === 'gen-lang-client-0755995738.firebaseapp.com';

  const isWebAppHost =
    typeof window !== 'undefined' &&
    window.location.hostname === 'gen-lang-client-0755995738.web.app';

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const formatAuthError = (err: unknown, fallback: string) => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return lang === 'mr'
        ? `हे डोमेन (${host}) Firebase मध्ये मंजूर नाही. Firebase Console → Authentication → Settings → Authorized domains मध्ये "${host}" जोडा.`
        : `Domain (${host}) is not authorized in Firebase. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    if (code === 'auth/popup-closed-by-user') {
      return lang === 'mr'
        ? 'लॉगिन पॉपअप बंद केले गेले. कृपया पुन्हा प्रयत्न करा.'
        : 'Sign-in popup was closed. Please try again.';
    }
    if (code === 'auth/popup-blocked') {
      return lang === 'mr'
        ? 'ब्राउझरने लॉगिन पॉपअप ब्लॉक केले आहे. कृपया पॉपअप Allow करा किंवा मोबाईल OTP वापरा.'
        : 'Browser blocked the sign-in popup. Please allow popups or use Mobile OTP.';
    }
    return err instanceof Error ? err.message : fallback;
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) setCheckingRedirect(false);
    }, 6000);

    getRedirectResult(auth)
      .catch((err: unknown) => {
        if (active) {
          setError(formatAuthError(err, 'Sign-in failed'));
        }
      })
      .finally(() => {
        clearTimeout(timer);
        if (active) {
          setCheckingRedirect(false);
        }
      });
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUserGuide = async () => {
    setDownloadingGuide(true);
    try {
      await downloadUserGuidePdf();
    } finally {
      setDownloadingGuide(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      if (isSameAuthOrigin && isMobileBrowser && !isInIframe) {
        await signInWithRedirect(auth, googleAuthProvider);
        return;
      }
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (
        !isInIframe &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/cancelled-popup-request' ||
          code === 'auth/operation-not-supported-in-this-environment')
      ) {
        if (isWebAppHost && isMobileBrowser) {
          const targetHost = window.location.hostname.replace(/\.web\.app$/, '.firebaseapp.com');
          window.location.href = `https://${targetHost}${window.location.pathname}${window.location.search}`;
          return;
        }
        try {
          await signInWithRedirect(auth, googleAuthProvider);
          return;
        } catch (redirectErr: unknown) {
          setError(formatAuthError(redirectErr, 'Sign-in failed'));
        }
      } else {
        setError(formatAuthError(err, 'Sign-in failed'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = phone.trim();
    if (cleaned.length < 10) {
      setError(lang === 'mr' ? 'योग्य मोबाईल नंबर टाका.' : 'Enter a valid mobile number.');
      return;
    }
    setLoading(true);
    try {
      const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
      });
      const result = await signInWithPhoneNumber(auth, cleaned, verifier);
      setConfirmation(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'OTP could not be sent.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation || otp.trim().length < 6) return;
    setError(null);
    setLoading(true);
    try {
      await confirmation.confirm(otp.trim());
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid OTP.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="bg-blue-900 px-4 py-3 text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <CompanyLogo size="md" />
            <span className="truncate text-base font-bold tracking-tight">
              {t.companyName}
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton lang={lang} variant="header" />
            <button
              type="button"
              onClick={() => setShareQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 min-h-[36px] whitespace-nowrap"
              title={lang === 'mr' ? 'QR कोडने शेअर करा' : 'Share via QR'}
              aria-label={lang === 'mr' ? 'QR कोडने शेअर करा' : 'Share via QR'}
            >
              <QrCode className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{lang === 'mr' ? 'QR शेअर' : 'QR Share'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-white/10 p-2 text-white hover:bg-white/20 min-h-[36px] min-w-[36px]"
              title={
                isDark
                  ? lang === 'mr'
                    ? 'लाईट मोड'
                    : 'Light Mode'
                  : lang === 'mr'
                  ? 'डार्क मोड'
                  : 'Dark Mode'
              }
              aria-label={
                isDark
                  ? lang === 'mr'
                    ? 'लाईट मोड सुरू करा'
                    : 'Switch to light mode'
                  : lang === 'mr'
                  ? 'डार्क मोड सुरू करा'
                  : 'Switch to dark mode'
              }
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 min-h-[36px] whitespace-nowrap"
            >
              <Languages className="h-4 w-4 shrink-0" />
              <span>{lang === 'mr' ? 'EN' : 'मराठी'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-10">
        <div className="grid w-full items-stretch gap-8 lg:grid-cols-12">
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6 lg:p-8">
            <div>
              <div className="flex items-center gap-3.5">
                <CompanyLogo size="lg" />
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  {t.companyName}
                </h1>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{t.auth.subtitle}</p>

              <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700">
                <div className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-bold text-blue-700">01.</span>
                  <span>
                    {lang === 'mr'
                      ? 'इलेक्ट्रिकल मटेरियल खरेदी व अनिवार्य बिल फोटो नोंद'
                      : 'Electrical Material Purchase with Compulsory Bill Photo'}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-bold text-blue-700">02.</span>
                  <span>
                    {lang === 'mr'
                      ? '३३ वाहनांचा पेट्रोल / डिझेल खर्च, ओडोमीटर व मायलेज गणना'
                      : '33-Vehicle Petrol / Diesel Expense, Odometer & Auto Mileage'}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-bold text-blue-700">03.</span>
                  <span>
                    {lang === 'mr'
                      ? 'ऑफिस व IT साहित्य वॉरंटी ट्रॅकिंग आणि दैनिक वाहन GPS अहवाल (PDF + WhatsApp)'
                      : 'Office & IT Warranty Stock + Daily Vahan Ahwal GPS Report (PDF + WhatsApp)'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>19 Bike</span>
                <span aria-hidden="true">·</span>
                <span>13 Tempo</span>
                <span aria-hidden="true">·</span>
                <span>1 JCB</span>
                <span aria-hidden="true">·</span>
                <span>33 Fleet Ready</span>
              </div>
              <button
                type="button"
                disabled={downloadingGuide}
                onClick={handleUserGuide}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-60 min-h-[36px]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{downloadingGuide ? '...' : t.common.userGuidePdf}</span>
              </button>
            </div>
          </section>

          <section className="flex flex-col justify-center rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6 lg:p-8">
            <div className="flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('google');
                  setError(null);
                }}
                className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-colors min-h-[44px] ${
                  mode === 'google'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.auth.googleTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('phone');
                  setError(null);
                }}
                className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-colors min-h-[44px] ${
                  mode === 'phone'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.auth.mobileOtpTab}
              </button>
            </div>

            {mode === 'google' ? (
              <div className="mt-6 space-y-4">
                {isInAppWebView && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
                    {lang === 'mr'
                      ? 'महत्त्वाचे: तुम्ही WhatsApp/इतर अ‍ॅपच्या आतल्या ब्राउझरमध्ये आहात. Google Login पूर्ण होण्यासाठी वरच्या ⋮ मेनूमधून "Open in Chrome" (किंवा Safari) निवडा.'
                      : 'Important: You are in an in-app browser. Tap ⋮ → "Open in Chrome" (or Safari) so Google Sign-In completes properly.'}
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
                  <div className="flex items-center gap-2 font-semibold text-slate-800">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    <span>{lang === 'mr' ? 'भूमिका आधारित सुरक्षित प्रवेश' : 'Role-Based Verified Access'}</span>
                  </div>
                  <p className="mt-1">
                    {lang === 'mr'
                      ? 'Admin, Manager आणि Staff/Driver भूमिकांनुसार सुरक्षित लॉगिन.'
                      : 'Verified login with Admin, Manager, and Staff/Driver access permissions.'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={loading || checkingRedirect}
                  onClick={handleGoogleSignIn}
                  className="flex w-full items-center justify-center gap-3 rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60 min-h-[50px]"
                >
                  <span>
                    {loading || checkingRedirect ? t.auth.signingIn : t.auth.googleSignIn}
                  </span>
                </button>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {!confirmation ? (
                  <form onSubmit={handleSendOtp} className="space-y-3">
                    <label className="block text-sm font-semibold text-slate-700">
                      {t.auth.phoneLabel}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono-tabular text-sm focus:border-blue-600 focus:outline-none min-h-[48px]"
                      required
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60 min-h-[48px]"
                    >
                      <Phone className="h-4 w-4" />
                      <span>{loading ? '...' : t.auth.sendOtp}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-3">
                    <label className="block text-sm font-semibold text-slate-700">
                      {t.auth.otpLabel}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="123456"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono-tabular text-base tracking-widest focus:border-blue-600 focus:outline-none min-h-[48px]"
                      required
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60 min-h-[48px]"
                    >
                      {loading ? '...' : t.auth.verifyOtp}
                    </button>
                  </form>
                )}
                <div id="recaptcha-container" ref={recaptchaRef} />
                <p className="text-xs leading-relaxed text-slate-500">{t.auth.phoneNote}</p>
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}
          </section>
        </div>
      </main>
      {shareQrOpen && <ShareAppQrModal lang={lang} onClose={() => setShareQrOpen(false)} />}
    </div>
  );
};
