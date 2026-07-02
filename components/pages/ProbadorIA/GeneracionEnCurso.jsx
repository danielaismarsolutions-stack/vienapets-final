'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './GeneracionEnCurso.module.css';

const FASES = [
  { desde: 0,  texto: 'Analizando la foto de tu perro' },
  { desde: 5,  texto: 'Estudiando el estampado del conjunto' },
  { desde: 12, texto: 'Ajustando el arnés a su cuerpo' },
  { desde: 20, texto: 'Colocando la correa' },
  { desde: 28, texto: 'Añadiendo el portabolsas' },
  { desde: 36, texto: 'Aplicando los últimos detalles' },
  { desde: 45, texto: 'Casi listo' },
];

function getFaseActual(segundos) {
  let idx = 0;
  for (let i = 0; i < FASES.length; i++) {
    if (segundos >= FASES[i].desde) idx = i;
  }
  return idx;
}

export function GeneracionEnCurso({ visible, onCancel }) {
  const [faseIdx, setFaseIdx] = useState(0);
  const [faseKey, setFaseKey] = useState(0); // fuerza re-mount para animación
  const startRef = useRef(null);

  useEffect(() => {
    if (!visible) return;

    document.body.style.overflow = 'hidden';
    startRef.current = Date.now();
    setFaseIdx(0);
    setFaseKey(k => k + 1);

    const interval = setInterval(() => {
      const segundos = Math.floor((Date.now() - startRef.current) / 1000);
      const nuevo = getFaseActual(segundos);
      setFaseIdx(prev => {
        if (nuevo !== prev) setFaseKey(k => k + 1);
        return nuevo;
      });
    }, 500);

    return () => {
      clearInterval(interval);
      document.body.style.overflow = '';
    };
  }, [visible]);

  if (!visible) return null;

  // Radio 80 para el anillo de 160×160 → circunferencia = 2π×80 ≈ 502.65
  const R = 80;
  const SIZE = 160;
  const CX = SIZE / 2;
  const CY = SIZE / 2;

  return (
    <div className={styles.overlay}>
      <div className={styles.container} role="status" aria-live="polite">

        {/* Anillo SVG */}
        <div className={styles.ringWrapper}>
          <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            aria-hidden="true"
          >
            {/* Pista de fondo */}
            <circle
              cx={CX} cy={CY} r={R}
              fill="none"
              stroke="var(--vp-brown)"
              strokeWidth="4"
              opacity="0.15"
            />
            {/* Arco animado */}
            <circle
              cx={CX} cy={CY} r={R}
              fill="none"
              stroke="var(--vp-brown)"
              strokeWidth="4"
              strokeLinecap="round"
              className={styles.ringCircleAnimated}
            />
            {/* Icono central */}
            <g transform={`translate(${CX - 20}, ${CY - 20})`} className={styles.centralIcon}>
              {/* Pata de perro estilizada */}
              <circle cx="20" cy="22" r="7" fill="var(--vp-brown)" />
              <circle cx="12" cy="13" r="4" fill="var(--vp-brown)" />
              <circle cx="20" cy="10" r="4" fill="var(--vp-brown)" />
              <circle cx="28" cy="13" r="4" fill="var(--vp-brown)" />
            </g>
          </svg>
        </div>

        {/* Título rotativo */}
        <h2
          key={faseKey}
          className={styles.faseTexto}
        >
          {FASES[faseIdx].texto}
        </h2>

        {/* Subtítulo constante */}
        <p className={styles.subtitulo}>
          Estamos generando tu vista previa
        </p>

        {/* Tiempo estimado */}
        <p className={styles.tiempoEstimado}>
          Tarda unos 30 segundos
        </p>

        {/* Cancelar (opcional) */}
        {onCancel && (
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onCancel}
            aria-label="Cancelar generación"
          >
            Cancelar
          </button>
        )}
      </div>
    </div>
  );
}
