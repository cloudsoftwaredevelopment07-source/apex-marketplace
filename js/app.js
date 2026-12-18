const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const loginBtn = document.getElementById("loginBtn");
const signupBtn = document.getElementById("signupBtn");
const logoutBtn = document.getElementById("logoutBtn");
const userMenu = document.getElementById("userMenu");
const authModal = document.getElementById("authModal");
const closeModal = document.getElementById("closeModal");
const authForm = document.getElementById("authForm");
const modalTitle = document.getElementById("modalTitle");
const authSubmit = document.getElementById("authSubmit");
const switchMode = document.getElementById("switchMode");
const switchText = document.getElementById("switchText");
const authMessage = document.getElementById("authMessage");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const strengthBar = document.getElementById("strengthBar");
const strengthText = document.getElementById("strengthText");
const googleBtn = document.getElementById("googleBtn");
const forgotLink = document.getElementById("forgotLink");

let isLoginMode = true;
let isResetMode = false;

function checkPasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score;
}

passwordInput.addEventListener("input", () => {
  if (isLoginMode || isResetMode) {
    strengthBar.style.width = "0%";
    strengthText.textContent = "";
    return;
  }
  const score = checkPasswordStrength(passwordInput.value);
  const colors = ["#ef4444", "#f97316", "#eab308", "#22c55e"];
  const labels = ["Débil", "Regular", "Buena", "Fuerte"];
  strengthBar.style.width = (score * 25) + "%";
  strengthBar.style.background = colors[score - 1] || "#e5e7eb";
  strengthText.textContent = score > 0 ? labels[score - 1] : "";
});

async function init() {
  const { data: { session } } = await sb.auth.getSession();
  if (session) showLoggedIn();
  else showLoggedOut();
}

function showLoggedIn() {
  loginBtn?.classList.add("hidden");
  signupBtn?.classList.add("hidden");
  userMenu?.classList.remove("hidden");
}

function showLoggedOut() {
  loginBtn?.classList.remove("hidden");
  signupBtn?.classList.remove("hidden");
  userMenu?.classList.add("hidden");
}

function openModal(login = true) {
  isLoginMode = login;
  isResetMode = false;
  modalTitle.textContent = login ? "Iniciar sesión" : "Crear cuenta";
  authSubmit.textContent = login ? "Iniciar sesión" : "Registrarse";
  switchText.textContent = login ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?";
  switchMode.textContent = login ? "Regístrate" : "Inicia sesión";
  forgotLink.style.display = login ? "block" : "none";
  passwordInput.style.display = "block";
  authMessage.textContent = "";
  strengthBar.style.width = "0%";
  strengthText.textContent = "";
  authModal.classList.remove("hidden");
  emailInput.focus();
}

function openResetMode() {
  isResetMode = true;
  isLoginMode = false;
  modalTitle.textContent = "Recuperar contraseña";
  authSubmit.textContent = "Enviar enlace";
  switchText.textContent = "¿Recordaste tu contraseña?";
  switchMode.textContent = "Inicia sesión";
  forgotLink.style.display = "none";
  passwordInput.style.display = "none";
  authMessage.textContent = "";
  authModal.classList.remove("hidden");
  emailInput.focus();
}

function closeAuthModal() {
  authModal.classList.add("hidden");
  authForm.reset();
  authMessage.textContent = "";
  isResetMode = false;
  passwordInput.style.display = "block";
}

loginBtn?.addEventListener("click", () => openModal(true));
signupBtn?.addEventListener("click", () => openModal(false));
closeModal?.addEventListener("click", closeAuthModal);
authModal?.addEventListener("click", (e) => { if (e.target === authModal) closeAuthModal(); });
switchMode?.addEventListener("click", () => openModal(!isLoginMode));
forgotLink?.addEventListener("click", openResetMode);

logoutBtn?.addEventListener("click", async () => {
  await sb.auth.signOut();
  showLoggedOut();
});

googleBtn?.addEventListener("click", async () => {
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin }
  });
  if (error) {
    authMessage.textContent = "Error con Google: " + error.message;
    authMessage.classList.add("error");
  }
});

authForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  authMessage.textContent = "Procesando...";
  authMessage.className = "auth-message";

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  try {
    if (isResetMode) {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin
      });
      if (error) throw error;
      authMessage.textContent = "Te enviamos un enlace para restablecer tu contraseña. Revisa tu correo.";
      authMessage.classList.add("success");
      return;
    }

    if (!isLoginMode && checkPasswordStrength(password) < 2) {
      authMessage.textContent = "La contraseña es muy débil. Usa al menos 8 caracteres, una mayúscula y un número.";
      authMessage.classList.add("error");
      return;
    }

    if (isLoginMode) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      authMessage.textContent = "Sesión iniciada";
      authMessage.classList.add("success");
      setTimeout(closeAuthModal, 500);
      showLoggedIn();
    } else {
      const { data, error } = await sb.auth.signUp({ email, password });
      if (error) throw error;

      if (data.user) {
        await sb.from("profiles").upsert({
          id: data.user.id,
          email: email,
          full_name: "",
          role: "user"
        }, { onConflict: "id" });
      }

      authMessage.textContent = "Cuenta creada. Revisa tu correo para confirmar (si está activado) y luego inicia sesión.";
      authMessage.classList.add("success");
      setTimeout(() => { closeAuthModal(); openModal(true); }, 1200);
    }
  } catch (err) {
    authMessage.textContent = err.message || "Error al autenticar";
    authMessage.classList.add("error");
  }
});

sb.auth.onAuthStateChange((event, session) => {
  if (session) showLoggedIn();
  else showLoggedOut();
});

init();
