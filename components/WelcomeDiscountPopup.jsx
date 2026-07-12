'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import styles from './WelcomeDiscountPopup.module.css';

// Estados del popup tras el submit:
//   'idle'        → formulario inicial
//   'loading'     → enviando
//   'success'     → código enviado por email (NUNCA se muestra en pantalla)
//   'already_sent'→ ya se había enviado antes a este email
//   'ya_cliente'  → email con pedidos pagados (no aplica el descuento)
//   'error'       → error genérico

// Clave versionada del lanzamiento: si existe, el popup no vuelve a salir.
// Se mantiene la clave anterior como fallback para no re-molestar a quien
// ya lo cerró antes de este cambio.
const STORAGE_KEY = 'vienapets_popup_v1';
const LEGACY_STORAGE_KEY = 'vp_popup_dismissed';

// Rutas donde el popup NO debe interrumpir: flujo de pago y confirmación.
const EXCLUDED_PREFIXES = ['/checkout', '/exito'];

export default function WelcomeDiscountPopup() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  // Honeypot anti-bot: campo oculto que un humano nunca rellena.
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const inputRef = useRef(null);
  const cardRef = useRef(null);

  const excluded = EXCLUDED_PREFIXES.some((p) => pathname?.startsWith(p));

  useEffect(() => {
    if (excluded) return;
    if (localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY)) return;

    const timer = setTimeout(() => setVisible(true), 3000);
    return () => clearTimeout(timer);
  }, [excluded]);

  // Si el usuario navega al checkout con el popup abierto, se retira sin
  // marcarlo como visto (podrá volver a salir en otra página).
  useEffect(() => {
    if (excluded && visible) {
      document.body.style.overflow = '';
      setVisible(false);
    }
  }, [excluded, visible]);

  useEffect(() => {
    if (!visible) return;

    document.body.style.overflow = 'hidden';
    inputRef.current?.focus();

    // Esc cierra; Tab queda atrapado dentro del diálogo (focus-trap).
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose();
        return;
      }
      if (e.key !== 'Tab' || !cardRef.current) return;
      const focusables = cardRef.current.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [visible]);

  function handleClose() {
    localStorage.setItem(STORAGE_KEY, '1');
    document.body.style.overflow = '';
    setVisible(false);
  }

  async function handleSubmit() {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus('error');
      setErrorMessage('Introduce un email válido');
      return;
    }

    if (!consent) {
      setStatus('error');
      setErrorMessage('Necesitamos tu consentimiento para enviarte el código');
      return;
    }

    setStatus('loading');
    setErrorMessage('');

    try {
      const res = await fetch('/api/internal/newsletter-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, consent, website }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 400) {
        setStatus('error');
        setErrorMessage(
          data?.error === 'consentimiento_obligatorio'
            ? 'Necesitamos tu consentimiento para enviarte el código'
            : 'Introduce un email válido'
        );
        return;
      }

      if (res.status === 409 && data?.error === 'ya_cliente') {
        setStatus('ya_cliente');
        return;
      }

      if (res.ok && data?.already_sent) {
        localStorage.setItem(STORAGE_KEY, '1');
        setStatus('already_sent');
        return;
      }

      if (res.ok && data?.ok) {
        // Marcamos como visto en el éxito, no sólo al cerrar: tras refrescar
        // no debe reaparecer.
        localStorage.setItem(STORAGE_KEY, '1');
        setStatus('success');
        return;
      }

      setStatus('error');
      setErrorMessage('Algo ha fallado. Vuelve a intentarlo en unos minutos.');
    } catch {
      setStatus('error');
      setErrorMessage('No hemos podido conectar. Revisa tu conexión.');
    }
  }

  function handleRetry() {
    setStatus('idle');
    setErrorMessage('');
  }

  if (!visible) return null;

  return (
    <div className={styles.overlay} onClick={handleClose}>
      <div
        ref={cardRef}
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-popup-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={styles.imageColumn}
          style={{ backgroundImage: "url('/images/productos/daisy-lifestyle-1.webp')" }}
          aria-hidden="true"
        />

        <div className={styles.contentColumn}>
          <button className={styles.closeBtn} onClick={handleClose} aria-label="Cerrar">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          {/* --- FORMULARIO INICIAL --- */}
          {(status === 'idle' || status === 'loading' || status === 'error') && (
            <>
              <p className={styles.pretitle}>Descuento de bienvenida</p>

              <h2 id="welcome-popup-title" className={styles.title}>
                10&nbsp;% de descuento en tu primera compra
              </h2>

              <p className={styles.subtitle}>
                Déjanos tu email y te enviamos el código ahora mismo.
              </p>

              <div>
                <input
                  ref={inputRef}
                  className={styles.input}
                  type="email"
                  required
                  placeholder="tu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={status === 'loading'}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
                />

                {/* Honeypot anti-bot: invisible para humanos (y para lectores
                    de pantalla); si llega relleno, el backend lo descarta. */}
                <div className={styles.honeypot} aria-hidden="true">
                  <label>
                    No rellenes este campo
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </label>
                </div>

                <label className={styles.consentRow}>
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    disabled={status === 'loading'}
                    className={styles.consentCheckbox}
                  />
                  <span className={styles.consentText}>
                    Acepto recibir mi código y comunicaciones de VienaPets;
                    puedo darme de baja cuando quiera.{' '}
                    <a href="/privacidad" target="_blank" rel="noopener">
                      Política de privacidad
                    </a>
                  </span>
                </label>

                {status === 'error' && (
                  <p className={styles.errorMsg}>{errorMessage}</p>
                )}
              </div>

              <button
                type="button"
                className={styles.ctaBtn}
                onClick={status === 'error' ? handleRetry : handleSubmit}
                disabled={status === 'loading'}
              >
                {status === 'loading' ? 'Enviando...' : status === 'error' ? 'Reintentar' : 'Enviarme el código'}
              </button>

              <p className={styles.legal}>
                Te enviaremos el código únicamente por email. Sin spam.
              </p>
            </>
          )}

          {/* --- CÓDIGO ENVIADO --- */}
          {status === 'success' && (
            <>
              <div className={styles.checkIcon} aria-hidden="true">
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                  <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="2" />
                  <polyline points="14,25 21,32 34,17" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              <h2 id="welcome-popup-title" className={styles.titleSuccess}>
                ¡Genial!
              </h2>

              <p className={styles.subtitle}>
                Te hemos enviado tu código a tu correo, revisa tu bandeja de
                entrada y spam.
              </p>

              <button type="button" className={styles.secondaryBtn} onClick={handleClose}>
                Ir a la tienda
              </button>
            </>
          )}

          {/* --- YA SE ENVIÓ ANTES --- */}
          {status === 'already_sent' && (
            <>
              <div className={styles.checkIcon} aria-hidden="true">
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                  <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="2" />
                  <line x1="24" y1="14" x2="24" y2="26" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx="24" cy="33" r="1.5" fill="currentColor" />
                </svg>
              </div>

              <h2 id="welcome-popup-title" className={styles.titleSuccess}>
                Ya tienes tu código
              </h2>

              <p className={styles.subtitle}>
                Ya te enviamos tu código a este email. Revisa tu bandeja de entrada (y spam) por si acaso.
              </p>

              <button type="button" className={styles.secondaryBtn} onClick={handleClose}>
                Entendido
              </button>
            </>
          )}

          {/* --- YA ES CLIENTE --- */}
          {status === 'ya_cliente' && (
            <>
              <h2 id="welcome-popup-title" className={styles.titleSuccess}>
                Ya eres cliente
              </h2>

              <p className={styles.subtitle}>
                Ya eres cliente de VienaPets. Este descuento es exclusivo para nuevas compras.
              </p>

              <a href="/tienda" className={styles.ctaBtn} onClick={handleClose}>
                Ver la tienda
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
