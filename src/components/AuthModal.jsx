import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";

function checkPasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

const STRENGTH_COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e"];
const STRENGTH_LABELS = ["Débil", "Regular", "Buena", "Fuerte"];

export default function AuthModal({ open, mode, onMode, onClose, onSignedUp }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    setMessage("");
    setMessageType("");
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, mode, onClose]);

  if (!open) return null;

  const isLogin = mode === "login";
  const isReset = mode === "reset";
  const score = !isLogin && !isReset ? checkPasswordStrength(password) : 0;

  function goAfterAuth() {
    const next = params.get("next");
    if (next && next.startsWith("/") && !next.startsWith("//")) navigate(next);
  }

  async function onGoogle() {
    setMessage("");
    setMessageType("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      setMessage(`Error con Google: ${error.message}`);
      setMessageType("error");
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setMessage("Procesando...");
    setMessageType("");

    try {
      if (isReset) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setMessage("Te enviamos un enlace para restablecer tu contraseña. Revisa tu correo.");
        setMessageType("success");
        return;
      }

      if (!isLogin && checkPasswordStrength(password) < 2) {
        setMessage("La contraseña es muy débil. Usa al menos 8 caracteres, una mayúscula y un número.");
        setMessageType("error");
        return;
      }

      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setMessage("Sesión iniciada");
        setMessageType("success");
        setTimeout(() => {
          onClose();
          goAfterAuth();
        }, 500);
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      if (data.user) await onSignedUp(data.user, email.trim());
      setMessage("Cuenta creada. Revisa tu correo para confirmar (si está activado) y luego inicia sesión.");
      setMessageType("success");
      setTimeout(() => onMode("login"), 1200);
    } catch (err) {
      setMessage(err.message || "Error al autenticar");
      setMessageType("error");
    } finally {
      setSubmitting(false);
    }
  }

  const title = isReset ? "Recuperar contraseña" : isLogin ? "Iniciar sesión" : "Crear cuenta";
  const submitLabel = isReset ? "Enviar enlace" : isLogin ? "Iniciar sesión" : "Registrarse";

  return (
    <div className="modal" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">&times;</button>
        <h2 id="auth-title">{title}</h2>
        <button type="button" className="google-btn" onClick={onGoogle}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          Continuar con Google
        </button>
        <div className="auth-divider">o</div>
        <form onSubmit={onSubmit}>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Correo electrónico"
            required
            autoFocus
          />
          {!isReset && (
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Contraseña"
              required
            />
          )}
          {!isLogin && !isReset && (
            <>
              <div className="strength"><div className="strength-bar" style={{ width: `${score * 25}%`, background: STRENGTH_COLORS[score - 1] || "#e5e7eb" }} /></div>
              <p className="strength-text">{score > 0 ? STRENGTH_LABELS[score - 1] : ""}</p>
            </>
          )}
          {isLogin && (
            <div className="forgot-link" onClick={() => onMode("reset")}>¿Olvidaste tu contraseña?</div>
          )}
          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>{submitLabel}</button>
        </form>
        <p className="modal-switch">
          <span>{isReset ? "¿Recordaste tu contraseña?" : isLogin ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}</span>{" "}
          <button type="button" className="link-btn" onClick={() => onMode(isLogin ? "signup" : "login")}>
            {isLogin ? "Regístrate" : "Inicia sesión"}
          </button>
        </p>
        {message && <p className={`auth-message ${messageType}`}>{message}</p>}
      </div>
    </div>
  );
}
