'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './WelcomeDiscountPopup.module.css';

export default function WelcomeDiscountPopup() {
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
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

      if (res.status === 200) {
        setStatus('success');
      } else if (res.status === 400) {
        setStatus('error');
        setErrorMessage('Introduce un email válido');
      } else {
        setStatus('error');
        setErrorMessage('Algo ha fallado. Inténtalo de nuevo en unos minutos.');
      }
    } catch {
      setStatus('error');
      setErrorMessage('No hemos podido conectar. Revisa tu conexión.');
    }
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

          {status !== 'success' ? (
            <>
              <p className={styles.pretitle}>Newsletter Vienapets</p>

              <h2 id="welcome-popup-title" className={styles.title}>
                Descuento exclusivo para tu próxima compra
              </h2>

              <p className={styles.subtitle}>
                Suscríbete y, tras tu primer pedido, recibirás en tu email un 10&nbsp;% de descuento para tu siguiente compra.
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
                onClick={handleSubmit}
                disabled={status === 'loading'}
              >
                {status === 'loading' ? 'Enviando...' : 'Suscribirme'}
              </button>

              <p className={styles.legal}>
                Al suscribirte aceptas nuestra{' '}
                <a href="/politica-privacidad">política de privacidad</a>.
                {' '}Puedes darte de baja en cualquier momento.
              </p>
            </>
          ) : (
            <>
              <div className={styles.checkIcon} aria-hidden="true">
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                  <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="2" />
                  <polyline points="14,25 21,32 34,17" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              <h2 id="welcome-popup-title" className={styles.titleSuccess}>
                ¡Suscrito correctamente!
              </h2>

              <p className={styles.subtitle}>
                Tras completar tu primer pedido, recibirás en tu email un 10&nbsp;% de descuento para tu siguiente compra.
              </p>

              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={handleClose}
              >
                Continuar comprando
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
