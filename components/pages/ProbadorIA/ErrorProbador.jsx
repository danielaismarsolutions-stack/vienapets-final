"use client";

import styles from "./ErrorProbador.module.css";

const CONFIG = {
  cuota_agotada: {
    titulo: "¡Has usado todas tus pruebas!",
    mensaje: "Has usado todas tus pruebas gratuitas. ¡Visita nuestra tienda para elegir el conjunto que más te guste!",
    accion: "ir_tienda",
  },
  parametros_faltan: {
    titulo: "Ups, algo no ha salido bien",
    mensaje: "Falta algún dato de la foto. Súbela de nuevo por favor.",
    accion: "reintentar",
  },
  lead_no_existe: {
    titulo: "Ups, algo no ha salido bien",
    mensaje: "Tu sesión ha expirado. Vuelve a registrarte para probar.",
    accion: "ir_inicio",
  },
  referencia_no_encontrada: {
    titulo: "Ups, algo no ha salido bien",
    mensaje: "No hemos podido preparar tu prueba. Inténtalo de nuevo en unos minutos.",
    accion: "reintentar",
  },
  referencia_no_descargable: {
    titulo: "Ups, algo no ha salido bien",
    mensaje: "No hemos podido preparar tu prueba. Inténtalo de nuevo en unos minutos.",
    accion: "reintentar",
  },
  generacion_fallida: {
    titulo: "Ups, algo no ha salido bien",
    mensaje: "La generación no ha salido bien esta vez. Prueba con otra foto — mejor si el perro está bien enfocado y sobre un fondo claro.",
    accion: "otra_foto",
  },
  sin_imagen_generada: {
    titulo: "Ups, algo no ha salido bien",
    mensaje: "La generación no ha salido bien esta vez. Prueba con otra foto — mejor si el perro está bien enfocado y sobre un fondo claro.",
    accion: "otra_foto",
  },
  server_error: {
    titulo: "Ups, algo no ha salido bien",
    mensaje: "Algo ha fallado por nuestra parte. Inténtalo de nuevo en unos minutos.",
    accion: "reintentar",
  },
  timeout: {
    titulo: "Ups, algo no ha salido bien",
    mensaje: "La generación está tardando más de lo normal. Vuelve a intentarlo.",
    accion: "reintentar",
  },
  network_error: {
    titulo: "Ups, algo no ha salido bien",
    mensaje: "No hemos podido conectar. Revisa tu conexión.",
    accion: "reintentar",
  },
};

const FALLBACK = CONFIG.server_error;

export function ErrorProbador({ tipo, onReintentar, onIrTienda, onIrInicio }) {
  const cfg = CONFIG[tipo] ?? FALLBACK;

  return (
    <div className={styles.card}>
      {/* Icono */}
      <div className={styles.iconWrapper} aria-hidden="true">
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="14" stroke="#c0392b" strokeWidth="2" />
          <line x1="16" y1="9" x2="16" y2="18" stroke="#c0392b" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="16" cy="23" r="1.5" fill="#c0392b" />
        </svg>
      </div>

      {/* Texto */}
      <h3 className={styles.titulo}>{cfg.titulo}</h3>
      <p className={styles.mensaje}>{cfg.mensaje}</p>

      {/* CTA según tipo */}
      <div className={styles.ctaRow}>
        {cfg.accion === "ir_tienda" && (
          <button type="button" onClick={onIrTienda} className="vp-btn olive">
            Ir a la tienda
          </button>
        )}
        {(cfg.accion === "reintentar" || cfg.accion === "otra_foto") && (
          <button type="button" onClick={onReintentar} className="vp-btn olive">
            {cfg.accion === "otra_foto" ? "Probar con otra foto" : "Reintentar"}
          </button>
        )}
        {cfg.accion === "ir_inicio" && (
          <button type="button" onClick={onIrInicio} className="vp-btn ghost">
            Volver al inicio
          </button>
        )}
      </div>
    </div>
  );
}
