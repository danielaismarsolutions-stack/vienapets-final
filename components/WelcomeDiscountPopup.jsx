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

    const timer = setTimeout(() => setVisible(true), 4000);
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
        const json = await res.json().catch(() => ({}));
        setStatus('error');
        setErrorMessage(json.error || 'Email no válido');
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
    <div className={styles.overlay} onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}>
      <div
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-popup-title"
      >
        <button className={styles.closeBtn} onClick={handleClose} aria-label="Cerrar">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {status !== 'success' ? (
          <>
            <h2 id="welcome-popup-title" className={styles.title}>10% de descuento</h2>
            <p className={styles.subtitle}>
              Consigue un 10% en tu primer pedido suscribiéndote a nuestra newsletter.
            </p>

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

            <button
              type="button"
              className={styles.ctaBtn}
              onClick={handleSubmit}
              disabled={status === 'loading'}
            >
              {status === 'loading' ? 'Enviando...' : 'Quiero mi descuento'}
            </button>

            <p className={styles.legal}>
              Al suscribirte aceptas nuestra{' '}
              <a href="/politica-privacidad">política de privacidad</a>.
              {' '}Puedes darte de baja en cualquier momento.
            </p>
          </>
        ) : (
          <>
            <h2 id="welcome-popup-title" className={styles.title}>Te damos la bienvenida</h2>
            <p className={styles.subtitle}>
              Usa este código en tu primer pedido para conseguir un 10% de descuento:
            </p>
            <div className={styles.code}>BIENVENIDA10</div>
            <p className={styles.successNote}>Te lo hemos enviado también a tu correo.</p>
            <button type="button" className={styles.secondaryBtn} onClick={handleClose}>
              Seguir comprando
            </button>
          </>
        )}
      </div>
    </div>
  );
}
