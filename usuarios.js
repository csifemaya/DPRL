import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const connectionStatus = document.getElementById("connection-status");
const usuarioForm = document.getElementById("usuario-form");
const usuarioId = document.getElementById("usuario-id");
const usuarioNombre = document.getElementById("usuario-nombre");
const usuarioEmail = document.getElementById("usuario-email");
const usuarioRol = document.getElementById("usuario-rol");
const usuarioActivo = document.getElementById("usuario-activo");
const usuariosBody = document.getElementById("usuarios-body");
const refreshUsuariosBtn = document.getElementById("refresh-usuarios");
const cancelUsuarioBtn = document.getElementById("cancel-usuario");
const openUsuarioModalBtn = document.getElementById("open-usuario-modal");
const saveUsuarioBtn = document.getElementById("save-usuario");
const usuarioModalLabel = document.getElementById("usuarioModalLabel");
const usuarioModalEl = document.getElementById("usuarioModal");
const usuarioModal = new bootstrap.Modal(usuarioModalEl);

async function checkConnection() {
  const { error } = await supabase
    .from("usuarios")
    .select("id", { count: "exact", head: true });

  if (error) {
    connectionStatus.textContent = `Error de conexión: ${error.message}`;
    connectionStatus.className = "text-danger";
    return false;
  }

  connectionStatus.textContent = "Conectado correctamente a Supabase";
  connectionStatus.className = "text-success";
  return true;
}

function usuarioRowTemplate(item) {
  const roleBadgeClass =
    item.rol === "admin"
      ? "text-bg-danger"
      : item.rol === "coordinador"
      ? "text-bg-warning"
      : "text-bg-info";
  const activeBadgeClass = item.activo ? "text-bg-success" : "text-bg-secondary";

  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>${item.nombre}</td>
    <td>${item.email}</td>
    <td><span class="badge ${roleBadgeClass}">${item.rol}</span></td>
    <td><span class="badge ${activeBadgeClass}">${item.activo ? "Activo" : "Inactivo"}</span></td>
    <td>
      <div class="d-flex gap-2">
        <button data-action="edit" class="btn btn-sm btn-outline-primary">Editar</button>
        <button class="btn btn-sm btn-outline-danger" data-action="delete">Eliminar</button>
      </div>
    </td>
  `;

  tr.querySelector('[data-action="edit"]').addEventListener("click", () => {
    usuarioId.value = item.id;
    usuarioNombre.value = item.nombre;
    usuarioEmail.value = item.email;
    usuarioRol.value = item.rol;
    usuarioActivo.value = String(item.activo);
    usuarioModalLabel.textContent = "Editar usuario";
    usuarioModal.show();
  });

  tr.querySelector('[data-action="delete"]').addEventListener("click", async () => {
    if (!confirm("¿Eliminar usuario?")) return;
    const { error } = await supabase.from("usuarios").delete().eq("id", item.id);
    if (error) return alert(error.message);
    await loadUsuarios();
  });

  return tr;
}

async function loadUsuarios() {
  const { data, error } = await supabase
    .from("usuarios")
    .select("*")
    .order("created_at", { ascending: false });

  usuariosBody.innerHTML = "";
  if (error) {
    usuariosBody.innerHTML = `<tr><td colspan="5">${error.message}</td></tr>`;
    return;
  }
  if (!data.length) {
    usuariosBody.innerHTML = '<tr><td colspan="5">Sin usuarios</td></tr>';
    return;
  }
  data.forEach((item) => usuariosBody.appendChild(usuarioRowTemplate(item)));
}

function resetUsuarioForm() {
  usuarioId.value = "";
  usuarioForm.reset();
  usuarioRol.value = "delegado";
  usuarioActivo.value = "true";
  usuarioModalLabel.textContent = "Nuevo usuario";
}

usuarioForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    nombre: usuarioNombre.value.trim(),
    email: usuarioEmail.value.trim().toLowerCase(),
    rol: usuarioRol.value,
    activo: usuarioActivo.value === "true",
  };

  const isEdit = Boolean(usuarioId.value);
  let query = supabase.from("usuarios");

  if (isEdit) query = query.update(payload).eq("id", usuarioId.value);
  else query = query.insert(payload);

  const { error } = await query;
  if (error) return alert(error.message);

  resetUsuarioForm();
  usuarioModal.hide();
  await loadUsuarios();
});

openUsuarioModalBtn.addEventListener("click", () => {
  resetUsuarioForm();
  usuarioModal.show();
});
saveUsuarioBtn.addEventListener("click", () => usuarioForm.requestSubmit());
cancelUsuarioBtn.addEventListener("click", () => {
  resetUsuarioForm();
  usuarioModal.hide();
});
refreshUsuariosBtn.addEventListener("click", loadUsuarios);
usuarioModalEl.addEventListener("hidden.bs.modal", resetUsuarioForm);

async function init() {
  await checkConnection();
  await loadUsuarios();
}

init();
