import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { Language } from '../types';
import { getText } from '../i18n/translations';

export const PWAInstallButton: React.FC<{ lang: Language; variant?: 'header' | 'card' }> = ({
  lang,
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isPrivateDevHost =
    hostname.startsWith('ais-dev-') || hostname.includes('aistudio.google.com');

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      const url =
        host.endsWith('.web.app') || host.endsWith('.firebaseapp.com')
          ? window.location.origin
          : 'https://jgmp.web.app';
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'header'
            ? 'inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 min-h-[36px]'
            : 'inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]'
        }
        title={lang === 'mr' ? 'अॅप इन्स्टॉल करा' : 'Install App'}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span className={variant === 'header' ? 'hidden sm:inline' : ''}>
          {lang === 'mr' ? 'अॅप इन्स्टॉल करा' : 'Install App'}
        </span>
        {variant === 'header' && (
          <span className="sm:hidden">{lang === 'mr' ? 'इन्स्टॉल' : 'Install'}</span>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {lang === 'mr'
                      ? 'मोबाईल / PC वर App कसे इन्स्टॉल करावे'
                      : 'How to Install App on Mobile / PC'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {lang === 'mr'
                      ? 'Jay Ganesh Manohar Private Ltd'
                      : 'Installable PWA — Works Offline'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={lang === 'mr' ? 'बंद करा' : 'Close'}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isPrivateDevHost && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-900">
                {lang === 'mr'
                  ? 'महत्त्वाचे: ही खाजगी डेव्हलपमेंट लिंक आहे — ती इतरांच्या मोबाईलवर 403 एरर देईल. कायमस्वरूपी सार्वजनिक लिंकसाठी AI Studio मधून App "Deploy" करा आणि ती Deploy झालेली लिंक सर्वांना शेअर करा.'
                  : 'Important: This is a private dev/editor link and will show a 403 error on other phones. Deploy the app from AI Studio and share the public Deployed URL instead.'}
              </div>
            )}

            {inIframe && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                {lang === 'mr'
                  ? 'टीप: तुम्ही सध्या प्रीव्ह्यू विंडोमध्ये आहात. अ‍ॅप थेट इन्स्टॉल करण्यासाठी अ‍ॅप लिंक नवीन Chrome/Safari टॅबमध्ये उघडा.'
                  : 'Note: You are viewing inside an embedded preview. Open the app URL in a standalone Chrome/Safari tab to install.'}
              </div>
            )}

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-700">
              {isIOS ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="font-bold text-slate-900">
                    {lang === 'mr' ? 'iPhone / iPad (Safari):' : 'iPhone / iPad (Safari):'}
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                    <li>
                      {lang === 'mr'
                        ? 'खाली मध्यभागी असलेल्या Share (↑) बटणावर टॅप करा.'
                        : 'Tap the Share (↑) button at the bottom of Safari.'}
                    </li>
                    <li>
                      {lang === 'mr'
                        ? 'खाली स्क्रोल करून "Add to Home Screen" निवडा व Add दाबा.'
                        : 'Scroll down and tap "Add to Home Screen", then tap Add.'}
                    </li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-bold text-slate-900">
                      {lang === 'mr' ? 'Android मोबाईल (Google Chrome):' : 'Android Mobile (Google Chrome):'}
                    </p>
                    <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                      <li>
                        {lang === 'mr'
                          ? 'Chrome च्या वरच्या उजव्या कोपऱ्यातील ⋮ (तीन ठिपके) मेनू उघडा.'
                          : 'Tap the ⋮ (three dots) menu in the top-right corner of Chrome.'}
                      </li>
                      <li>
                        {lang === 'mr'
                          ? '"Install app" किंवा "Add to Home screen" वर क्लिक करा.'
                          : 'Tap "Install app" or "Add to Home screen" and confirm Install.'}
                      </li>
                    </ol>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-bold text-slate-900">
                      {lang === 'mr' ? 'PC (Chrome / Microsoft Edge):' : 'PC (Chrome / Microsoft Edge):'}
                    </p>
                    <p className="mt-1">
                      {lang === 'mr'
                        ? 'वरच्या अ‍ॅड्रेस बारमध्ये उजव्या बाजूला दिसणाऱ्या Install आयकॉनवर क्लिक करा (किंवा ⋮ -> Cast, save, and share -> Install page as app).'
                        : 'Click the Install icon on the right side of the address bar (or ⋮ -> Cast, save, and share -> Install page as app).'}
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 min-h-[40px]"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>
                  {copied
                    ? lang === 'mr'
                      ? 'लिंक कॉपी झाली!'
                      : 'Link Copied!'
                    : lang === 'mr'
                    ? 'अ‍ॅप लिंक कॉपी करा'
                    : 'Copy App Link'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-xl bg-blue-700 px-5 py-2 text-xs font-bold text-white hover:bg-blue-800 min-h-[40px]"
              >
                {lang === 'mr' ? 'समजले / बंद करा' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  const t = getText(lang);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-md items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg md:bottom-4 md:left-auto md:right-4">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>{t.common.offline}</span>
    </div>
  );
};
