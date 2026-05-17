import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const connectionStatus = document.getElementById("connection-status");
const manualesBody = document.getElementById("manuales-body");
const manualSearch = document.getElementById("manual-search");
const manualFilterTipo = document.getElementById("manual-filter-tipo");
const manualClearFilters = document.getElementById("clear-manual-filters");
const refreshManuales = document.getElementById("refresh-manuales");

const manualForm = document.getElementById("manual-form");
const manualId = document.getElementById("manual-id");
const manualTitulo = document.getElementById("manual-titulo");
const manualTipo = document.getElementById("manual-tipo");
const manualVehiculo = document.getElementById("manual-vehiculo");
const manualEquipo = document.getElementById("manual-equipo");
const manualArchivo = document.getElementById("manual-archivo");
const manualModalEl = document.getElementById("manualModal");
const manualModal = new bootstrap.Modal(manualModalEl);
const manualModalLabel = document.getElementById("manualModalLabel");

async function checkConnection() {
  const { error } = await supabase
    .from("manuales")
    .select("id", { count: "exact", head: true });
  if (error) {
    connectionStatus.textContent = `Error: ${error.message} (¿ejecutaste el SQL de manuales en Supabase?)`;
    connectionStatus.className = "text-danger";
    return false;
  }
  connectionStatus.textContent = "Conectado a Supabase";
  connectionStatus.className = "text-success";
  return true;
}

function getManualFilters() {
  return {
    search: manualSearch.value.trim(),
    tipo: manualFilterTipo.value,
  };
}

function resetManualFilters() {
  manualSearch.value = "";
  manualFilterTipo.value = "";
}

function resetManualForm() {
  manualId.value = "";
  manualForm.reset();
  manualArchivo.value = "";
  manualModalLabel.textContent = "Nuevo manual";
}

function updateReferenceFields() {
  const tipo = manualTipo.value;
  manualVehiculo.parentElement.classList.toggle("d-none", tipo !== "vehiculo");
  manualEquipo.parentElement.classList.toggle("d-none", tipo !== "equipo");
  if (tipo === "vehiculo") {
    manualEquipo.value = "";
  } else {
    manualVehiculo.value = "";
  }
}

function formatReference(manual) {
  if (manual.tipo === "vehiculo" && manual.vehiculo) {
    return `${manual.vehiculo.matricula} — ${manual.vehiculo.denominacion || manual.vehiculo.marca || manual.vehiculo.modelo || "Vehículo"}`;
  }
  if (manual.tipo === "equipo" && manual.equipo) {
    return `${manual.equipo.codigo} — ${manual.equipo.nombre}`;
  }
  return "Sin referencia";
}

