import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const connectionStatus = document.getElementById("connection-status");
const vehiculosBody = document.getElementById("vehiculos-body");
const equiposBody = document.getElementById("equipos-body");

const vehiculoSearch = document.getElementById("vehiculo-search");
const vehiculoFilterMarca = document.getElementById("vehiculo-filter-marca");
const vehiculoFilterModelo = document.getElementById("vehiculo-filter-modelo");
const vehiculoFilterDenominacion = document.getElementById("vehiculo-filter-denominacion");
const vehiculoClearFilters = document.getElementById("clear-vehiculo-filters");
const vehiculoPrevPage = document.getElementById("vehiculo-prev-page");
const vehiculoNextPage = document.getElementById("vehiculo-next-page");
const vehiculoPaginationInfo = document.getElementById("vehiculo-pagination-info");
const VEHICULOS_PAGE_SIZE = 25;
let vehiculosPage = 1;

const vehiculoForm = document.getElementById("vehiculo-form");
const vehiculoId = document.getElementById("vehiculo-id");
const vehiculoMatricula = document.getElementById("vehiculo-matricula");
const vehiculoMarca = document.getElementById("vehiculo-marca");
const vehiculoModelo = document.getElementById("vehiculo-modelo");
const vehiculoDenominacion = document.getElementById("vehiculo-denominacion");
const vehiculoActivo = document.getElementById("vehiculo-activo");
const vehiculoModalEl = document.getElementById("vehiculoModal");
const vehiculoModal = new bootstrap.Modal(vehiculoModalEl);
const vehiculoModalLabel = document.getElementById("vehiculoModalLabel");

const equipoForm = document.getElementById("equipo-form");
const equipoId = document.getElementById("equipo-id");
const equipoCodigo = document.getElementById("equipo-codigo");
const equipoNombre = document.getElementById("equipo-nombre");
const equipoCategoria = document.getElementById("equipo-categoria");
const equipoEstado = document.getElementById("equipo-estado");
const equipoModalEl = document.getElementById("equipoModal");
const equipoModal = new bootstrap.Modal(equipoModalEl);
const equipoModalLabel = document.getElementById("equipoModalLabel");

async function checkConnection() {
  const { error } = await supabase
    .from("vehiculos")
    .select("id", { count: "exact", head: true });
  if (error) {
    connectionStatus.textContent = `Error: ${error.message} (¿ejecutaste el SQL de vehículos/equipos en Supabase?)`;
    connectionStatus.className = "text-danger";
    return false;
  }
  connectionStatus.textContent = "Conectado a Supabase";
  connectionStatus.className = "text-success";
  return true;
}

function getVehiculoFilters() {
  return {
    search: vehiculoSearch.value.trim(),
    marca: vehiculoFilterMarca.value.trim(),
    modelo: vehiculoFilterModelo.value.trim(),
    denominacion: vehiculoFilterDenominacion.value.trim(),
  };
}

function resetVehiculoFilters() {
  vehiculoSearch.value = "";
  vehiculoFilterMarca.value = "";
  vehiculoFilterModelo.value = "";
  vehiculoFilterDenominacion.value = "";
  vehiculosPage = 1;
}

function vehiculoRow(v) {
  const tr = document.createElement("tr");
  const badge = v.activo ? "text-bg-success" : "text-bg-secondary";
  tr.innerHTML = `
    <td>${v.matricula}</td>
    <td>${v.marca ?? ""}</td>
    <td>${v.modelo ?? ""}</td>
    <td>${v.denominacion ?? ""}</td>
    <td><span class="badge ${badge}">${v.activo ? "Sí" : "No"}</span></td>
    <td>
      <div class="d-flex gap-2">
        <button type="button" class="btn btn-sm btn-outline-primary" data-edit>Editar</button>
        <button type="button" class="btn btn-sm btn-outline-danger" data-del>Eliminar</button>
      </div>
    </td>
  `;
  tr.querySelector("[data-edit]").addEventListener("click", () => {
    vehiculoId.value = v.id;
    vehiculoMatricula.value = v.matricula;
    vehiculoMarca.value = v.marca ?? "";
    vehiculoModelo.value = v.modelo ?? "";
    vehiculoDenominacion.value = v.denominacion ?? "";
    vehiculoActivo.value = String(v.activo);
    vehiculoModalLabel.textContent = "Editar vehículo";
    vehiculoModal.show();
  });
  tr.querySelector("[data-del]").addEventListener("click", async () => {
    if (!confirm("¿Eliminar este vehículo?")) return;
    const { error } = await supabase.from("vehiculos").delete().eq("id", v.id);
    if (error) return alert(error.message);
    await loadVehiculos();
  });
  return tr;
}

