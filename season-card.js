/*
 * Season Card (FR)
 * Carte Home Assistant « mode été / hiver » : un interrupteur (input_boolean) présenté en grand, avec une scène animée
 * (flocons en hiver, soleil en été), un texte d'explication et des pastilles d'état facultatives.
 * Bouton facultatif « À domicile / Absent » (input_boolean, on = absent) avec confirmation.
 * Style verre, thème clair/sombre automatique, éditeur visuel, textes en français.
 */
const CARD_VERSION = "1.3.0";

/* === NUANCE COMMUNE v2 (cartes Johan854) ===
 * Bloc identique dans toutes les cartes. Options : nuance, nuance_perso, intensite.
 * nuance "theme" (par défaut) : suit la variable carte-nuance du thème Home Assistant ;
 * si elle n'existe pas, la carte garde ses couleurs d'origine. Intensité : 0 = neutre, 1 = normal, 2 = très coloré. */
const GV_NUANCES = [["braise", "Braise (rouge)", "#e0524f"], ["ocean", "Océan (bleu)", "#2f8fd8"], ["lagon", "Lagon (turquoise)", "#1fb5a8"], ["foret", "Forêt (vert)", "#3fae5a"], ["lavande", "Lavande (violet)", "#8a63d8"], ["framboise", "Framboise (rose)", "#e05597"], ["ambre", "Ambre (orange)", "#e8902c"], ["ardoise", "Ardoise (neutre)", "#7d8595"]];
const GV_DEFAULTS = { nuance: "theme", intensite: 1 };
const gvAccent = (c) => {
  const p = c && c.nuance_perso;
  if (c && c.nuance === "perso") {
    if (Array.isArray(p) && p.length === 3) return "#" + p.map((v) => Math.max(0, Math.min(255, Math.round(+v || 0))).toString(16).padStart(2, "0")).join("");
    if (typeof p === "string" && /^#?[0-9a-f]{6}$/i.test(p.trim())) return "#" + p.trim().replace("#", "");
  }
  const n = GV_NUANCES.find((x) => x[0] === (c && c.nuance));
  return n ? n[2] : "var(--carte-nuance)";
};
/* Variables posées sur <ha-card> : --g-bg-x (fond dégradé teinté) et --acc-ui-x (couleur d'accent).
 * Sans nuance (thème sans carte-nuance), elles sont invalides : chaque carte retombe alors sur ses couleurs d'origine. */
const gvStyle = (c, dark) => {
  const i = Number(c && c.intensite), ai = Number.isFinite(i) ? Math.max(0, Math.min(2, i)) : 1;
  const m = (pct, base) => `color-mix(in srgb,var(--acc-ui) ${+(pct * ai).toFixed(1)}%,${base})`;
  const bg = dark ? `linear-gradient(160deg,${m(5, "#1b1e32")} 0%,${m(11, "#1f1b2c")} 55%,${m(22, "#1c1620")} 100%)`
    : `linear-gradient(160deg,${m(2, "#f8f9fd")} 0%,${m(5, "#eef1f8")} 55%,${m(11, "#f8f8fa")} 100%)`;
  return `--acc-ui:${gvAccent(c)};--g-bg-x:${bg};--acc-ui-x:color-mix(in srgb,var(--acc-ui) ${dark ? "80%,#fff" : "82%,#000"})`;
};
const GV_FIELDS = [
  { name: "nuance", selector: { select: { mode: "dropdown", options: [{ value: "theme", label: "Selon le thème (couleurs d'origine)" }, ...GV_NUANCES.map((n) => ({ value: n[0], label: n[1] })), { value: "perso", label: "Personnalisée" }] } } },
  { name: "nuance_perso", selector: { color_rgb: {} } },
  { name: "intensite", selector: { number: { min: 0, max: 2, step: 0.1, mode: "slider" } } }];
const GV_LABELS = { nuance: "Nuance de couleur", nuance_perso: "Couleur personnalisée (nuance « Personnalisée »)", intensite: "Intensité de la nuance" };
/* === FIN NUANCE COMMUNE === */
const DEFAULTS = {
  name: "Saison", theme: "auto", ...GV_DEFAULTS,
  entity: "", // input_boolean : on = hiver, off = été
  outdoor_entity: "", // température extérieure, affichée en petit à côté du libellé
  invert: false, // true : on = été
  winter_label: "Hiver", summer_label: "Été",
  winter_text: "Chauffage autorisé, freecooling interdit.", summer_text: "Freecooling autorisé, démarrage automatique du poêle désactivé.",
  chips: [], show_since: true, snow: true,
  pdf_url: "", // ex. /local/pdf/mode-ete-hiver.pdf : ajoute un bouton « Guide »
  pdf_label: "Guide", pdf_mode: "auto", // auto : fenêtre sur ordinateur/tablette Android, onglet sur iPhone/iPad
  presence_entity: "", // input_boolean : on = absent (ex. input_boolean.chauffage_absence)
  home_label: "À domicile", away_label: "Absent",
  away_confirm: "Le poêle s'arrête, le gainable passe en réduit (consigne et ventilation de nuit) et R2D2 lance le ménage.",
  home_confirm: "Le poêle redémarre (mode hiver) et le gainable revient à la consigne de jour.",
  sleep_entity: "", // input_boolean : réduit en journée / sommeil de jour (ex. input_boolean.chauffage_sommeil_jour)
  sleep_label: "Sommeil de jour",
  sleep_on_text: "Lun-ven 9h–15h30 : poêle bloqué, gainable en réduit s'il force",
  sleep_off_text: "Désactivé : le poêle peut repartir à toute heure",
};
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ST_FR = { heat: "Chauffe", cool: "Froid", off: "Arrêt", auto: "Auto", heat_cool: "Auto", dry: "Déshumid.", fan_only: "Ventilation", idle: "En attente", home: "Présent", not_home: "Absent", open: "Ouvert", closed: "Fermé" };
const bad = (st) => !st || st.state === "unavailable" || st.state === "unknown";

class SeasonCard extends HTMLElement {
  static getConfigElement() { return document.createElement("season-card-editor"); }
  static getStubConfig(hass) {
    const e = Object.keys((hass && hass.states) || {}).find((k) => k.startsWith("input_boolean.") && /hiver|ete|saison|winter|summer/i.test(k)) || "";
    return { ...DEFAULTS, entity: e };
  }
  constructor() { super(); this.attachShadow({ mode: "open" }); this._sig = ""; }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("season-card : « entity » (un input_boolean) est obligatoire");
    this._config = { ...DEFAULTS, ...config };
    if (!Array.isArray(this._config.chips)) this._config.chips = [];
    this._sig = "";
    if (this._hass) this._render();
  }
  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const ids = [this._config.entity, this._config.outdoor_entity, this._config.presence_entity, this._config.sleep_entity, ...this._config.chips.map((c) => (typeof c === "string" ? c : c.entity))].filter(Boolean);
    const sig = ids.map((e) => { const s = hass.states[e]; return s ? s.state + "|" + s.last_changed : "x"; }).join(";") + (this._isDark() ? "d" : "l");
    if (sig !== this._sig) { this._sig = sig; this._render(); }
  }
  getCardSize() { return 3; }

  _isDark() {
    const t = this._config && this._config.theme;
    if (t === "dark") return true;
    if (t === "light") return false;
    const dm = this._hass && this._hass.themes && this._hass.themes.darkMode;
    return typeof dm === "boolean" ? dm : !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  }
  _since(st) {
    const d = new Date(st.last_changed);
    if (isNaN(d)) return "";
    const lang = (this._hass.locale && this._hass.locale.language) || "fr";
    return new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }).format(d);
  }

  _render() {
    const c = this._config, h = this._hass;
    if (!c || !h) return;
    const st = h.states[c.entity], dark = this._isDark();
    const unknown = bad(st);
    const on = !unknown && st.state === "on";
    const winter = c.invert ? !on : on;
    const mode = unknown ? "off" : winter ? "winter" : "summer";
    const label = unknown ? "Indisponible" : winter ? c.winter_label : c.summer_label;
    const text = unknown ? "L'interrupteur n'est pas disponible." : winter ? c.winter_text : c.summer_text;
    const chips = c.chips.map((x) => (typeof x === "string" ? { entity: x } : x)).filter((x) => x && x.entity).map((x) => {
      const s = h.states[x.entity];
      const nm = x.name || (s && s.attributes.friendly_name) || x.entity;
      const val = bad(s) ? "—" : s.state === "on" ? "Activé" : s.state === "off" ? "Désactivé" : (ST_FR[s.state] || s.state) + (s.attributes.unit_of_measurement ? " " + s.attributes.unit_of_measurement : "");
      const act = !bad(s) && s.state === "on";
      return `<button class="chip ${act ? "act" : ""}" data-more="${esc(x.entity)}"><ha-icon icon="${esc(x.icon || (s && s.attributes.icon) || "mdi:information-outline")}"></ha-icon><span class="cn">${esc(nm)}</span><b>${esc(val)}</b></button>`;
    }).join("") + (c.pdf_url ? `<button class="chip pdf" data-pdf aria-label="Ouvrir le guide PDF"><ha-icon icon="mdi:file-pdf-box"></ha-icon><b>${esc(c.pdf_label || "Guide")}</b></button>` : "");
    const os = c.outdoor_entity ? h.states[c.outdoor_entity] : null;
    const lang = (h.locale && h.locale.language) || "fr";
    const out = os && !bad(os) && !isNaN(Number(os.state))
      ? `<small class="out" data-more="${esc(c.outdoor_entity)}"><ha-icon icon="mdi:thermometer"></ha-icon>${esc(new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(Number(os.state)))}${esc(os.attributes.unit_of_measurement || "°C")}</small>` : "";
    const flakes = c.snow && winter ? Array.from({ length: 14 }, (_, i) => `<i class="fk" style="left:${(i * 37 + 5) % 100}%;animation-duration:${5 + (i % 5)}s;animation-delay:${-(i * 0.9)}s;font-size:${8 + (i % 4) * 3}px">❄</i>`).join("") : "";
    const sun = mode === "summer" ? `<svg class="sun" viewBox="0 0 100 100" aria-hidden="true"><g class="rays" stroke="var(--se-warm)" stroke-width="4" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => `<line x1="50" y1="8" x2="50" y2="${i % 2 ? 16 : 20}" transform="rotate(${i * 30} 50 50)"/>`).join("")}</g><circle cx="50" cy="50" r="19" fill="var(--se-warm)"/></svg>` : "";

    this.shadowRoot.innerHTML = `<style>
      * { box-sizing:border-box; }
      ha-card.dark { --se-text:#f4f6fb; --se-muted:#a9afc0; --se-bg:var(--g-bg-x,linear-gradient(160deg,#1b1e32 0%,#241a2a 55%,#2d1519 100%)); --se-border:rgba(255,255,255,.14); --se-shadow:0 .6em 2em rgba(0,0,0,.35); --se-glass:rgba(255,255,255,.07); --se-glass-b:rgba(255,255,255,.13); --se-cold:#7cc4ff; --se-warm:#ffb347; --se-ok:#6fd49a; --se-track:rgba(255,255,255,.14); }
      ha-card.light { --se-text:#1c2030; --se-muted:#5d6477; --se-bg:var(--g-bg-x,linear-gradient(160deg,#f8f9fd 0%,#eef1f8 55%,#f8eff0 100%)); --se-border:rgba(20,24,40,.12); --se-shadow:0 .4em 1.4em rgba(20,24,40,.12); --se-glass:rgba(255,255,255,.7); --se-glass-b:rgba(20,24,40,.1); --se-cold:#1b78c9; --se-warm:#e08a14; --se-ok:#2e9d4a; --se-track:rgba(20,24,40,.14); }
      ha-card { display:flex; flex-direction:column; gap:12px; padding:16px; color:var(--se-text); border-radius:24px; border:1px solid var(--se-border); background:var(--se-bg); box-shadow:var(--se-shadow); overflow:hidden; }
      button { font:inherit; color:inherit; cursor:pointer; border:0; background:none; padding:0; text-align:left; -webkit-tap-highlight-color:transparent; }
      ha-icon { --mdc-icon-size:1.2em; flex:none; }
      .scene { position:relative; overflow:hidden; display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 16px; border-radius:20px; min-height:5.6em; background:var(--se-glass); border:1px solid var(--se-glass-b); -webkit-backdrop-filter:blur(18px) saturate(140%); backdrop-filter:blur(18px) saturate(140%); }
      .scene.winter { box-shadow:inset 0 0 3em color-mix(in srgb, var(--se-cold) 22%, transparent); } .scene.summer { box-shadow:inset 0 0 3em color-mix(in srgb, var(--se-warm) 24%, transparent); }
      .txt { position:relative; z-index:1; display:flex; flex-direction:column; gap:.25em; min-width:0; }
      .t1 { font-size:.75em; letter-spacing:.08em; text-transform:uppercase; color:var(--se-muted); } .t2 { font-size:1.6em; font-weight:750; line-height:1.1; }
      .out { display:inline-flex; align-items:center; gap:.15em; margin-left:.7em; font-size:.5em; font-weight:600; color:var(--se-muted); vertical-align:middle; cursor:pointer; } .out ha-icon { --mdc-icon-size:1.1em; }
      .winter .t2 { color:var(--se-cold); } .summer .t2 { color:var(--se-warm); }
      .t3 { font-size:.8em; color:var(--se-muted); max-width:19em; } .t4 { font-size:.72em; color:var(--se-muted); opacity:.85; }
      .fk { position:absolute; top:-1.2em; color:var(--se-cold); opacity:.7; font-style:normal; animation:se-fall linear infinite; pointer-events:none; }
      @keyframes se-fall { to { transform:translateY(9em) rotate(180deg); opacity:.1; } }
      .sun { position:absolute; right:6.3em; top:50%; width:5em; height:5em; margin-top:-2.5em; opacity:.9; filter:drop-shadow(0 0 .6em var(--se-warm)); } .rays { transform-origin:50px 50px; animation:se-spin 24s linear infinite; }
      @keyframes se-spin { to { transform:rotate(360deg); } }
      .sw { position:relative; z-index:1; flex:none; width:4.6em; height:2.5em; border-radius:2em; background:var(--se-track); border:1px solid var(--se-glass-b); transition:background .3s; }
      .sw.winter { background:color-mix(in srgb, var(--se-cold) 40%, var(--se-track)); } .sw.summer { background:color-mix(in srgb, var(--se-warm) 45%, var(--se-track)); }
      .sw u { position:absolute; top:.2em; left:.2em; width:2.05em; height:2.05em; border-radius:50%; background:var(--se-text); display:grid; place-items:center; text-decoration:none; transition:transform .3s; color:var(--se-bg-solid,#1b1e32); }
      ha-card.light .sw u { color:#fff; } ha-card.dark .sw u { color:#1b1e32; }
      .sw.right u { transform:translateX(2.1em); }
      .chips { display:flex; flex-wrap:wrap; gap:.5em; }
      .chip { display:flex; align-items:center; gap:.45em; padding:.45em .8em; border-radius:2em; font-size:.8em; background:var(--se-glass); border:1px solid var(--se-glass-b); color:var(--se-muted); }
      .chip.pdf { margin-left:auto; } .chip.pdf ha-icon { color:var(--se-warm); } .winter ~ .chips .chip.pdf ha-icon { color:var(--se-cold); }
      .chip b { color:var(--se-text); } .chip.act { border-color:var(--se-ok); } .chip.act ha-icon { color:var(--se-ok); }
      .pres { display:flex; align-items:center; gap:.8em; width:100%; padding:.7em 1em; border-radius:18px; background:var(--se-glass); border:1px solid var(--se-glass-b); -webkit-backdrop-filter:blur(18px) saturate(140%); backdrop-filter:blur(18px) saturate(140%); transition:border-color .3s, box-shadow .3s; }
      .pres .pi { display:grid; place-items:center; width:2.4em; height:2.4em; border-radius:50%; background:color-mix(in srgb, var(--se-ok) 22%, transparent); color:var(--se-ok); } .pres .pi ha-icon { --mdc-icon-size:1.4em; }
      .pres .pt { display:flex; flex-direction:column; flex:1; min-width:0; } .pres .pt b { font-size:1.05em; } .pres .pt small { font-size:.75em; color:var(--se-muted); }
      .pres .pa { font-size:.8em; font-weight:650; padding:.4em .9em; border-radius:2em; border:1px solid var(--se-glass-b); white-space:nowrap; }
      .pres.away { border-color:color-mix(in srgb, var(--se-warm) 55%, transparent); box-shadow:inset 0 0 2em color-mix(in srgb, var(--se-warm) 14%, transparent); }
      .pres.sleep { margin-top:-.2em; cursor:pointer; text-align:left; font:inherit; color:inherit; }
      .pres.sleep .pi { background:color-mix(in srgb, var(--se-muted) 18%, transparent); color:var(--se-muted); }
      .pres.sleep.on { border-color:color-mix(in srgb, #8f9cff 55%, transparent); box-shadow:inset 0 0 2em color-mix(in srgb, #8f9cff 14%, transparent); }
      .pres.sleep.on .pi { background:color-mix(in srgb, #8f9cff 24%, transparent); color:#8f9cff; }
      .sw2 { position:relative; flex:none; width:2.6em; height:1.5em; border-radius:1em; background:var(--se-glass-b); transition:background .25s; }
      .sw2 i { position:absolute; top:.15em; left:.15em; width:1.2em; height:1.2em; border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.3); transition:transform .25s; }
      .sw2.on { background:#8f9cff; } .sw2.on i { transform:translateX(1.1em); }
      .pres.away .pi { background:color-mix(in srgb, var(--se-warm) 22%, transparent); color:var(--se-warm); }
      @media (prefers-reduced-motion: reduce) { .fk, .rays { animation:none; } .sw u { transition:none; } }
    </style>
    <ha-card class="${dark ? "dark" : "light"}" style="${gvStyle(c, dark)}">
      <div class="scene ${mode}">${flakes}${sun}
        <div class="txt"><span class="t1">${esc(c.name)}</span><span class="t2">${esc(label)}${out}</span><span class="t3">${esc(text)}</span>${c.show_since && !unknown ? `<span class="t4">Depuis le ${esc(this._since(st))}</span>` : ""}</div>
        ${unknown ? "" : `<button class="sw ${mode} ${on ? "right" : ""}" data-toggle aria-label="Changer de saison" aria-pressed="${on}"><u><ha-icon icon="${winter ? "mdi:snowflake" : "mdi:white-balance-sunny"}"></ha-icon></u></button>`}
      </div>
      ${this._presenceHtml()}
      ${this._sleepHtml()}
      ${chips ? `<div class="chips">${chips}</div>` : ""}
    </ha-card>`;
    const r = this.shadowRoot;
    const tg = r.querySelector("[data-toggle]");
    if (tg) tg.addEventListener("click", () => h.callService("homeassistant", "toggle", { entity_id: c.entity }));
    const pr = r.querySelector("[data-presence]");
    if (pr) pr.addEventListener("click", () => this._confirmPresence());
    const sl = r.querySelector("[data-sleep]");
    if (sl) sl.addEventListener("click", () => h.callService("input_boolean", "toggle", { entity_id: c.sleep_entity }));
    const pb = r.querySelector("[data-pdf]");
    if (pb) pb.addEventListener("click", () => this._openPdf());
    r.querySelectorAll("[data-more]").forEach((el) => el.addEventListener("click", () => this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: el.dataset.more } }))));
  }

  /* Bouton « À domicile / Absent » : input_boolean, on = absent. Confirmation avant de basculer. */
  _presenceHtml() {
    const c = this._config, h = this._hass;
    if (!c.presence_entity) return "";
    const s = h.states[c.presence_entity];
    if (bad(s)) return `<div class="pres"><span class="pi"><ha-icon icon="mdi:home-alert-outline"></ha-icon></span><span class="pt"><b>Présence indisponible</b><small>${esc(c.presence_entity)}</small></span></div>`;
    const away = s.state === "on";
    const since = this._since(s);
    return `<button class="pres ${away ? "away" : "home"}" data-presence aria-label="${away ? "Signaler le retour" : "Passer en absence"}">
      <span class="pi"><ha-icon icon="${away ? "mdi:home-export-outline" : "mdi:home-heart"}"></ha-icon></span>
      <span class="pt"><b>${esc(away ? c.away_label : c.home_label)}</b><small>${away ? `Chauffage réduit depuis le ${esc(since)}` : "Chauffage normal"}</small></span>
      <span class="pa">${away ? "Je rentre" : "Je pars"}</span></button>`;
  }
  /* Bouton « Sommeil de jour » (réduit en journée) : bascule directe, sans confirmation. */
  _sleepHtml() {
    const c = this._config, h = this._hass;
    if (!c.sleep_entity) return "";
    const s = h.states[c.sleep_entity];
    if (bad(s)) return `<div class="pres"><span class="pi"><ha-icon icon="mdi:sleep-off"></ha-icon></span><span class="pt"><b>${esc(c.sleep_label)} indisponible</b><small>${esc(c.sleep_entity)}</small></span></div>`;
    const on = s.state === "on";
    return `<button class="pres sleep ${on ? "on" : ""}" data-sleep aria-pressed="${on}" aria-label="${on ? "Désactiver" : "Activer"} ${esc(c.sleep_label)}">
      <span class="pi"><ha-icon icon="${on ? "mdi:sleep" : "mdi:sleep-off"}"></ha-icon></span>
      <span class="pt"><b>${esc(c.sleep_label)}</b><small>${esc(on ? c.sleep_on_text : c.sleep_off_text)}</small></span>
      <span class="sw2 ${on ? "on" : ""}"><i></i></span></button>`;
  }
  _confirmPresence() {
    const c = this._config, h = this._hass, s = h.states[c.presence_entity];
    if (bad(s)) return;
    const away = s.state === "on";
    const dark = this._isDark();
    const fg = dark ? "#f4f6fb" : "#1c2030", mu = dark ? "#a9afc0" : "#5d6477", panel = dark ? "rgba(27,30,50,.95)" : "rgba(248,249,253,.97)", bd = dark ? "rgba(255,255,255,.14)" : "rgba(20,24,40,.12)";
    const acc = away ? (dark ? "#6fd49a" : "#2e9d4a") : (dark ? "#ffb347" : "#e08a14");
    this._closeConfirm();
    const ov = document.createElement("div");
    ov.className = "season-card-confirm";
    ov.innerHTML = `<style>
      .season-card-confirm { position:fixed; inset:0; z-index:9999; display:flex; align-items:center; justify-content:center; padding:4vw; background:rgba(0,0,0,.45); -webkit-backdrop-filter:blur(6px); backdrop-filter:blur(6px); font-family:var(--paper-font-body1_-_font-family, Roboto, sans-serif); animation:scc-in .2s ease-out; }
      .season-card-confirm .box { width:min(420px,100%); border-radius:22px; padding:1.3em 1.3em 1.1em; background:${panel}; border:1px solid ${bd}; box-shadow:0 1em 3em rgba(0,0,0,.4); color:${fg}; display:flex; flex-direction:column; gap:.8em; }
      .season-card-confirm h3 { margin:0; display:flex; align-items:center; gap:.5em; font-size:1.2em; } .season-card-confirm h3 ha-icon { color:${acc}; }
      .season-card-confirm p { margin:0; color:${mu}; line-height:1.45; font-size:.95em; }
      .season-card-confirm .btns { display:flex; gap:.6em; justify-content:flex-end; margin-top:.3em; }
      .season-card-confirm button { font:inherit; font-weight:650; cursor:pointer; padding:.6em 1.1em; border-radius:2em; border:1px solid ${bd}; background:transparent; color:inherit; }
      .season-card-confirm button.ok { background:${acc}; border-color:${acc}; color:#fff; }
      @keyframes scc-in { from { opacity:0; } }
    </style>
    <div class="box" role="alertdialog" aria-modal="true">
      <h3><ha-icon icon="${away ? "mdi:home-heart" : "mdi:home-export-outline"}"></ha-icon>${away ? `Retour : ${esc(c.home_label)} ?` : `Passer en mode ${esc(c.away_label)} ?`}</h3>
      <p>${esc(away ? c.home_confirm : c.away_confirm)}</p>
      <div class="btns"><button data-no>Annuler</button><button class="ok" data-yes>${away ? "Je rentre" : "Je pars"}</button></div>
    </div>`;
    const close = () => this._closeConfirm();
    ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    ov.querySelector("[data-no]").addEventListener("click", close);
    ov.querySelector("[data-yes]").addEventListener("click", () => {
      h.callService("input_boolean", away ? "turn_off" : "turn_on", { entity_id: c.presence_entity });
      close();
    });
    this._cfKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", this._cfKey);
    document.body.appendChild(ov);
    this._cfEl = ov;
    ov.querySelector("[data-yes]").focus();
  }
  _closeConfirm() {
    if (this._cfEl) { this._cfEl.remove(); this._cfEl = null; }
    if (this._cfKey) { document.removeEventListener("keydown", this._cfKey); this._cfKey = null; }
  }

  /* Guide PDF : fenêtre par-dessus le tableau de bord (attachée à <body> pour passer au-dessus de tout
   * et ne pas être recréée à chaque changement d'état), ou nouvel onglet sur iPhone/iPad. */
  _openPdf() {
    const c = this._config, url = c.pdf_url;
    if (!url) return;
    const tab = c.pdf_mode === "tab" || (c.pdf_mode !== "popup" && isIOS());
    if (tab) { window.open(url, "_blank", "noopener"); return; }
    this._closePdf();
    const dark = this._isDark();
    const ov = document.createElement("div");
    ov.className = "season-card-pdf";
    const fg = dark ? "#f4f6fb" : "#1c2030", panel = dark ? "rgba(27,30,50,.92)" : "rgba(248,249,253,.94)", bd = dark ? "rgba(255,255,255,.14)" : "rgba(20,24,40,.12)";
    ov.innerHTML = `<style>
      .season-card-pdf { position:fixed; inset:0; z-index:9999; display:flex; align-items:center; justify-content:center; padding:2vh 2vw; background:rgba(0,0,0,.45); -webkit-backdrop-filter:blur(6px); backdrop-filter:blur(6px); font-family:var(--paper-font-body1_-_font-family, Roboto, sans-serif); animation:scp-in .2s ease-out; }
      .season-card-pdf .box { display:flex; flex-direction:column; width:min(1000px,100%); height:100%; border-radius:20px; overflow:hidden; background:${panel}; border:1px solid ${bd}; box-shadow:0 1em 3em rgba(0,0,0,.4); color:${fg}; }
      .season-card-pdf .bar { display:flex; align-items:center; gap:.6em; padding:.6em .8em .6em 1.1em; font-weight:650; }
      .season-card-pdf .bar span { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .season-card-pdf a, .season-card-pdf button { display:inline-flex; align-items:center; gap:.3em; font:inherit; font-size:.85em; color:inherit; text-decoration:none; cursor:pointer; padding:.45em .8em; border-radius:2em; border:1px solid ${bd}; background:transparent; }
      .season-card-pdf iframe { flex:1; width:100%; border:0; background:#fff; }
      @keyframes scp-in { from { opacity:0; } }
    </style>
    <div class="box" role="dialog" aria-modal="true" aria-label="${esc(c.pdf_label || "Guide")}">
      <div class="bar"><span>${esc(c.pdf_label || "Guide")}</span>
        <a href="${esc(url)}" target="_blank" rel="noopener"><ha-icon icon="mdi:open-in-new" style="--mdc-icon-size:1.1em"></ha-icon>Onglet</a>
        <button data-close aria-label="Fermer"><ha-icon icon="mdi:close" style="--mdc-icon-size:1.1em"></ha-icon>Fermer</button></div>
      <iframe src="${esc(url)}" title="${esc(c.pdf_label || "Guide")}"></iframe>
    </div>`;
    const close = () => this._closePdf();
    ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    ov.querySelector("[data-close]").addEventListener("click", close);
    this._pdfKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", this._pdfKey);
    document.body.appendChild(ov);
    this._pdfEl = ov;
  }
  _closePdf() {
    if (this._pdfEl) { this._pdfEl.remove(); this._pdfEl = null; }
    if (this._pdfKey) { document.removeEventListener("keydown", this._pdfKey); this._pdfKey = null; }
  }
  disconnectedCallback() { this._closePdf(); this._closeConfirm(); }
}

