'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './WelcomeDiscountPopup.module.css';

// Estados del popup tras el submit:
//   'idle'        → formulario inicial
//   'loading'     → enviando
//   'success'     → código enviado por email
//   'already_sent'→ ya se había enviado antes a este email
//   'ya_cliente'  → email con pedidos pagados (no aplica el descuento)
//   'error'       → error genérico

export default function WelcomeDiscountPopup() {
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (localStorage.getItem('vp_popup_dismissed')) return;

    const timer = setTimeout(() => setVisible(true), 800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!visible) return;

    document.body.style.overflow = 'hidden';
    inputRef.current?.focus();

    const handleEscape = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [visible]);

  function handleClose() {
    localStorage.setItem('vp_popup_dismissed', '1');
    document.body.style.overflow = '';
    setVisible(false);
  }

  async function handleSubmit() {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus('error');
      setErrorMessage('Introduce un email válido');
      return;
    }

    setStatus('loading');
    setErrorMessage('');

    try {
      const res = await fetch('/api/internal/newsletter-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 400) {
        setStatus('error');
        setErrorMessage('Introduce un email válido');
        return;
      }

      if (res.status === 409 && data?.error === 'ya_cliente') {
        setStatus('ya_cliente');
        return;
      }

      if (res.ok && data?.already_sent) {
        setStatus('already_sent');
        return;
      }

      if (res.ok && data?.ok) {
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
                Al continuar aceptas nuestra{' '}
                <a href="/privacidad">política de privacidad</a>.
                {' '}Puedes darte de baja en cualquier momento.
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
                Revisa tu email — te acabamos de enviar tu código de 10&nbsp;%.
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
