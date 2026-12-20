import { find } from "./model.js";
const $ = (id) => document.getElementById(id);
let es = navigator.language.startsWith("es"),
  buffer = 5,
  rows = [],
  groups = [],
  status = {},
  hidden = new Set(),
  page = 1,
  pages = 1,
  loading = false,
  generation = 0,
  expiry;
const t = (a, b) => (es ? b : a);
const safe = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const mins = (w) => Math.ceil(w.ms / 60000);
const date = (w) =>
  new Date(w.at).toLocaleDateString(es ? "es-ES" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const title = (w) => safe(w.title || t("Workout", "Sesión"));
const sets = (w) => w.items.reduce((a, e) => a + e.types.length, 0);
const budget = () => +$("time").value - buffer;
let message = "";
function demo() {
  const names = es
    ? [
        "Jalón al pecho",
        "Remo sentado",
        "Curl martillo",
        "Sentadilla",
        "Peso muerto rumano",
        "Gemelos",
        "Press de banca",
        "Press militar",
        "Tríceps",
        "Plancha",
      ]
    : [
        "Lat pulldown",
        "Seated row",
        "Hammer curl",
        "Squat",
        "Romanian deadlift",
        "Calf raise",
        "Bench press",
        "Overhead press",
        "Triceps pushdown",
        "Plank",
      ];
  rows = [];
  function add(name, ids, durations, base) {
    durations.forEach((m, i) =>
      rows.push({
        id: base + "-" + i,
        title: name,
        at: new Date(2026, 9, base + i * 7, 12).getTime(),
        ms: m * 60000,
        items: ids.map((id) => ({
          id: "e" + id,
          name: names[id],
          group: 0,
          types: Array(3).fill("normal"),
        })),
      }),
    );
  }
  add(
    t("Pull day express", "Espalda exprés"),
    [0, 1, 2],
    [24, 28, 34, 26, 29],
    18,
  );
  add(t("Core & legs", "Piernas y abdomen"), [3, 4, 9], [26, 33, 27], 21);
  add(t("Push day", "Empuje"), [6, 7, 8], [42, 40, 38, 44], 23);
  add(t("Quick reset", "Pausa activa"), [1, 9], [18, 21, 19], 25);
  add(t("Full lower body", "Pierna completa"), [3, 4, 5, 9], [52, 60, 54], 27);
}

$("budget").insertAdjacentHTML(
  "beforebegin",
  '<details id="extras"><summary id="extraTitle"></summary><label id="outLabel" for="leave"></label><input id="leave" type="time"><button id="until"></button><p id="clockNote" role="status"></p><label for="avoid" id="avoidLabel"></label><select id="avoid"></select></details>',
);
$("session").insertAdjacentHTML(
  "afterend",
  '<button class="sub" id="share"></button><p class="muted" id="shared" role="status"></p>',
);
$("leave").oninput = () => ($("clockNote").textContent = "");
$("until").onclick = () => {
  const [h, m] = $("leave").value.split(":").map(Number),
    now = new Date(),
    end = new Date(now);
  end.setHours(h, m, 0, 0);
  if (end <= now) end.setDate(end.getDate() + 1);
  const n = Math.floor((end - now) / 60000);
  if (!Number.isFinite(n) || n < 5 || n > 120 || n <= buffer) {
    $("clockNote").textContent = t(
      "Choose a time 5–120 minutes away, beyond your buffer.",
      "Elige una hora entre 5 y 120 min a partir de ahora que permita tu margen.",
    );
    return;
  }
  $("time").value = n;
  render();
  $("clockNote").textContent =
    t("Calculated at ", "Calculado a las ") +
    now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
    t(". Tap again to update.", ". Pulsa de nuevo para actualizar.");
};
$("avoid").onchange = render;
$("share").onclick = async () => {
  const url =
    location.origin + "/#minutes=" + $("time").value + "&buffer=" + buffer;
  const text = t(
    "Which of your Hevy workouts fits today?",
    "¿Qué entrenamiento de tu historial de Hevy te cabe hoy?",
  );
  try {
    if (navigator.share) {
      await navigator.share({ title: "Encore", text, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    $("shared").textContent = t(
      "Link copied. Only minutes and buffer are shared.",
      "Enlace copiado. Solo incluye minutos y margen.",
    );
  } catch (e) {
    if (e.name !== "AbortError") $("shared").textContent = url;
  }
};
const prefs = new URLSearchParams(location.hash.slice(1));
if (prefs.has("minutes") && /^\d+$/.test(prefs.get("minutes"))) {
  $("time").value = prefs.get("minutes");
  buffer =
    [0, 5, 10].includes(+prefs.get("buffer")) &&
    +prefs.get("buffer") < +$("time").value
      ? +prefs.get("buffer")
      : 0;
}
function labels() {
  $("outLabel").textContent = t("I need to leave by", "Tengo que salir a las");
  $("until").textContent = t("Calculate minutes", "Calcular minutos");
  $("avoidLabel").textContent = t(
    "Skip workouts containing",
    "Descartar sesiones con",
  );
  $("share").textContent = t("Share time settings", "Compartir solo tiempos");
  $("shared").textContent = "";
  $("clockNote").textContent = "";
  document.querySelector("footer span").textContent = t(
    "Encore 1.2 · Independent app",
    "Encore 1.2 · App independiente",
  );

  document.getElementById("close").ariaLabel = t("Close", "Cerrar");
  document.documentElement.lang = es ? "es" : "en";
  $("lang").textContent = es ? "EN" : "ES";
  $("account").textContent = status.connected
    ? t("Sign out", "Cerrar sesión")
    : t("Connect Hevy", "Conectar Hevy");
  $("source").textContent = status.connected
    ? t("Hevy history", "Historial de Hevy")
    : t("Interactive demo · Sample data", "Demo interactiva · Datos ficticios");
  $("heading").textContent = t("What fits your day?", "¿Cuánto tiempo tienes?");
  $("subtitle").textContent = t(
    "Find a workout you’ve already finished in the time you have today.",
    "Busca en tu historial una sesión que encaje en el tiempo que tienes hoy.",
  );
  $("reserve").textContent = t("Leave a buffer", "Reservar un margen");
  $("include").textContent = t("Must include", "Incluir ejercicio");
  $("time").ariaLabel = t("Available minutes", "Minutos disponibles");
  $("privacy").textContent = t("Privacy & data", "Privacidad y datos");
  const sort = $("sort"),
    v = sort.value;
  sort.replaceChildren(
    new Option(t("Longest first", "Mayor duración"), "long"),
    new Option(t("Newest first", "Más recientes"), "new"),
  );
  sort.value = v || "long";
  sort.ariaLabel = t("Order", "Orden");
  const sel = $("exercise"),
    prev = sel.value;
  const options = new Map(
    rows.flatMap((w) => w.items.map((e) => [e.id, e.name])),
  );
  sel.replaceChildren(new Option(t("Any exercise", "Cualquier ejercicio"), ""));
  for (const [id, n] of [...options].sort((a, b) => a[1].localeCompare(b[1])))
    sel.add(new Option(n, id));
  if (options.has(prev)) sel.value = prev;
  const avoid = $("avoid"),
    old = avoid.value;
  avoid.replaceChildren(new Option(t("No exclusions", "Sin exclusiones"), ""));
  for (const opt of Array.from(sel.options).slice(1))
    avoid.add(new Option(opt.text, opt.value));
  if (options.has(old)) avoid.value = old;
  render();
}
function render() {
  const limit = budget(),
    id = $("exercise").value;
  $("banner").textContent = message;
  $("minutes").textContent = $("time").value;
  $("arc").setAttribute("stroke-dasharray", $("time").value + " 120");
  $("options").innerHTML = [0, 5, 10]
    .map(
      (n) =>
        '<button data-margin="' +
        n +
        '" aria-pressed="' +
        (buffer === n) +
        '" ' +
        (n >= +$("time").value ? "disabled" : "") +
        ">" +
        n +
        " min</button>",
    )
    .join("");
  $("budget").textContent =
    limit + t(" min for your workout", " min para entrenar");

  const avoid = $("avoid");
  if (avoid.value === id) avoid.value = "";
  for (const opt of avoid.options) opt.disabled = !!id && opt.value === id;
  $("extraTitle").textContent = avoid.value
    ? t("Excluding ", "Sin ") + avoid.selectedOptions[0].text
    : t("Departure time & exclusions", "Hora de salida y exclusiones");
  const visible = rows.filter(
    (w) =>
      !hidden.has(w.id) &&
      (!avoid.value || !w.items.some((e) => e.id === avoid.value)),
  );
  groups = find(visible, limit, id, $("sort").value === "new");
  $("count").textContent =
    groups.length +
    (groups.length === 1
      ? t(" matching plan", " plan que encaja")
      : t(" matching plans", " planes que encajan"));
  $("session").innerHTML =
    rows.length +
    t(" workouts loaded", " sesiones cargadas") +
    (hidden.size
      ? ' · <button id="restore">' +
        t("Restore hidden", "Restaurar ocultas") +
        " (" +
        hidden.size +
        ")</button>"
      : "") +
    (status.connected && page <= Math.min(pages, 30)
      ? '<br><button id="more" ' +
        (loading ? "disabled" : "") +
        ">" +
        t("Load more", "Cargar más") +
        "</button>"
      : "") +
    (pages > 30 && page > 30
      ? t(" · 300 record limit", " · Límite de 300 registros")
      : "");
  let insight = $("insight");
  if (!insight) {
    insight = document.createElement("section");
    insight.id = "insight";
    $("results").before(insight);
  }
  const times = visible
    .filter((w) => w.items.some((e) => e.id === id))
    .map(mins)
    .sort((a, b) => a - b);
  insight.hidden = !id || times.length < 2;
  insight.replaceChildren();
  if (!insight.hidden) {
    const mid = Math.floor(times.length / 2);
    const median = (times[mid] + times[Math.floor((times.length - 1) / 2)]) / 2;
    const count = times.filter((n) => n <= limit).length;
    insight.innerHTML =
      '<div class="chart"><small>' +
      t("All sessions with ", "Todas las sesiones con ") +
      safe($("exercise").selectedOptions[0].textContent) +
      '</small><div class="line"><b>' +
      count +
      t(" of ", " de ") +
      times.length +
      t(" within ", " en hasta ") +
      limit +
      " min</b><span>" +
      t("Median ", "Mediana ") +
      median.toLocaleString(es ? "es-ES" : "en-GB") +
      ' min</span></div><p class="muted">' +
      t(
        "Full workout times across different routines",
        "Duración de sesiones completas, aunque cambie la rutina",
      ) +
      " · " +
      times[0] +
      "–" +
      times.at(-1) +
      " min</p></div>";
  }
  const shortest = Math.min(
    ...visible.filter((w) => !id || w.items.some((e) => e.id === id)).map(mins),
  );
  $("results").innerHTML =
    groups
      .map(({ first: w, all, fits }, i) => {
        const peak = Math.max(...all.map(mins));
        return (
          '<article><div class="row"><div><small>' +
          date(w) +
          "</small><h2>" +
          title(w) +
          '</h2><div class="muted">' +
          w.items.length +
          t(" exercises · ", " ejercicios · ") +
          sets(w) +
          t(" sets", " series") +
          '</div></div><div class="duration">' +
          mins(w) +
          " min</div></div>" +
          (all.length === 1
            ? '<div class="chart"><div class="line"><b>' +
              t("One recorded session", "Una sola referencia") +
              "</b><span>" +
              (limit - mins(w)) +
              t(" min left in budget", " min libres dentro del límite") +
              "</span></div></div>"
            : '<div class="chart"><div class="line"><b>' +
              fits.length +
              t(" of ", " de ") +
              all.length +
              t(" within budget", " dentro del límite") +
              "</b><span>" +
              limit +
              " min " +
              t("limit", "máx.") +
              '</span></div><div class="bars">' +
              all
                .map(
                  (a) =>
                    '<div title="' +
                    date(a) +
                    '">' +
                    mins(a) +
                    (a.ms > limit * 60000 ? " ↑" : "") +
                    '<i class="' +
                    (a.ms > limit * 60000 ? "over" : "") +
                    '" style="height:' +
                    Math.max(3, Math.round((mins(a) / peak) * 44)) +
                    'px"></i></div>',
                )
                .join("") +
              "</div></div>") +
          '<div class="preview">' +
          w.items.map((e) => safe(e.name)).join(" · ") +
          '</div><div class="line"><button class="sub" data-hide="' +
          i +
          '">' +
          t("Hide this date", "Ocultar fecha") +
          '</button><button class="primary" data-open="' +
          i +
          '">' +
          t("View workout →", "Ver sesión →") +
          "</button></div></article>"
        );
      })
      .join("") ||
    "<article><h2>" +
      (loading
        ? t("Loading…", "Cargando…")
        : t("No matching sessions", "Sin coincidencias")) +
      "</h2><p>" +
      (Number.isFinite(shortest)
        ? t("Shortest match: ", "La más corta dura ") + shortest + " min"
        : t(
            "Try another filter or load more history.",
            "Cambia el filtro o carga más sesiones.",
          )) +
      "</p>" +
      (!loading && shortest + buffer <= 120
        ? '<button class="primary" data-adjust="' +
          (shortest + buffer) +
          '">' +
          t("Set available time to ", "Ajustar tiempo disponible a ") +
          (shortest + buffer) +
          " min</button>"
        : "") +
      "</article>";
}
function modal(html) {
  $("body").innerHTML = html;
  const heading = $("body").querySelector("h2");
  if (heading) heading.id = "modalHeading";
  if (!$("modal").open) $("modal").showModal();
}
function detail(i, index) {
  const g = groups[i],
    w = g.all[index] || g.first;
  modal(
    "<small>" +
      date(w) +
      " · " +
      mins(w) +
      " min</small><h2>" +
      title(w) +
      "</h2><ul>" +
      w.items
        .map(
          (e) =>
            "<li><span>" +
            safe(e.name) +
            (e.group ? " · SS " + e.group : "") +
            "</span><b>× " +
            e.types.length +
            "</b></li>",
        )
        .join("") +
      "</ul><b>" +
      t("Same sequence", "Misma secuencia") +
      '</b><p class="muted">' +
      t(
        "Same exercises, set types and supersets. Times round up. Loads and rests can vary.",
        "Mismos ejercicios, tipos de serie y superseries. Minutos redondeados al alza. Las cargas y pausas pueden variar.",
      ) +
      "</p>" +
      g.all
        .map(
          (a, j) =>
            '<button data-date="' +
            i +
            "," +
            j +
            '" class="' +
            (a === w ? "primary" : "sub") +
            '">' +
            date(a) +
            " · " +
            mins(a) +
            " min " +
            (mins(a) > budget() ? "↑" : "✓") +
            "</button> ",
        )
        .join("") +
      "<p>" +
      t(
        "In Hevy, open Profile, find this date and choose Copy workout in the workout menu.",
        "En Hevy, abre Perfil, busca esta fecha y elige Copiar entrenamiento en el menú de la sesión.",
      ) +
      "</p>" +
      (status.connected
        ? '<a target="_blank" rel="noopener noreferrer" href="https://www.hevy.com/workout/' +
          encodeURIComponent(w.id) +
          '">' +
          t("Open on Hevy ↗", "Abrir en Hevy ↗") +
          "</a>"
        : "<b>" +
          t(
            "Sample only · Connect to use your history.",
            "Ejemplo ficticio · Conecta tu historial.",
          ) +
          '</b><br><button class="primary" id="connectDemo">' +
          t("Connect Hevy", "Conectar Hevy") +
          "</button>"),
  );
}
function privacy() {
  return (
    "<p>" +
    t(
      "Independent tool for ages 16+. With your consent Encore reads workout history to compare durations and exercise sequences. The server filters out notes, weights, reps and media. No analytics, AI or database.",
      "Herramienta independiente para mayores de 16 años. Con tu consentimiento, Encore lee tu historial para comparar tiempos y secuencias. El servidor descarta notas, cargas, repeticiones y archivos multimedia. Sin analítica, IA ni base de datos.",
    ) +
    "</p><p>" +
    t(
      "A necessary session cookie links your browser to a token in server memory for up to 30 minutes. Results stay in this tab until reload, expiry or sign-out. Revoke access in Hevy → Apps and AI plugins.",
      "Una cookie de sesión vincula el navegador con un token en memoria del servidor durante un máximo de 30 minutos. Los resultados se borran al recargar, caducar o salir. Revoca el acceso en Hevy → Apps y complementos de IA.",
    ) +
    "</p><p>" +
    t(
      "Only the language setting persists in your browser. The hosted version uses Render for web hosting. Network requests include technical data such as your IP address. You can withdraw consent by signing out and revoking access in Hevy. For access, correction or deletion requests, contact the operator below.",
      "Solo se conserva la preferencia de idioma en tu navegador al terminar la sesión. La versión alojada usa Render. Las solicitudes incluyen datos técnicos como la dirección IP. Puedes retirar tu consentimiento cerrando sesión y revocando el acceso en Hevy. Para solicitar acceso, rectificación o supresión, contacta con el responsable indicado a continuación.",
    ) +
    "</p><p>" +
    safe(status.operator || "Local") +
    " · " +
    safe(status.contact || "localhost") +
    "</p>"
  );
}
$("account").onclick = async () => {
  if (status.connected) return logout();
  modal(
    "<h2>" +
      t("Connect Hevy", "Conectar Hevy") +
      "</h2>" +
      privacy() +
      (status.ready
        ? '<form method="post" action="/connect"><label><input required type="checkbox"> ' +
          t(
            "I am 16+ and explicitly consent to processing my workout data for this comparison.",
            "Tengo al menos 16 años y consiento expresamente el tratamiento de mis entrenamientos para esta comparación.",
          ) +
          '</label><button class="primary">' +
          t("Continue to Hevy", "Continuar a Hevy") +
          "</button></form>"
        : "<b>" +
          t(
            "OAuth setup required. Configure the server using README.md.",
            "Falta configurar OAuth en el servidor según README.md.",
          ) +
          "</b>"),
  );
};
$("privacy").onclick = () =>
  modal("<h2>" + t("Privacy", "Privacidad") + "</h2>" + privacy());
$("close").onclick = () => $("modal").close();
$("lang").onclick = () => {
  es = !es;
  localStorage.setItem("lang", es ? "es" : "en");
  if (!status.connected) demo();
  labels();
};
$("time").oninput = () => {
  $("clockNote").textContent = "";
  if (budget() <= 0) buffer = 0;
  render();
};
$("exercise").onchange = $("sort").onchange = render;
document.addEventListener("click", (e) => {
  const b = e.target,
    d = b.dataset;
  if (d.adjust) {
    $("clockNote").textContent = "";
    $("time").value = d.adjust;
    render();
    document.querySelector("[data-open]")?.focus();
  }
  if (d.margin) {
    buffer = +d.margin;
    render();
    document.querySelector('[data-margin="' + buffer + '"]').focus();
  }
  if (b.id === "connectDemo") $("account").click();
  if (d.open) detail(+d.open);
  if (d.date) detail(...d.date.split(",").map(Number));
  if (d.hide) {
    hidden.add(groups[d.hide].first.id);
    render();
  }
  if (b.id === "restore") {
    hidden.clear();
    render();
  }
  if (b.id === "more") load();
});
async function logout() {
  generation++;
  clearTimeout(expiry);
  $("modal").close();
  $("body").replaceChildren();
  hidden.clear();
  status.connected = false;
  loading = false;
  message = "";
  demo();
  labels();
  try {
    if (!(await fetch("/logout", { method: "POST" })).ok) throw Error();
  } catch {
    message = t(
      "Server unavailable. Revoke in Hevy.",
      "Servidor inaccesible. Revoca en Hevy.",
    );
    render();
  }
}
async function load() {
  const current = generation;
  loading = true;
  message = t("Reading Hevy…", "Leyendo Hevy…");
  render();
  try {
    for (let n = 0; n < 5 && page <= Math.min(30, pages); n++) {
      const r = await fetch("/history?page=" + page);
      if (current !== generation) return;
      if ([401, 403].includes(r.status)) {
        await logout();
        message = t("Reconnect Hevy.", "Vuelve a conectar Hevy.");
        render();
        return;
      }
      if (!r.ok) throw Error(r.status);
      const data = await r.json();
      if (current !== generation) return;
      pages = data.pages;
      page++;
      rows = [
        ...new Map([...rows, ...data.rows].map((w) => [w.id, w])).values(),
      ];
    }
    message = "";
  } catch (e) {
    if (current === generation)
      message =
        e.message === "429"
          ? t(
              "Rate limit. Retry later.",
              "Límite de consultas. Reintenta más tarde.",
            )
          : t(
              "Incomplete history. Retry with Load more.",
              "Historial incompleto. Reintenta con Cargar más.",
            );
  } finally {
    if (current === generation) {
      loading = false;
      labels();
    }
  }
}
if (localStorage.lang) es = localStorage.lang === "es";
try {
  status = await (await fetch("/status")).json();
  $("account").disabled = false;
} catch {
  message = t("Offline demo", "Demo sin conexión");
}
if (location.search) {
  message = t(
    "Connection failed or cancelled. Try again.",
    "Conexión fallida o cancelada. Reinténtalo.",
  );
  history.replaceState(null, "", "/");
}
if (location.hash === "#privacy") $("privacy").click();
if (status.connected) {
  expiry = setTimeout(logout, Math.max(0, status.until - Date.now()));
  labels();
  load();
} else {
  demo();
  labels();
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});

document.addEventListener("submit", async (event) => {
  if (event.target.getAttribute("action") !== "/connect") return;
  event.preventDefault();
  const button = event.target.querySelector("button");
  button.disabled = true;
  try {
    const result = await fetch("/connect", { method: "POST" });
    if (!result.ok) throw Error();
    const url = new URL((await result.json()).url);
    if (
      url.origin !== "https://hevy.com" ||
      url.pathname !== "/oauth/authorize"
    )
      throw Error();
    location.assign(url.href);
  } catch {
    button.disabled = false;
    button.textContent = t(
      "Connection failed. Retry",
      "Error de conexión. Reintentar",
    );
  }
});
