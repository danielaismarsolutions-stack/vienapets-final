import "server-only";

import { createHmac, timingSafeEqual } from "crypto";

// HMAC-SHA256 para proteger las páginas de administración (CLAUDE.md §8).
// No hay panel admin propio: estas rutas son one-shot links enviados por email
// a Lucía. El token codifica el sujeto (orderId o "*" para master), el momento
// de emisión y una firma que sólo quien tiene SHIPPING_LINK_SECRET puede generar.
//
// Formato del token: base64url("<subject>.<timestamp>.<hmac>")
// El HMAC cubre "subject.timestamp" para que no se pueda reutilizar un token
// de una orden en otra cambiando la URL.

const SEP = ".";

function b64url(str) {
  return Buffer.from(str).toString("base64url");
}

function fromB64url(str) {
  return Buffer.from(str, "base64url").toString("utf8");
}

function hmacOf(secret, message) {
  return createHmac("sha256", secret).update(message).digest("hex");
}

/**
 * Genera un token firmado para el subject dado.
 *
 * @param {string} subject   orderId o "*" para master.
 * @param {string} secret    Clave SHIPPING_LINK_SECRET.
 * @returns {string}         Token opaco (base64url).
 */
export function signToken(subject, secret) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const payload = `${subject}${SEP}${timestamp}`;
  const sig = hmacOf(secret, payload);
  return b64url(`${payload}${SEP}${sig}`);
}

/**
 * Verifica un token. Devuelve true sólo si la firma es válida, el subject
 * coincide (o el token es master con subject="*") y no ha expirado.
 *
 * @param {string} token        Token a verificar.
 * @param {string} subject      orderId esperado.
 * @param {string} secret       Clave SHIPPING_LINK_SECRET.
 * @param {number} [maxAgeSecs] Ventana de validez en segundos (default 7 días).
 * @returns {boolean}
 */
export function verifyToken(token, subject, secret, maxAgeSecs = 7 * 24 * 3600) {
  if (!token || !subject || !secret) return false;
  let decoded;
  try {
    decoded = fromB64url(token);
  } catch {
    return false;
  }

  const parts = decoded.split(SEP);
  if (parts.length < 3) return false;

  // sig es la última parte; el resto es el payload (subject y timestamp pueden
  // contener SEP si el orderId tuviera puntos, aunque en la práctica es UUID).
  const sig = parts[parts.length - 1];
  const payload = parts.slice(0, -1).join(SEP);
  const payloadParts = payload.split(SEP);
  if (payloadParts.length < 2) return false;

  const tokenSubject = payloadParts.slice(0, -1).join(SEP);
  const timestamp = Number(payloadParts[payloadParts.length - 1]);

  // Verificar subject: el token de master ("*") vale para cualquier orderId.
  const subjectOk = tokenSubject === subject || tokenSubject === "*";
  if (!subjectOk) return false;

  // Verificar firma con comparación en tiempo constante.
  const expected = hmacOf(secret, payload);
  try {
    const sigBuf = Buffer.from(sig, "hex");
    const expBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expBuf.length) return false;
    if (!timingSafeEqual(sigBuf, expBuf)) return false;
  } catch {
    return false;
  }

  // Verificar caducidad.
  const now = Math.floor(Date.now() / 1000);
  if (Number.isNaN(timestamp) || now - timestamp > maxAgeSecs) return false;

  return true;
}

/**
 * Genera la URL completa de la página de envío para un pedido.
 *
 * @param {string} orderId
 * @param {string} secret
 * @param {string} siteUrl  process.env.NEXT_PUBLIC_SITE_URL
 * @returns {string}
 */
export function shippingPageUrl(orderId, secret, siteUrl) {
  const base = (siteUrl || "https://vienapets.com").replace(/\/$/, "");
  const token = signToken(orderId, secret);
  return `${base}/admin/enviar/${orderId}?token=${token}`;
}

/**
 * Genera la URL completa de la página master de pedidos.
 *
 * @param {string} secret
 * @param {string} siteUrl
 * @returns {string}
 */
export function pedidosPageUrl(secret, siteUrl) {
  const base = (siteUrl || "https://vienapets.com").replace(/\/$/, "");
  const token = signToken("*", secret);
  return `${base}/admin/pedidos?token=${token}`;
}
