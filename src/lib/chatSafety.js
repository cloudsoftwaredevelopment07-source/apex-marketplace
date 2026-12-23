const EXTERNAL_LINK = /(https?:\/\/|www\.)/i;
const SECRET_REQUEST = /(password|contraseña|pin de entrega|código qr|seed phrase)/i;

export function chatSafetyError(text) {
  const value = String(text || "");
  if (EXTERNAL_LINK.test(value)) {
    return "Por seguridad no se permiten enlaces externos en el chat";
  }
  if (SECRET_REQUEST.test(value)) {
    return "Por seguridad no envíes claves, PIN ni códigos de entrega en el chat";
  }
  return "";
}
