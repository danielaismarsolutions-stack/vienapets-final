"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./ResultDisplay.module.css";

export function ResultDisplay({ imageBase64, modelo, productPrice, productSlug, remainingUses, onRetry }) {
  const canvasRef = useRef(null);
  const [watermarkedDataUrl, setWatermarkedDataUrl] = useState(null);
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const modelLabel = modelo
    ? modelo.charAt(0).toUpperCase() + modelo.slice(1)
    : "";

  // Pintar imagen + watermark en canvas
  useEffect(() => {
    if (!imageBase64) return;
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      // Watermark
      const fontSize = Math.max(14, Math.round(img.width * 0.018));
      ctx.font = `${fontSize}px sans-serif`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillText("vienapets.com", canvas.width - 20, canvas.height - 20);
      setWatermarkedDataUrl(canvas.toDataURL("image/png"));
    };
    img.src = `data:image/png;base64,${imageBase64}`;
  }, [imageBase64]);

  const priceFormatted = productPrice != null
    ? (productPrice / 100).toFixed(2).replace(".", ",") + " €"
    : null;

  const handleDownload = () => {
    if (!watermarkedDataUrl) return;
    const ts = Date.now();
    const a = document.createElement("a");
    a.href = watermarkedDataUrl;
    a.download = `vienapets-probador-${modelo || "resultado"}-${ts}.png`;
    a.click();
  };

  const handleShare = async () => {
    if (!watermarkedDataUrl) return;
    try {
      const blob = await (await fetch(watermarkedDataUrl)).blob();
      const file = new File([blob], `vienapets-${modelo}.png`, { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Arnés VienaPets ${modelLabel} en mi perro`,
          url: "https://vienapets.com",
        });
        return;
      }
    } catch {
      // fallback: mostrar modal con instrucciones
    }
    // En desktop o si share falló → mostrar modal
    setShareModalVisible(true);
  };

  const usesLeft = typeof remainingUses === "number" ? remainingUses : null;

  return (
    <div className={styles.wrapper}>
      {/* Canvas oculto para watermark */}
      <canvas ref={canvasRef} style={{ display: "none" }} />

      {/* Imagen resultado */}
      <div className={styles.imageFrame}>
        {watermarkedDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={watermarkedDataUrl}
            alt={`Visualización IA de tu perro con arnés ${modelLabel}`}
            className={styles.resultImage}
          />
        ) : (
          <div className={styles.imagePlaceholder}>
            Preparando imagen…
          </div>
        )}
      </div>

      {/* Barra de acciones */}
      <div className={styles.actions}>
        {/* Primario: comprar */}
        {productSlug && (
          <a
            href={`/producto/${productSlug}`}
            className="vp-btn olive full"
            style={{ textAlign: "center", display: "flex", justifyContent: "center" }}
          >
            Comprar arnés {modelLabel}{priceFormatted ? ` – ${priceFormatted}` : ""} →
          </a>
        )}

        {/* Descargar */}
        {watermarkedDataUrl && (
          <button onClick={handleDownload} className="vp-btn full">
            Descargar imagen
          </button>
        )}

        {/* Compartir en Instagram */}
        {watermarkedDataUrl && (
          <button onClick={handleShare} className="vp-btn ghost full">
            Compartir en Instagram
          </button>
        )}

        {/* Otra prueba */}
        {usesLeft !== 0 ? (
          <button
            onClick={onRetry}
            type="button"
            className={styles.retryBtn}
          >
            Probar con otra foto
          </button>
        ) : (
          <p className={styles.noUsesMsg}>
            Has usado tus 3 pruebas.{" "}
            <a href="/tienda" style={{ color: "var(--vp-brown)", textDecoration: "underline" }}>
              ¡Visita nuestra tienda!
            </a>
          </p>
        )}
      </div>

      {/* Chip de usos restantes */}
      {usesLeft !== null && (
        <div className={styles.usesChip}>
          {usesLeft === 0
            ? "No te quedan pruebas"
            : usesLeft === 1
            ? "Te queda 1 prueba"
            : `Te quedan ${usesLeft} pruebas`}
        </div>
      )}

      {/* Disclaimer legal */}
      <p className={styles.disclaimer}>
        El resultado es una recomendación orientativa generada con IA. Consulta nuestra{" "}
        <a href="/guia-tallas" style={{ color: "var(--vp-brown)", textDecoration: "underline" }}>
          guía de tallas
        </a>{" "}
        antes de comprar para asegurar el ajuste correcto.
      </p>

      {/* Modal instrucciones compartir (desktop fallback) */}
      {shareModalVisible && (
        <div
          className={styles.shareModalOverlay}
          onClick={() => setShareModalVisible(false)}
        >
          <div
            className={styles.shareModalCard}
            onClick={e => e.stopPropagation()}
          >
            <button
              className={styles.shareModalClose}
              onClick={() => setShareModalVisible(false)}
              aria-label="Cerrar"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
            <p className={styles.shareModalText}>
              Descarga la imagen y súbela a Instagram desde tu móvil.
            </p>
            <button onClick={() => { handleDownload(); setShareModalVisible(false); }} className="vp-btn olive full">
              Descargar imagen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