/* ---------- Éditeur visuel ---------- */
const LABELS = { ...GV_LABELS, name: "Titre", entity: "Interrupteur (input_boolean)", invert: "Inverser (activé = été)", winter_label: "Libellé hiver", summer_label: "Libellé été",
  outdoor_entity: "Température extérieure (facultatif)", winter_text: "Texte en mode hiver", summer_text: "Texte en mode été", show_since: "Afficher « Depuis le… »", snow: "Flocons animés", theme: "Thème",
  pdf_url: "Guide PDF (ex. /local/pdf/mode-ete-hiver.pdf)", pdf_label: "Texte du bouton PDF", pdf_mode: "Ouverture du PDF",
  presence_entity: "Bouton absence (input_boolean, activé = absent)", home_label: "Libellé à domicile", away_label: "Libellé absent",
  away_confirm: "Message de confirmation au départ", home_confirm: "Message de confirmation au retour",
  sleep_entity: "Bouton sommeil de jour / réduit en journée (input_boolean)", sleep_label: "Libellé", sleep_on_text: "Texte quand activé", sleep_off_text: "Texte quand désactivé" };
class SeasonCardEditor extends HTMLElement {
  setConfig(config) {
    const chips = (config.chips || []).map((c) => (typeof c === "string" ? c : c.entity));
    this._config = { ...DEFAULTS, ...config };
    this._chips = (config.chips || []).filter((c) => c && typeof c === "object");
    if (!this._form) this._build(); else this._form.data = { ...this._config, chips };
  }
  set hass(h) { this._hass = h; if (this._form) this._form.hass = h; }
  _build() {
    const el = document.createElement("ha-form");
    el.hass = this._hass;
    el.data = { ...this._config, chips: (this._config.chips || []).map((c) => (typeof c === "string" ? c : c.entity)) };
    el.computeLabel = (s) => LABELS[s.name] || (s.name === "chips" ? "Pastilles d'état (freecooling, poêle…)" : s.name);
    el.schema = [
      { name: "entity", required: true, selector: { entity: { domain: "input_boolean" } } },
      { type: "grid", name: "", schema: [{ name: "name", selector: { text: {} } }, { name: "theme", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: "Automatique" }, { value: "light", label: "Clair" }, { value: "dark", label: "Sombre" }] } } }] },
      { type: "grid", name: "", schema: [{ name: "winter_label", selector: { text: {} } }, { name: "summer_label", selector: { text: {} } }] },
      { name: "outdoor_entity", selector: { entity: { domain: "sensor", device_class: "temperature" } } },
      { name: "winter_text", selector: { text: {} } }, { name: "summer_text", selector: { text: {} } },
      { name: "chips", selector: { entity: { multiple: true } } },
      { name: "pdf_url", selector: { text: {} } },
      { type: "grid", name: "", schema: [{ name: "pdf_label", selector: { text: {} } }, { name: "pdf_mode", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: "Automatique (onglet sur iPhone)" }, { value: "popup", label: "Fenêtre sur le tableau de bord" }, { value: "tab", label: "Nouvel onglet" }] } } }] },
      { type: "grid", name: "", schema: [{ name: "invert", selector: { boolean: {} } }, { name: "show_since", selector: { boolean: {} } }, { name: "snow", selector: { boolean: {} } }] },
      { type: "expandable", name: "", title: "Bouton À domicile / Absent", schema: [
        { name: "presence_entity", selector: { entity: { domain: "input_boolean" } } },
        { type: "grid", name: "", schema: [{ name: "home_label", selector: { text: {} } }, { name: "away_label", selector: { text: {} } }] },
        { name: "away_confirm", selector: { text: { multiline: true } } },
        { name: "home_confirm", selector: { text: { multiline: true } } }] },
      { type: "expandable", name: "", title: "Bouton sommeil de jour (réduit en journée)", schema: [
        { name: "sleep_entity", selector: { entity: { domain: "input_boolean" } } },
        { name: "sleep_label", selector: { text: {} } },
        { name: "sleep_on_text", selector: { text: {} } },
        { name: "sleep_off_text", selector: { text: {} } }] },
      { type: "expandable", name: "", title: "Nuance de couleur", schema: GV_FIELDS },
    ];
    el.addEventListener("value-changed", (ev) => {
      ev.stopPropagation();
      const cfg = { ...ev.detail.value };
      cfg.chips = (cfg.chips || []).map((id) => (this._chips || []).find((c) => c.entity === id) || id);
      this._config = cfg;
      this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: cfg }, bubbles: true, composed: true }));
    });
    this._form = el; this.appendChild(el);
  }
}

customElements.define("season-card", SeasonCard);
customElements.define("season-card-editor", SeasonCardEditor);
window.customCards = window.customCards || [];
window.customCards.push({ type: "season-card", name: "Season Card (FR)", description: "Mode été / hiver : interrupteur en grand, scène animée (flocons / soleil), texte, pastilles d'état et bouton À domicile / Absent.", preview: true });
console.info(`%c SEASON-CARD %c v${CARD_VERSION} `, "color:#fff;background:#2f8fd8;font-weight:700;border-radius:3px 0 0 3px;padding:2px 4px", "color:#2f8fd8;background:#fff;font-weight:700;border-radius:0 3px 3px 0;padding:2px 4px");