function equipoRow(e) {
  const estadoClass =
    e.estado === "operativo"
      ? "text-bg-success"
      : e.estado === "mantenimiento"
        ? "text-bg-warning"
        : "text-bg-secondary";
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>${e.codigo}</td>
    <td>${e.nombre}</td>
    <td>${e.categoria ?? ""}</td>
    <td><span class="badge ${estadoClass}">${e.estado}</span></td>
    <td>
      <div class="d-flex gap-2">
        <button type="button" class="btn btn-sm btn-outline-primary" data-edit>Editar</button>
        <button type="button" class="btn btn-sm btn-outline-danger" data-del>Eliminar</button>
      </div>
    </td>
  `;
  tr.querySelector("[data-edit]").addEventListener("click", () => {
    equipoId.value = e.id;
    equipoCodigo.value = e.codigo;
    equipoNombre.value = e.nombre;
    equipoCategoria.value = e.categoria ?? "";
    equipoEstado.value = e.estado;
    equipoModalLabel.textContent = "Editar equipo";
    equipoModal.show();
  });
  tr.querySelector("[data-del]").addEventListener("click", async () => {
    if (!confirm("¿Eliminar este equipo?")) return;
    const { error } = await supabase.from("equipos").delete().eq("id", e.id);
    if (error) return alert(error.message);
    await loadEquipos();
  });
  return tr;
}

async function loadVehiculos() {
  const { search, marca, modelo, denominacion } = getVehiculoFilters();
  const from = (vehiculosPage - 1) * VEHICULOS_PAGE_SIZE;
  const to = from + VEHICULOS_PAGE_SIZE - 1;

  let query = supabase
    .from("vehiculos")
    .select("*", { count: "exact" });

  if (marca) query = query.ilike("marca", `%${marca}%`);
  if (modelo) query = query.ilike("modelo", `%${modelo}%`);
  if (denominacion) query = query.ilike("denominacion", `%${denominacion}%`);
  if (search) {
    const term = `%${search}%`;
    query = query.or(
      `matricula.ilike.${term},marca.ilike.${term},modelo.ilike.${term},denominacion.ilike.${term}`
    );
  }

  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range(from, to);

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / VEHICULOS_PAGE_SIZE));
  if (count !== null && vehiculosPage > totalPages) {
    vehiculosPage = totalPages;
    return loadVehiculos();
  }

  vehiculoPaginationInfo.textContent = `${count ?? 0} resultados · página ${vehiculosPage} de ${totalPages}`;
  vehiculoPrevPage.disabled = vehiculosPage <= 1;
  vehiculoNextPage.disabled = vehiculosPage >= totalPages;

  vehiculosBody.innerHTML = "";
  if (error) {
    vehiculosBody.innerHTML = `<tr><td colspan="6">${error.message}</td></tr>`;
    return;
  }
  if (!data?.length) {
    vehiculosBody.innerHTML = '<tr><td colspan="6">Sin vehículos</td></tr>';
    return;
  }
  data.forEach((v) => vehiculosBody.appendChild(vehiculoRow(v)));
}

async function loadEquipos() {
  const { data, error } = await supabase
    .from("equipos")
    .select("*")
    .order("created_at", { ascending: false });
  equiposBody.innerHTML = "";
  if (error) {
    equiposBody.innerHTML = `<tr><td colspan="5">${error.message}</td></tr>`;
    return;
  }
  if (!data?.length) {
    equiposBody.innerHTML = '<tr><td colspan="5">Sin equipos</td></tr>';
    return;
  }
  data.forEach((e) => equiposBody.appendChild(equipoRow(e)));
}

function resetVehiculoForm() {
  vehiculoId.value = "";
  vehiculoForm.reset();
  vehiculoActivo.value = "true";
  vehiculoModalLabel.textContent = "Nuevo vehículo";
}

function resetEquipoForm() {
  equipoId.value = "";
  equipoForm.reset();
  equipoEstado.value = "operativo";
  equipoModalLabel.textContent = "Nuevo equipo";
}

vehiculoForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const payload = {
    matricula: vehiculoMatricula.value.trim().toUpperCase(),
    marca: vehiculoMarca.value.trim() || null,
    modelo: vehiculoModelo.value.trim() || null,
    denominacion: vehiculoDenominacion.value.trim() || null,
    activo: vehiculoActivo.value === "true",
  };
  const isEdit = Boolean(vehiculoId.value);
  let q = supabase.from("vehiculos");
  q = isEdit ? q.update(payload).eq("id", vehiculoId.value) : q.insert(payload);
  const { error } = await q;
  if (error) return alert(error.message);
  resetVehiculoForm();
  vehiculoModal.hide();
  await loadVehiculos();
});

equipoForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const payload = {
    codigo: equipoCodigo.value.trim(),
    nombre: equipoNombre.value.trim(),
    categoria: equipoCategoria.value.trim() || null,
    estado: equipoEstado.value,
  };
  const isEdit = Boolean(equipoId.value);
  let q = supabase.from("equipos");
  q = isEdit ? q.update(payload).eq("id", equipoId.value) : q.insert(payload);
  const { error } = await q;
  if (error) return alert(error.message);
  resetEquipoForm();
  equipoModal.hide();
  await loadEquipos();
});

document.getElementById("open-vehiculo-modal").addEventListener("click", () => {
  resetVehiculoForm();
  vehiculoModal.show();
});
document.getElementById("save-vehiculo").addEventListener("click", () => vehiculoForm.requestSubmit());
document.getElementById("cancel-vehiculo").addEventListener("click", () => {
  resetVehiculoForm();
  vehiculoModal.hide();
});
vehiculoModalEl.addEventListener("hidden.bs.modal", resetVehiculoForm);

document.getElementById("open-equipo-modal").addEventListener("click", () => {
  resetEquipoForm();
  equipoModal.show();
});
document.getElementById("save-equipo").addEventListener("click", () => equipoForm.requestSubmit());
document.getElementById("cancel-equipo").addEventListener("click", () => {
  resetEquipoForm();
  equipoModal.hide();
});
equipoModalEl.addEventListener("hidden.bs.modal", resetEquipoForm);

document.getElementById("refresh-vehiculos").addEventListener("click", loadVehiculos);
document.getElementById("refresh-equipos").addEventListener("click", loadEquipos);

[vehiculoSearch, vehiculoFilterMarca, vehiculoFilterModelo, vehiculoFilterDenominacion].forEach((input) => {
  input.addEventListener("input", () => {
    vehiculosPage = 1;
    loadVehiculos();
  });
});

vehiculoClearFilters.addEventListener("click", () => {
  resetVehiculoFilters();
  loadVehiculos();
});

vehiculoPrevPage.addEventListener("click", () => {
  if (vehiculosPage > 1) {
    vehiculosPage -= 1;
    loadVehiculos();
  }
});

vehiculoNextPage.addEventListener("click", () => {
  vehiculosPage += 1;
  loadVehiculos();
});

async function init() {
  await checkConnection();
  await Promise.all([loadVehiculos(), loadEquipos()]);
}

init();
