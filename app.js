import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const FOTOS_BUCKET = "incidencias-fotos";

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeFotosUrls(item) {
  const v = item?.fotos_json;
  if (v == null) return [];
  if (Array.isArray(v)) return v.filter((u) => typeof u === "string");
  if (typeof v === "string") {
    try {
      const p = JSON.parse(v);
      return Array.isArray(p) ? p.filter((u) => typeof u === "string") : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function uploadIncidenciaFotos(incidenciaId, files) {
  const urls = [];
  for (const file of files) {
    const ext = (file.name.split(".").pop() || "jpg").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "jpg";
    const path = `${incidenciaId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(FOTOS_BUCKET).upload(path, file, {
      contentType: file.type || "image/jpeg",
      upsert: false,
    });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from(FOTOS_BUCKET).getPublicUrl(path);
    urls.push(data.publicUrl);
  }
  return urls;
}

const connectionToastEl = document.getElementById("connection-toast");
const connectionToastBody = document.getElementById("connection-toast-body");

function showConnectionToast(ok, message) {
  if (!connectionToastEl || !connectionToastBody) return;
  connectionToastEl.classList.remove("text-bg-success", "text-bg-danger");
  connectionToastEl.classList.add(ok ? "text-bg-success" : "text-bg-danger");
  connectionToastBody.textContent = message;
  const toast = bootstrap.Toast.getOrCreateInstance(connectionToastEl, {
    autohide: true,
    delay: 5000,
  });
  toast.show();
}

const kpiTotal = document.getElementById("kpi-total");
const kpiOpen = document.getElementById("kpi-open");
const kpiClosed = document.getElementById("kpi-closed");
const kpiCritical = document.getElementById("kpi-critical");

const incidenciaForm = document.getElementById("incidencia-form");
const incidenciaId = document.getElementById("incidencia-id");
const incidenciaTitulo = document.getElementById("incidencia-titulo");
const incidenciaDelegado = document.getElementById("incidencia-delegado");
const incidenciaEstado = document.getElementById("incidencia-estado");
const incidenciaPrioridad = document.getElementById("incidencia-prioridad");
const incidenciaDescripcion = document.getElementById("incidencia-descripcion");
const incidenciaFotosInput = document.getElementById("incidencia-fotos-input");
const incidenciaFotosPreview = document.getElementById("incidencia-fotos-preview");
const incidenciasBody = document.getElementById("incidencias-body");

let incidenciaFotosExistentes = [];
let incidenciaPendingPreviewUrls = [];

const refreshIncidenciasBtn = document.getElementById("refresh-incidencias");
const cancelIncidenciaBtn = document.getElementById("cancel-incidencia");
const openIncidenciaModalBtn = document.getElementById("open-incidencia-modal");
const exportIncidenciasBtn = document.getElementById("export-incidencias");
const saveIncidenciaBtn = document.getElementById("save-incidencia");
const incidenciaModalLabel = document.getElementById("incidenciaModalLabel");

const incidenciaModalEl = document.getElementById("incidenciaModal");
const incidenciaModal = new bootstrap.Modal(incidenciaModalEl);
const filtroEstado = document.getElementById("filtro-estado");
const filtroPrioridad = document.getElementById("filtro-prioridad");
const ordenIncidencias = document.getElementById("orden-incidencias");
const buscarIncidencia = document.getElementById("buscar-incidencia");

let incidenciasCache = [];

async function checkConnection() {
  const { error } = await supabase
    .from("incidencias")
    .select("id", { count: "exact", head: true });

  if (error) {
    const likelyCors =
      String(error.message).toLowerCase().includes("failed to fetch") ||
      String(error.message).toLowerCase().includes("networkerror");

    const msg = likelyCors
      ? "Error de conexión: abre la app con un servidor local (no con file://)."
      : `Error de conexión: ${error.message}`;
    showConnectionToast(false, msg);
    return false;
  }

  showConnectionToast(true, "Conectado correctamente a Supabase");
  return true;
}

async function loadKpis() {
  const totalQuery = supabase
    .from("incidencias")
    .select("id", { count: "exact", head: true });

  const openQuery = supabase
    .from("incidencias")
    .select("id", { count: "exact", head: true })
    .in("estado", ["abierta", "en_progreso"]);

  const closedQuery = supabase
    .from("incidencias")
    .select("id", { count: "exact", head: true })
    .eq("estado", "cerrada");

  const criticalQuery = supabase
    .from("incidencias")
    .select("id", { count: "exact", head: true })
    .eq("prioridad", "critica");

  const [totalRes, openRes, closedRes, criticalRes] = await Promise.all([
    totalQuery,
    openQuery,
    closedQuery,
    criticalQuery,
  ]);

  if (totalRes.error || openRes.error || closedRes.error || criticalRes.error) {
    console.error("Error cargando KPIs", {
      totalRes,
      openRes,
      closedRes,
      criticalRes,
    });
    return;
  }

  kpiTotal.textContent = totalRes.count || 0;
  kpiOpen.textContent = openRes.count || 0;
  kpiClosed.textContent = closedRes.count || 0;
  kpiCritical.textContent = criticalRes.count || 0;
}

function incidenciaRowTemplate(item) {
  const estadoBadgeClass =
    item.estado === "cerrada"
      ? "text-bg-success"
      : item.estado === "en_progreso"
      ? "text-bg-warning"
      : "text-bg-primary";

  const prioridadBadgeClass =
    item.prioridad === "critica"
      ? "text-bg-danger"
      : item.prioridad === "alta"
      ? "text-bg-warning"
      : item.prioridad === "media"
      ? "text-bg-info"
      : "text-bg-secondary";

  const fotos = normalizeFotosUrls(item);
  const thumbs = fotos
    .slice(0, 3)
    .map(
      (u) =>
        `<img src="${escapeAttr(u)}" alt="" class="rounded border me-1" style="height:36px;width:auto;max-width:52px;object-fit:cover;">`
    )
    .join("");
  const more =
    fotos.length > 3
      ? ` <span class="badge text-bg-secondary align-middle">+${fotos.length - 3}</span>`
      : "";
  const fotosCell = thumbs ? `${thumbs}${more}` : '<span class="text-muted">—</span>';

  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>${item.titulo}</td>
    <td>${item.delegado_nombre}</td>
    <td><span class="badge ${estadoBadgeClass}">${item.estado}</span></td>
    <td><span class="badge ${prioridadBadgeClass}">${item.prioridad}</span></td>
    <td class="text-nowrap">${fotosCell}</td>
    <td>
      <div class="d-flex gap-2">
        <button data-action="edit" class="btn btn-sm btn-outline-primary">Editar</button>
        <button class="btn btn-sm btn-outline-danger" data-action="delete">Eliminar</button>
      </div>
    </td>
  `;

  tr.querySelector('[data-action="edit"]').addEventListener("click", () => {
    incidenciaId.value = item.id;
    incidenciaTitulo.value = item.titulo;
    incidenciaDelegado.value = item.delegado_nombre;
    incidenciaEstado.value = item.estado;
    incidenciaPrioridad.value = item.prioridad;
    incidenciaDescripcion.value = item.descripcion || "";
    incidenciaFotosExistentes = [...normalizeFotosUrls(item)];
    if (incidenciaFotosInput) incidenciaFotosInput.value = "";
    renderFotosModalPreview();
    incidenciaModalLabel.textContent = "Editar incidencia";
    incidenciaModal.show();
  });

  tr.querySelector('[data-action="delete"]').addEventListener("click", async () => {
    if (!confirm("¿Eliminar incidencia?")) return;
    const { error } = await supabase.from("incidencias").delete().eq("id", item.id);
    if (error) return alert(error.message);
    await refreshData();
  });

  return tr;
}

async function loadIncidencias() {
  const { data, error } = await supabase
    .from("incidencias")
    .select("*")
    .order("created_at", { ascending: false });

  incidenciasBody.innerHTML = "";
  if (error) {
    incidenciasBody.innerHTML = `<tr><td colspan="6">${error.message}</td></tr>`;
    return;
  }

  incidenciasCache = data || [];
  renderIncidencias();
}

function getPrioridadWeight(prioridad) {
  const weights = { baja: 1, media: 2, alta: 3, critica: 4 };
  return weights[prioridad] || 0;
}

function escapeCsv(value) {
  const str = value == null ? "" : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

function getFilteredIncidencias() {
  const estadoFiltro = filtroEstado.value;
  const prioridadFiltro = filtroPrioridad.value;
  const search = buscarIncidencia.value.trim().toLowerCase();
  const order = ordenIncidencias.value;

  let items = [...incidenciasCache];

  if (estadoFiltro) {
    items = items.filter((item) => item.estado === estadoFiltro);
  }
  if (prioridadFiltro) {
    items = items.filter((item) => item.prioridad === prioridadFiltro);
  }
  if (search) {
    items = items.filter(
      (item) =>
        String(item.titulo || "").toLowerCase().includes(search) ||
        String(item.delegado_nombre || "").toLowerCase().includes(search)
    );
  }

  items.sort((a, b) => {
    if (order === "created_at_asc") {
      return new Date(a.created_at) - new Date(b.created_at);
    }
    if (order === "prioridad_desc") {
      return getPrioridadWeight(b.prioridad) - getPrioridadWeight(a.prioridad);
    }
    if (order === "prioridad_asc") {
      return getPrioridadWeight(a.prioridad) - getPrioridadWeight(b.prioridad);
    }
    if (order === "estado_asc") {
      return String(a.estado).localeCompare(String(b.estado), "es");
    }
    if (order === "estado_desc") {
      return String(b.estado).localeCompare(String(a.estado), "es");
    }
    return new Date(b.created_at) - new Date(a.created_at);
  });

  return items;
}

function renderIncidencias() {
  const items = getFilteredIncidencias();
  incidenciasBody.innerHTML = "";
  if (!items.length) {
    incidenciasBody.innerHTML = '<tr><td colspan="6">Sin incidencias</td></tr>';
    return;
  }
  items.forEach((item) => incidenciasBody.appendChild(incidenciaRowTemplate(item)));
}

function exportIncidencias() {
  const items = getFilteredIncidencias();
  const headers = ["Título", "Delegado", "Estado", "Prioridad", "Descripción", "Fecha de creación"];
  const rows = items.map((item) => [
    escapeCsv(item.titulo),
    escapeCsv(item.delegado_nombre),
    escapeCsv(item.estado),
    escapeCsv(item.prioridad),
    escapeCsv(item.descripcion),
    escapeCsv(
      item.created_at
        ? new Date(item.created_at).toLocaleString("es-ES", {
            dateStyle: "short",
            timeStyle: "short",
          })
        : ""
    ),
  ]);

  const csvLines = [headers.map(escapeCsv).join(","), ...rows.map((row) => row.join(","))];
  const csvContent = csvLines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const fileName = `incidencias_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}.csv`;

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

function renderFotosModalPreview() {
  if (!incidenciaFotosPreview) return;
  incidenciaPendingPreviewUrls.forEach((u) => URL.revokeObjectURL(u));
  incidenciaPendingPreviewUrls = [];
  incidenciaFotosPreview.innerHTML = "";

  incidenciaFotosExistentes.forEach((url, idx) => {
    const wrap = document.createElement("div");
    wrap.className = "position-relative d-inline-block";
    const img = document.createElement("img");
    img.src = url;
    img.alt = "";
    img.className = "rounded border";
    img.style.height = "72px";
    img.style.width = "auto";
    img.style.maxWidth = "120px";
    img.style.objectFit = "cover";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "btn btn-sm btn-light position-absolute top-0 end-0 m-1 py-0 px-1 border shadow-sm";
    btn.setAttribute("aria-label", "Quitar foto");
    btn.textContent = "×";
    btn.addEventListener("click", () => {
      incidenciaFotosExistentes.splice(idx, 1);
      renderFotosModalPreview();
    });
    wrap.appendChild(img);
    wrap.appendChild(btn);
    incidenciaFotosPreview.appendChild(wrap);
  });

  const files = Array.from(incidenciaFotosInput?.files || []);
  files.forEach((file) => {
    const u = URL.createObjectURL(file);
    incidenciaPendingPreviewUrls.push(u);
    const img = document.createElement("img");
    img.src = u;
    img.alt = file.name;
    img.className = "rounded border";
    img.style.height = "72px";
    img.style.width = "auto";
    img.style.maxWidth = "120px";
    img.style.objectFit = "cover";
    incidenciaFotosPreview.appendChild(img);
  });
}

function resetIncidenciaForm() {
  incidenciaId.value = "";
  incidenciaForm.reset();
  incidenciaEstado.value = "abierta";
  incidenciaPrioridad.value = "baja";
  incidenciaModalLabel.textContent = "Nueva incidencia";
  incidenciaFotosExistentes = [];
  if (incidenciaFotosInput) incidenciaFotosInput.value = "";
  incidenciaPendingPreviewUrls.forEach((u) => URL.revokeObjectURL(u));
  incidenciaPendingPreviewUrls = [];
  if (incidenciaFotosPreview) incidenciaFotosPreview.innerHTML = "";
}

incidenciaFotosInput?.addEventListener("change", () => {
  renderFotosModalPreview();
});

incidenciaForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const files = Array.from(incidenciaFotosInput?.files || []);
  const payload = {
    titulo: incidenciaTitulo.value.trim(),
    delegado_nombre: incidenciaDelegado.value.trim(),
    estado: incidenciaEstado.value,
    prioridad: incidenciaPrioridad.value,
    descripcion: incidenciaDescripcion.value.trim(),
  };

  const isEdit = Boolean(incidenciaId.value);

  try {
    if (isEdit) {
      const id = incidenciaId.value;
      let nuevasUrls = [];
      if (files.length) nuevasUrls = await uploadIncidenciaFotos(id, files);
      const fotos_json = [...incidenciaFotosExistentes, ...nuevasUrls];
      const { error } = await supabase.from("incidencias").update({ ...payload, fotos_json }).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { data, error } = await supabase.from("incidencias").insert(payload).select("id").single();
      if (error) throw new Error(error.message);
      if (files.length) {
        const urls = await uploadIncidenciaFotos(data.id, files);
        const { error: upErr } = await supabase
          .from("incidencias")
          .update({ fotos_json: urls })
          .eq("id", data.id);
        if (upErr) throw new Error(upErr.message);
      }
    }
  } catch (err) {
    alert(err.message || String(err));
    return;
  }

  resetIncidenciaForm();
  incidenciaModal.hide();
  await refreshData();
});

cancelIncidenciaBtn.addEventListener("click", () => {
  resetIncidenciaForm();
  incidenciaModal.hide();
});
openIncidenciaModalBtn.addEventListener("click", () => {
  resetIncidenciaForm();
  incidenciaModal.show();
});
saveIncidenciaBtn.addEventListener("click", () => incidenciaForm.requestSubmit());
refreshIncidenciasBtn.addEventListener("click", async () => {
  await loadIncidencias();
  await loadKpis();
});
exportIncidenciasBtn?.addEventListener("click", exportIncidencias);
incidenciaModalEl.addEventListener("hidden.bs.modal", resetIncidenciaForm);
filtroEstado.addEventListener("change", renderIncidencias);
filtroPrioridad.addEventListener("change", renderIncidencias);
ordenIncidencias.addEventListener("change", renderIncidencias);
buscarIncidencia.addEventListener("input", renderIncidencias);

async function refreshData() {
  await Promise.all([loadKpis(), loadIncidencias()]);
}

async function init() {
  await checkConnection();
  await refreshData();
}

init();
