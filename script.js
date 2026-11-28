/* Control de Vencimientos - versión web
   Los datos se guardan en el navegador (localStorage) de este dispositivo. */
(function () {
  "use strict";

  var CLAVE = "vencimientos_items_v1";
  var CLAVE_LETRA = "vencimientos_letra";
  var DIAS_AVISO = 30;

  var items = [];
  var filtroActual = "todos";

  function $(id) { return document.getElementById(id); }

  /* ---------- almacenamiento (con respaldo en memoria) ---------- */
  function cargar() {
    try {
      var t = localStorage.getItem(CLAVE);
      items = t ? JSON.parse(t) : [];
      if (!Array.isArray(items)) items = [];
    } catch (e) { items = []; }
  }
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(items)); } catch (e) { /* sin almacenamiento */ }
  }
  function nuevoId() {
    var m = 0;
    items.forEach(function (i) { if (i.id > m) m = i.id; });
    return m + 1;
  }

  /* ---------- fechas ---------- */
  function hoy() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function aFecha(txt) {
    var p = String(txt).split("-");
    if (p.length !== 3) return null;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return isNaN(d) ? null : d;
  }
  function diasRestantes(txt) {
    var f = aFecha(txt);
    if (!f) return null;
    return Math.round((f - hoy()) / 86400000);
  }
  function estado(txt) {
    var d = diasRestantes(txt);
    if (d === null) return "vigente";
    if (d < 0) return "vencido";
    if (d <= DIAS_AVISO) return "porvencer";
    return "vigente";
  }
  function fechaBonita(txt) {
    var f = aFecha(txt);
    if (!f) return txt;
    return f.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
  }
  function textoDias(d) {
    if (d === null) return "";
    if (d < 0) return d === -1 ? "venció ayer" : "venció hace " + (-d) + " días";
    if (d === 0) return "vence hoy";
    if (d === 1) return "vence mañana";
    return "faltan " + d + " días";
  }
  function isoDesdeHoy(n) {
    var d = hoy(); d.setDate(d.getDate() + n);
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + dd;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  var ICO = { "Medicamento": "💊", "Insumo médico": "🩹", "Alimento": "🍎", "Aseo": "🧴", "Otro": "📦" };
  function ico(c) { return ICO[c] || "📦"; }

  var ETIQ = {
    vigente: { t: "✔ Vigente", c: "c-vigente" },
    porvencer: { t: "⚠ Por vencer", c: "c-porvencer" },
    vencido: { t: "✖ Vencido", c: "c-vencido" }
  };

  /* ---------- lista visible ---------- */
  function visibles() {
    var q = norm($("buscar").value.trim());
    return items.filter(function (i) {
      if (filtroActual !== "todos" && estado(i.vencimiento) !== filtroActual) return false;
      if (q && norm(i.nombre).indexOf(q) === -1 && norm(i.lote).indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) {
      return String(a.vencimiento).localeCompare(String(b.vencimiento));
    });
  }

  function pintar() {
    var cont = { vigente: 0, porvencer: 0, vencido: 0 };
    items.forEach(function (i) { cont[estado(i.vencimiento)]++; });
    $("n-todos").textContent = items.length;
    $("n-vigente").textContent = cont.vigente;
    $("n-porvencer").textContent = cont.porvencer;
    $("n-vencido").textContent = cont.vencido;

    var al = $("alerta");
    al.className = "alerta";
    if (!items.length) { al.textContent = "Aún no hay productos. Agrega el primero abajo."; }
    else if (cont.vencido) {
      al.textContent = "Atención: tienes " + cont.vencido + (cont.vencido === 1 ? " producto vencido." : " productos vencidos.") + " No los uses.";
      al.classList.add("mal");
    } else if (cont.porvencer) {
      al.textContent = "Tienes " + cont.porvencer + (cont.porvencer === 1 ? " producto por vencer" : " productos por vencer") + " en los próximos 30 días.";
      al.classList.add("aviso");
    } else { al.textContent = "Todo en orden: ningún producto vencido ni por vencer."; al.classList.add("bien"); }

    document.querySelectorAll(".tarjeta").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-filtro") === filtroActual ? "true" : "false");
    });
    $("filtro").value = filtroActual;

    pintarDona(cont);
    pintarPrioridad();

    var lista = visibles();
    var html = "";
    lista.forEach(function (i) {
      var e = estado(i.vencimiento), d = diasRestantes(i.vencimiento), et = ETIQ[e];
      html += '<tr class="f-' + e + '">' +
        '<td data-et="Producto"><strong>' + esc(i.nombre) + '</strong></td>' +
        '<td data-et="Lote">' + esc(i.lote || "—") + '</td>' +
        '<td data-et="Categoría"><span class="cat-tag">' + ico(i.categoria) + ' ' + esc(i.categoria) + '</span></td>' +
        '<td data-et="Cantidad" class="der">' + esc(i.cantidad) + '</td>' +
        '<td data-et="Vence" class="fecha">' + esc(fechaBonita(i.vencimiento)) + '<span class="dias">' + textoDias(d) + '</span></td>' +
        '<td data-et="Estado"><span class="chip ' + et.c + '">' + et.t + '</span></td>' +
        '<td data-et="Guardado en">' + esc(i.ubicacion || "—") + '</td>' +
        '<td class="acc">' +
          '<button type="button" class="mini" data-act="edit" data-id="' + i.id + '" aria-label="Editar ' + esc(i.nombre) + '">Editar</button>' +
          '<button type="button" class="mini del" data-act="del" data-id="' + i.id + '" aria-label="Eliminar ' + esc(i.nombre) + '">Eliminar</button>' +
        '</td></tr>';
    });
    $("cuerpo").innerHTML = html;

    var vacio = $("vacio");
    if (!lista.length) {
      vacio.hidden = false;
      vacio.textContent = items.length ? "No hay productos que coincidan con la búsqueda o el filtro." : "Todavía no hay productos registrados.";
    } else { vacio.hidden = true; }
    $("tabla").hidden = !lista.length;
    $("info").textContent = items.length ? "Mostrando " + lista.length + " de " + items.length + " productos." : "";
    $("btn-borrar-vencidos").disabled = cont.vencido === 0;
    $("btn-csv").disabled = items.length === 0;
  }

  /* ---------- dona y prioridad ---------- */
  function pintarDona(c) {
    var total = items.length, R = 46, L = 2 * Math.PI * R;
    var partes = [["vigente", "#22c55e"], ["porvencer", "#f59e0b"], ["vencido", "#ef4444"]];
    var svg = '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="16"/>';
    var acum = 0;
    if (total) {
      partes.forEach(function (p) {
        var v = c[p[0]]; if (!v) return;
        var largo = L * v / total;
        svg += '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="' + p[1] + '" stroke-width="16" stroke-dasharray="' + Math.max(largo - 2, 0.5) + ' ' + (L - Math.max(largo - 2, 0.5)) + '" stroke-dashoffset="' + (-acum) + '"/>';
        acum += largo;
      });
    }
    $("dona").innerHTML = svg;
    $("dona-num").textContent = total ? Math.round(c.vigente * 100 / total) + "%" : "—";
    $("dona-txt").textContent = total ? "vigentes" : "sin datos";
    $("l-vigente").textContent = c.vigente; $("l-porvencer").textContent = c.porvencer; $("l-vencido").textContent = c.vencido;
  }

  function pintarPrioridad() {
    var orden = items.slice().sort(function (a, b) { return String(a.vencimiento).localeCompare(String(b.vencimiento)); }).slice(0, 5);
    var h = "";
    orden.forEach(function (i) {
      var e = estado(i.vencimiento);
      h += '<li class="p-' + e + '"><span class="cat-ico" aria-hidden="true">' + ico(i.categoria) + '</span>' +
        '<div><div class="prio-nom">' + esc(i.nombre) + '</div><div class="prio-dia">' + esc(textoDias(diasRestantes(i.vencimiento))) + ' · ' + esc(fechaBonita(i.vencimiento)) + '</div></div>' +
        '<span class="chip ' + ETIQ[e].c + '">' + ETIQ[e].t + '</span></li>';
    });
    $("prio").innerHTML = h;
    $("prio-vacio").hidden = items.length > 0;
  }

  /* ---------- formulario ---------- */
  function limpiarErrores() {
    ["nombre", "venc"].forEach(function (k) { $("e-" + k).hidden = true; $("f-" + k).classList.remove("invalido"); });
  }
  function limpiarForm() {
    $("f-id").value = "";
    $("f-nombre").value = ""; $("f-lote").value = ""; $("f-cat").value = "Medicamento";
    $("f-cant").value = "1"; $("f-venc").value = ""; $("f-ubic").value = "";
    $("titulo-form").textContent = "Agregar producto";
    $("btn-guardar").textContent = "Guardar producto";
    $("btn-cancelar").hidden = true;
    limpiarErrores();
  }
  function mensaje(txt, tipo) {
    var al = $("alerta"); al.textContent = txt; al.className = "alerta " + (tipo || "bien");
    var av = $("aviso"); av.textContent = txt; av.hidden = false;
    clearTimeout(mensaje.t); mensaje.t = setTimeout(function () { av.hidden = true; }, 3200);
  }

  $("form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    limpiarErrores();
    var nombre = $("f-nombre").value.trim();
    var venc = $("f-venc").value;
    var ok = true;
    if (!nombre) { $("e-nombre").hidden = false; $("f-nombre").classList.add("invalido"); $("f-nombre").focus(); ok = false; }
    if (!venc) { $("e-venc").hidden = false; $("f-venc").classList.add("invalido"); if (ok) $("f-venc").focus(); ok = false; }
    if (!ok) return;

    var cant = parseInt($("f-cant").value, 10);
    if (isNaN(cant) || cant < 0) cant = 0;

    var datos = {
      nombre: nombre, lote: $("f-lote").value.trim(), categoria: $("f-cat").value,
      cantidad: cant, vencimiento: venc, ubicacion: $("f-ubic").value.trim()
    };
    var id = parseInt($("f-id").value, 10);
    var editando = !isNaN(id);
    if (editando) {
      items = items.map(function (i) { return i.id === id ? Object.assign({ id: id }, datos) : i; });
    } else {
      datos.id = nuevoId(); items.push(datos);
    }
    guardar(); limpiarForm(); pintar();
    mensaje(editando ? "Cambios guardados." : "Producto guardado.", "bien");
  });

  $("btn-cancelar").addEventListener("click", limpiarForm);

  /* ---------- acciones de la tabla ---------- */
  $("cuerpo").addEventListener("click", function (ev) {
    var b = ev.target.closest("button[data-act]");
    if (!b) return;
    var id = parseInt(b.getAttribute("data-id"), 10);
    var it = items.filter(function (i) { return i.id === id; })[0];
    if (!it) return;
    if (b.getAttribute("data-act") === "del") {
      if (window.confirm('¿Eliminar "' + it.nombre + '"?')) {
        items = items.filter(function (i) { return i.id !== id; });
        guardar(); pintar(); mensaje("Producto eliminado.", "bien");
      }
    } else {
      $("f-id").value = it.id; $("f-nombre").value = it.nombre; $("f-lote").value = it.lote || "";
      $("f-cat").value = it.categoria; $("f-cant").value = it.cantidad; $("f-venc").value = it.vencimiento;
      $("f-ubic").value = it.ubicacion || "";
      $("titulo-form").textContent = "Editar producto";
      $("btn-guardar").textContent = "Guardar cambios";
      $("btn-cancelar").hidden = false;
      limpiarErrores();
      $("registro").scrollIntoView({ behavior: "smooth", block: "start" });
      $("f-nombre").focus();
    }
  });

  /* ---------- búsqueda y filtros ---------- */
  $("buscar").addEventListener("input", pintar);
  $("filtro").addEventListener("change", function () { filtroActual = this.value; pintar(); });
  document.querySelectorAll(".tarjeta").forEach(function (b) {
    b.addEventListener("click", function () {
      filtroActual = b.getAttribute("data-filtro");
      pintar();
      $("t-lista").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  /* ---------- eliminar vencidos ---------- */
  $("btn-borrar-vencidos").addEventListener("click", function () {
    var n = items.filter(function (i) { return estado(i.vencimiento) === "vencido"; }).length;
    if (!n) return;
    if (window.confirm("¿Eliminar los " + n + " productos vencidos? Esta acción no se puede deshacer.")) {
      items = items.filter(function (i) { return estado(i.vencimiento) !== "vencido"; });
      guardar(); pintar(); mensaje("Se eliminaron " + n + " productos vencidos.", "bien");
    }
  });

  /* ---------- exportar CSV (abre en Excel) ---------- */
  function celda(v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }
  $("btn-csv").addEventListener("click", function () {
    if (!items.length) return;
    var filas = [["Nombre", "Lote", "Categoría", "Cantidad", "Vencimiento", "Ubicación", "Estado", "Días restantes"]];
    items.slice().sort(function (a, b) { return String(a.vencimiento).localeCompare(String(b.vencimiento)); })
      .forEach(function (i) {
        filas.push([i.nombre, i.lote, i.categoria, i.cantidad, i.vencimiento, i.ubicacion,
          ETIQ[estado(i.vencimiento)].t.replace(/^[^A-Za-zÁ-ú]+/, ""), diasRestantes(i.vencimiento)]);
      });
    var csv = "﻿" + filas.map(function (f) { return f.map(celda).join(";"); }).join("\r\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = "vencimientos_" + isoDesdeHoy(0) + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    mensaje("Archivo exportado. Ábrelo con Excel.", "bien");
  });

  /* ---------- ejemplos ---------- */
  $("btn-ejemplo").addEventListener("click", function () {
    if (items.length && !window.confirm("Se agregarán productos de ejemplo a tu lista. ¿Continuar?")) return;
    var ej = [
      ["Acetaminofén 500 mg", "L2381", "Medicamento", 30, isoDesdeHoy(-1), "Botiquín"],
      ["Gasas estériles", "G-114", "Insumo médico", 12, isoDesdeHoy(10), "Botiquín"],
      ["Jarabe para la tos", "J-552", "Medicamento", 2, isoDesdeHoy(25), "Nevera"],
      ["Leche en polvo", "LP-09", "Alimento", 4, isoDesdeHoy(120), "Despensa"],
      ["Alcohol antiséptico", "A-770", "Aseo", 3, isoDesdeHoy(365), "Baño"]
    ];
    ej.forEach(function (e) {
      items.push({ id: nuevoId(), nombre: e[0], lote: e[1], categoria: e[2], cantidad: e[3], vencimiento: e[4], ubicacion: e[5] });
    });
    guardar(); pintar(); mensaje("Se cargaron productos de ejemplo.", "bien");
  });

  /* ---------- tamaño de letra ---------- */
  var tam = 19;
  function aplicarTam() { document.documentElement.style.setProperty("--base", tam + "px"); }
  try { var g = parseInt(localStorage.getItem(CLAVE_LETRA), 10); if (g >= 16 && g <= 28) tam = g; } catch (e) {}
  aplicarTam();
  function cambiarTam(d) {
    tam = Math.max(16, Math.min(28, tam + d)); aplicarTam();
    try { localStorage.setItem(CLAVE_LETRA, tam); } catch (e) {}
  }
  $("letra-mas").addEventListener("click", function () { cambiarTam(2); });
  $("letra-menos").addEventListener("click", function () { cambiarTam(-2); });

  var fh = new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("fecha-hoy").textContent = "Hoy es " + fh;

  cargar();
  pintar();
})();