function manualRow(manual) {
  const tr = document.createElement("tr");
  const fileUrl = supabase.storage.from("manuales").getPublicUrl(manual.storage_path).data.publicUrl;
  const createdAt = new Date(manual.created_at).toLocaleString("es-ES", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  tr.innerHTML = `
    <td>${manual.titulo}</td>
    <td>${manual.tipo === "vehiculo" ? "Vehículo" : "Equipo"}</td>
    <td>${formatReference(manual)}</td>
    <td><a href="${fileUrl}" target="_blank" rel="noreferrer">${manual.file_name}</a></td>
    <td>${createdAt}</td>
    <td>
      <div class="d-flex gap-2">
        <button type="button" class="btn btn-sm btn-outline-primary" data-edit>Editar</button>
        <button type="button" class="btn btn-sm btn-outline-danger" data-del>Eliminar</button>
      </div>
    </td>
  `;

  tr.querySelector("[data-edit]").addEventListener("click", () => {
    manualId.value = manual.id;
    manualTitulo.value = manual.titulo;
    manualTipo.value = manual.tipo;
    updateReferenceFields();
    manualVehiculo.value = manual.vehiculo_id || "";
    manualEquipo.value = manual.equipo_id || "";
    manualArchivo.value = "";
    manualModalLabel.textContent = "Editar manual";
    manualModal.show();
  });

  tr.querySelector("[data-del]").addEventListener("click", async () => {
    if (!confirm("¿Eliminar este manual?")) return;
    const { error } = await supabase.storage.from("manuales").remove([manual.storage_path]);
    if (error) return alert(error.message);
    const { error: deleteError } = await supabase.from("manuales").delete().eq("id", manual.id);
    if (deleteError) return alert(deleteError.message);
    await loadManuales();
  });

  return tr;
}

async function loadVehiculos() {
  const { data, error } = await supabase
    .from("vehiculos")
    .select("id, matricula, marca, modelo, denominacion")
    .order("matricula", { ascending: true });
  if (error) return alert(error.message);
  manualVehiculo.innerHTML = "<option value=\"\">Selecciona un vehículo</option>" +
    data.map((v) => `
      <option value="${v.id}">${v.matricula} — ${v.denominacion || v.marca || v.modelo || "Vehículo"}</option>
    `).join("");
}

async function loadEquipos() {
  const { data, error } = await supabase
    .from("equipos")
    .select("id, codigo, nombre")
    .order("codigo", { ascending: true });
  if (error) return alert(error.message);
  manualEquipo.innerHTML = "<option value=\"\">Selecciona un equipo</option>" +
    data.map((e) => `
      <option value="${e.id}">${e.codigo} — ${e.nombre}</option>
    `).join("");
}

async function loadManuales() {
  const { search, tipo } = getManualFilters();
  let query = supabase
    .from("manuales")
    .select(`*, vehiculo:vehiculo_id(matricula,marca,modelo,denominacion), equipo:equipo_id(codigo,nombre)`, { count: "exact" })
    .order("created_at", { ascending: false });

  if (tipo) query = query.eq("tipo", tipo);
  if (search) {
    const term = `%${search}%`;
    query = query.ilike("titulo", term);
  }

  const { data, error } = await query;
  manualesBody.innerHTML = "";
  if (error) {
    manualesBody.innerHTML = `<tr><td colspan=6>${error.message}</td></tr>`;
    return;
  }
  if (!data?.length) {
    manualesBody.innerHTML = '<tr><td colspan="6">Sin manuales</td></tr>';
    return;
  }
  data.forEach((manual) => manualesBody.appendChild(manualRow(manual)));
}

async function uploadManualFile(existingStoragePath) {
  const file = manualArchivo.files[0];
  if (!file) return existingStoragePath;

  const filePath = `manuales/${crypto.randomUUID()}-${file.name}`;
  const { error } = await supabase.storage.from("manuales").upload(filePath, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  if (existingStoragePath && existingStoragePath !== filePath) {
    await supabase.storage.from("manuales").remove([existingStoragePath]);
  }
  return filePath;
}

manualForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();

  const tipo = manualTipo.value;
  const payload = {
    titulo: manualTitulo.value.trim(),
    tipo,
    vehiculo_id: tipo === "vehiculo" ? manualVehiculo.value || null : null,
    equipo_id: tipo === "equipo" ? manualEquipo.value || null : null,
  };

  if (!payload.titulo) return alert("Introduce un título para el manual.");
  if (tipo === "vehiculo" && !payload.vehiculo_id) return alert("Selecciona un vehículo.");
  if (tipo === "equipo" && !payload.equipo_id) return alert("Selecciona un equipo.");
  if (!manualId.value && !manualArchivo.files.length) return alert("Selecciona un archivo para el manual.");

  const isEdit = Boolean(manualId.value);
  let storagePath = null;
  let fileName = null;
  let contentType = null;

  if (isEdit) {
    const { data, error } = await supabase.from("manuales").select("storage_path, file_name, content_type").eq("id", manualId.value).single();
    if (error) return alert(error.message);
    storagePath = data.storage_path;
    fileName = data.file_name;
    contentType = data.content_type;
  }

  const file = manualArchivo.files[0];
  if (file) {
    const path = await uploadManualFile(storagePath);
    storagePath = path;
    fileName = file.name;
    contentType = file.type || "application/octet-stream";
  }

  const insertPayload = {
    ...payload,
    file_name: fileName,
    storage_path: storagePath,
    content_type: contentType,
  };

  let query = supabase.from("manuales");
  query = isEdit ? query.update(insertPayload).eq("id", manualId.value) : query.insert(insertPayload);
  const { error } = await query;
  if (error) return alert(error.message);

  resetManualForm();
  manualModal.hide();
  await loadManuales();
});

manualTipo.addEventListener("change", updateReferenceFields);

document.getElementById("open-manual-modal").addEventListener("click", () => {
  resetManualForm();
  updateReferenceFields();
  manualModal.show();
});

document.getElementById("save-manual").addEventListener("click", () => manualForm.requestSubmit());

document.getElementById("cancel-manual").addEventListener("click", () => {
  resetManualForm();
  manualModal.hide();
});

manualModalEl.addEventListener("hidden.bs.modal", resetManualForm);

[manualSearch, manualFilterTipo].forEach((input) => {
  input.addEventListener("input", loadManuales);
});

manualClearFilters.addEventListener("click", () => {
  resetManualFilters();
  loadManuales();
});

refreshManuales.addEventListener("click", loadManuales);

async function init() {
  await checkConnection();
  await Promise.all([loadVehiculos(), loadEquipos(), loadManuales()]);
  updateReferenceFields();
}

init();
