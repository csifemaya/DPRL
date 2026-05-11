import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const sessionStatus = document.getElementById("session-status");
const loginForm = document.getElementById("login-form");
const loginEmail = document.getElementById("login-email");
const loginPassword = document.getElementById("login-password");
const loginAlert = document.getElementById("login-alert");
const logoutBtn = document.getElementById("logout-btn");

function showAlert(message, variant) {
  loginAlert.textContent = message;
  loginAlert.className = `alert alert-${variant}`;
  loginAlert.classList.remove("d-none");
}

function hideAlert() {
  loginAlert.classList.add("d-none");
}

async function refreshSessionUi() {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (user) {
    sessionStatus.textContent = `Sesión activa: ${user.email ?? user.id}`;
    sessionStatus.className = "text-success small mb-3";
    loginForm.classList.add("d-none");
    logoutBtn.classList.remove("d-none");
  } else {
    sessionStatus.textContent = "No hay sesión iniciada.";
    sessionStatus.className = "text-muted small mb-3";
    loginForm.classList.remove("d-none");
    logoutBtn.classList.add("d-none");
  }
}

supabase.auth.onAuthStateChange(() => {
  refreshSessionUi();
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideAlert();
  const { error } = await supabase.auth.signInWithPassword({
    email: loginEmail.value.trim(),
    password: loginPassword.value,
  });
  if (error) {
    showAlert(error.message, "danger");
    return;
  }
  showAlert("Sesión iniciada correctamente.", "success");
  loginPassword.value = "";
  await refreshSessionUi();
});

logoutBtn.addEventListener("click", async () => {
  hideAlert();
  const { error } = await supabase.auth.signOut();
  if (error) return showAlert(error.message, "danger");
  await refreshSessionUi();
});

refreshSessionUi();
