import "server-only";

import { sendTransactionalEmail } from "@/lib/brevo/client";
import {
  COLORS,
  FONT_SERIF,
  FONT_BODY,
  getSiteUrl,
  emailShell,
  emailHeader,
  emailFooter,
  ctaButton,
  escapeHtml,
} from "@/lib/emails/templates/_layout";
import { LEGAL_CONTACT_EMAIL, PRIVACY_URL } from "@/lib/legal-info";

function buildWelcomeDiscountHtml(code) {
  const siteUrl = getSiteUrl();
  const privacyUrl = `${siteUrl}${PRIVACY_URL}`;
  const shopUrl = `${siteUrl}/tienda`;

  const body = `
  <tr>
    <td style="padding: 8px 40px 0; text-align: center;">
      <h1 style="margin: 0 0 8px; font-family: ${FONT_SERIF}; font-size: 28px; font-weight: 400; color: ${COLORS.ink}; line-height: 1.25;">
        ¡Bienvenido/a a VienaPets!
      </h1>
      <p style="margin: 0 0 24px; font-family: ${FONT_BODY}; font-size: 15px; color: ${COLORS.inkSoft}; line-height: 1.6;">
        Aquí tienes tu 10&nbsp;% de descuento en tu primera compra.
      </p>
    </td>
  </tr>

  <tr>
    <td style="padding: 0 40px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td align="center" style="background-color: ${COLORS.cardBgSoft}; border: 2px dashed ${COLORS.brand}; border-radius: 8px; padding: 24px 16px;">
            <p style="margin: 0 0 4px; font-family: ${FONT_BODY}; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: ${COLORS.inkMuted};">
              Tu código de descuento
            </p>
            <p style="margin: 8px 0; font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: bold; letter-spacing: 0.1em; color: ${COLORS.brand};">
              ${escapeHtml(code)}
            </p>
            <p style="margin: 4px 0 0; font-family: ${FONT_BODY}; font-size: 14px; color: ${COLORS.inkSoft};">
              10&nbsp;% de descuento
            </p>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <tr>
    <td style="padding: 0 40px 24px; text-align: center;">
      <p style="margin: 0 0 20px; font-family: ${FONT_BODY}; font-size: 14px; color: ${COLORS.inkSoft}; line-height: 1.6;">
        Introdúcelo al hacer la compra en el paso de pago.
      </p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
        <tr>
          <td align="center" bgcolor="${COLORS.brand}" style="border-radius: 6px;">
            <a href="${shopUrl}" style="display: inline-block; padding: 13px 28px; font-family: ${FONT_BODY}; font-size: 14px; font-weight: bold; color: #FEFBF4; text-decoration: none; border-radius: 6px;">
              Descubrir la tienda
            </a>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <tr>
    <td style="padding: 0 40px 32px; text-align: center;">
      <p style="margin: 0; font-family: ${FONT_BODY}; font-size: 12px; color: ${COLORS.inkMuted}; line-height: 1.6;">
        El código es válido para tu primera compra. Un solo uso por cliente.
      </p>
    </td>
  </tr>`;

  // Footer adaptado: este email es de captación (no de pedido), ajustar texto RGPD
  const footer = `
  <tr>
    <td style="padding: 28px 32px 36px; border-top: 1px solid ${COLORS.border};">
      <p style="margin: 0 0 10px; font-family: ${FONT_BODY}; font-size: 12px; line-height: 1.6; color: ${COLORS.inkMuted};">
        Recibes este email porque te suscribiste al newsletter de Viena Pets.
        Puedes consultar cómo tratamos tus datos en nuestra
        <a href="${privacyUrl}" style="color: ${COLORS.brand}; text-decoration: underline;">Política de Privacidad</a>
        o escribiéndonos a
        <a href="mailto:${LEGAL_CONTACT_EMAIL}" style="color: ${COLORS.brand}; text-decoration: underline;">${LEGAL_CONTACT_EMAIL}</a>.
      </p>
      <p style="margin: 0; font-family: ${FONT_BODY}; font-size: 11px; line-height: 1.6; color: ${COLORS.inkMuted};">
        © ${new Date().getFullYear()} Viena Pets · Diseños exclusivos diseñados en España
      </p>
    </td>
  </tr>`;

  return emailShell({
    previewText: `Tu código VIENAPETS10 — 10 % de descuento en tu primera compra`,
    bodyHtml: body,
    footerHtml: footer,
  });
}

/**
 * Envía el email de bienvenida con el código de descuento de primera compra.
 * Sigue el mismo patrón que lib/emails/send.js: no lanza excepciones,
 * delega el envío a sendTransactionalEmail de lib/brevo/client.js.
 *
 * @param {string} email   Destinatario (email sin normalizar)
 * @param {string} code    Código de descuento (ej. 'VIENAPETS10')
 * @returns {Promise<string>} messageId de Brevo
 */
export async function sendWelcomeDiscountEmail(email, code = "VIENAPETS10") {
  const html = buildWelcomeDiscountHtml(code);
  return sendTransactionalEmail({
    to: email,
    subject: `Tu 10 % de descuento en VienaPets · Código ${code}`,
    htmlContent: html,
  });
}
