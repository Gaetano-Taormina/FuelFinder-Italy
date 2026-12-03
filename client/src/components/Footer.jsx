import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const Footer = memo(function Footer() {
    const { t, i18n } = useTranslation();
    const [showPrivacy, setShowPrivacy] = useState(false);
    const dialogRef = useRef(null);
    const footerProps = useMemo(() => ({ __html: t('footer_text') }), [t]);
    const isIt = i18n?.language?.startsWith('it');

    const openPrivacy = useCallback(() => setShowPrivacy(true), []);
    const closePrivacy = useCallback(() => setShowPrivacy(false), []);
    const handleDialogClick = useCallback((e) => {
        if (e.target === dialogRef.current) setShowPrivacy(false);
    }, []);
    const handleDialogKeyDown = useCallback((e) => {
        if (e.key === 'Escape') setShowPrivacy(false);
    }, []);

    return (
        <footer className="mt-8 mb-4 text-center text-sm text-slate-700 dark:text-slate-300">
            <p dangerouslySetInnerHTML={footerProps} />
            <p className="mt-2">
                <button
                    type="button"
                    onClick={openPrivacy}
                    className="underline hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                    Privacy Policy
                </button>
            </p>

            {showPrivacy && (
                // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- backdrop click + Escape are the standard dialog close pattern
                <dialog
                    ref={dialogRef}
                    open
                    aria-labelledby="privacy-modal-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-left"
                    onClick={handleDialogClick}
                    onKeyDown={handleDialogKeyDown}
                >
                    <div className="max-w-lg w-full rounded-xl bg-white dark:bg-slate-800 p-6 shadow-xl text-slate-800 dark:text-slate-200">
                        <h2 id="privacy-modal-title" className="text-lg font-semibold mb-3">
                            {isIt ? 'Informativa Privacy (GDPR)' : 'Privacy Policy (GDPR)'}
                        </h2>
                        <ul className="space-y-2 text-sm list-disc pl-5">
                            <li>
                                {isIt
                                    ? 'Geolocalizzazione: usata solo su tua richiesta per cercare i distributori vicini; le coordinate non vengono salvate.'
                                    : 'Geolocation: used only on your request to find nearby stations; coordinates are never stored.'}
                            </li>
                            <li>
                                {isIt
                                    ? 'Cookie e Storage: nessun cookie di profilazione o tracciamento; localStorage salva solo la preferenza tecnica del tema.'
                                    : 'Cookies & Storage: no tracking or profiling cookies; localStorage only stores your theme preference.'}
                            </li>
                            <li>
                                {isIt
                                    ? 'Statistiche tecniche: gli indirizzi IP sono anonimizzati tramite hash SHA-256 con rotazione giornaliera.'
                                    : 'Technical analytics: IP addresses are anonymized via daily-rotating SHA-256 hashes.'}
                            </li>
                        </ul>
                        <div className="mt-5 text-right">
                            <button
                                type="button"
                                onClick={closePrivacy}
                                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-sm font-medium cursor-pointer"
                            >
                                {isIt ? 'Chiudi' : 'Close'}
                            </button>
                        </div>
                    </div>
                </dialog>
            )}
        </footer>
    );
});

export default Footer;
