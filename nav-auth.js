import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setAuthOnlyNavVisible(isAuthenticated) {
  document.querySelectorAll("[data-auth-only]").forEach((el) => {
    el.classList.toggle("d-none", !isAuthenticated);
  });
}

async function renderNavAuth() {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;

  setAuthOnlyNavVisible(Boolean(user));

  const slot = document.getElementById("nav-auth-slot");
  if (!slot) return;

  const hideAnonLogin = slot.dataset.anonEmpty === "true";

  if (!user) {
    if (hideAnonLogin) {
      slot.innerHTML = "";
      return;
    }
    slot.innerHTML =
      '<a href="./login.html" class="btn btn-outline-light btn-sm">Iniciar sesión</a>';
    return;
  }

  const label = escapeHtml(user.email ?? user.id);
  slot.innerHTML = `
    <div class="d-flex flex-wrap align-items-center gap-2">
      <span class="navbar-text text-white small mb-0 text-truncate" style="max-width: 16rem" title="${label}">${label}</span>
      <button type="button" class="btn btn-danger btn-sm" id="nav-auth-logout">Cerrar sesión</button>
    </div>
  `;
  document.getElementById("nav-auth-logout")?.addEventListener("click", async () => {
    await supabase.auth.signOut();
  });
}

renderNavAuth();
supabase.auth.onAuthStateChange(() => {
  renderNavAuth();
});
