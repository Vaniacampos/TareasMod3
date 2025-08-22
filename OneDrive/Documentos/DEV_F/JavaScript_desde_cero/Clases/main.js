// ====== Configuración y utilidades ======
const CHARSETS = {
    lower: "abcdefghijklmnopqrstuvwxyz",
    upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    numbers: "0123456789",
    symbols: "!@#$%^&*()-_=+[]{};:,<.>/?|~",
    similar: "O0Il1"
};

const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

const els = {
    out: $("#password"),
    copy: $("#copyBtn"),
    generate: $("#generateBtn"),
    clear: $("#clearBtn"),
    length: $("#length"),
    lengthOut: $("#lengthOut"),
    useLower: $("#useLower"),
    useUpper: $("#useUpper"),
    useNumbers: $("#useNumbers"),
    useSymbols: $("#useSymbols"),
    avoidSimilar: $("#avoidSimilar"),
    noRepeat: $("#noRepeat"),
    bars: $$(".bar"),
    strengthLabel: $("#strengthLabel"),
    toast: $("#toast"),
};

// Uso de objeto para mantener estado (OBJETOS)
const state = {
    length: parseInt(els.length.value, 10),
    sets: {
    lower: els.useLower.checked,
    upper: els.useUpper.checked,
    numbers: els.useNumbers.checked,
    symbols: els.useSymbols.checked,
    },
    avoidSimilar: els.avoidSimilar.checked,
    noRepeat: els.noRepeat.checked
};

// ====== Aleatoriedad segura ======
function randIndex(max) {
  // genera entero en [0, max)
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % max;
}
function pickRandom(str) {
    return str.charAt(randIndex(str.length));
}
function shuffle(array) {
  // Fisher–Yates con crypto (ARREGLOS + CICLOS)
    for (let i = array.length - 1; i > 0; i--) {
    const j = randIndex(i + 1);
    [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

// ====== Construcción del conjunto permitido ======
function buildPool(options) {
    let pool = "";
    if (options.sets.lower) pool += CHARSETS.lower;
    if (options.sets.upper) pool += CHARSETS.upper;
    if (options.sets.numbers) pool += CHARSETS.numbers;
    if (options.sets.symbols) pool += CHARSETS.symbols;

    if (options.avoidSimilar) {
    const remove = new Set(CHARSETS.similar.split(""));
    pool = [...pool].filter(ch => !remove.has(ch)).join("");
    }
        return pool;
}

// ====== Generación de contraseña (FUNCIONES + DOM) ======
function generatePassword(options) {
    const pool = buildPool(options);
    const chosenTypes = Object.entries(options.sets).filter(([, on]) => on).map(([k]) => k);

        if (!chosenTypes.length || pool.length === 0) {
    throw new Error("Selecciona al menos un conjunto de caracteres.");
        }

    const length = options.length;
    const passwordChars = [];

  // Garantiza al menos un char de cada tipo seleccionado (CICLOS)
    for (const type of chosenTypes) {
    const set = (type === "lower" ? CHARSETS.lower :
                type === "upper" ? CHARSETS.upper :
                type === "numbers" ? CHARSETS.numbers :
                CHARSETS.symbols);
    const filteredSet = options.avoidSimilar
        ? [...set].filter(c => !CHARSETS.similar.includes(c)).join("")
        : set;

    if (filteredSet.length > 0) {
        passwordChars.push(pickRandom(filteredSet));
    }
    }

  // Rellena el resto desde el pool
    while (passwordChars.length < length) {
    const ch = pickRandom(pool);
    if (options.noRepeat && passwordChars.includes(ch)) continue;
    passwordChars.push(ch);
    }

  // Si el usuario eligió muchos tipos y longitud pequeña, recorta
    const final = shuffle(passwordChars).slice(0, length).join("");
    return final;
}

// ====== Medición de fortaleza ======
function estimateStrength(pw, options) {
    const distinct = new Set(pw.split("")).size;
    let poolSize = 0;
    if (options.sets.lower) poolSize += options.avoidSimilar ? 23 : 26;
    if (options.sets.upper) poolSize += options.avoidSimilar ? 23 : 26;
    if (options.sets.numbers) poolSize += options.avoidSimilar ? 9 - 1 : 10; // quita 0 ó 1 si similar
    if (options.sets.symbols) poolSize += 28; // aprox de símbolos arriba

  const entropy = pw.length * Math.log2(Math.max(poolSize, 2));

    const hasLower = /[a-z]/.test(pw);
    const hasUpper = /[A-Z]/.test(pw);
    const hasNum   = /[0-9]/.test(pw);
    const hasSym   = /[^A-Za-z0-9]/.test(pw);
    const variety = [hasLower, hasUpper, hasNum, hasSym].filter(Boolean).length;

  let level = 0; // 0=Too Weak, 1=Weak, 2=Medium, 3=Strong
    if (pw.length < 6 || variety < 2 || entropy < 28) level = 0;
    else if (pw.length < 8 || variety < 3 || entropy < 36) level = 1;
    else if (entropy < 60) level = 2;
    else level = 3;

    const label = ["Fuerza: Muy débil", "Fuerza: Débil", "Fuerza: Media", "Fuerza: Fuerte"][level];
    return { level, entropy: Math.round(entropy), distinct, label };
}

function renderStrength(level, label) {
  // Enciende barras hasta level
    els.bars.forEach((bar, i) => {
    bar.classList.toggle("is-on", i <= level);
    // setea clase de color por nivel (0..3)
    bar.classList.remove("level-0","level-1","level-2","level-3");
    if (i <= level) bar.classList.add(`level-${level}`);
    });
    els.strengthLabel.textContent = label;
}

// ====== Clipboard ======
async function copyToClipboard(text) {
    try {
    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
    } else {
      // Fallback
        const tmp = document.createElement("textarea");
        tmp.value = text;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
    }
    showToast("Copiado ✅");
    } catch {
    showToast("No se pudo copiar 😕");
    }
}

let toastTimer = null;
function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1400);
}

// ====== Event Handlers ======
function syncStateFromUI() {
    state.length = parseInt(els.length.value, 10);
    state.sets.lower = els.useLower.checked;
    state.sets.upper = els.useUpper.checked;
    state.sets.numbers = els.useNumbers.checked;
    state.sets.symbols = els.useSymbols.checked;
    state.avoidSimilar = els.avoidSimilar.checked;
    state.noRepeat = els.noRepeat.checked;
}

function onGenerate() {
    try {
    syncStateFromUI();
    const pw = generatePassword(state);
    els.out.value = pw;
    const { level, label } = estimateStrength(pw, state);
    renderStrength(level, label);
    els.out.focus();
    els.out.select();
    } catch (e) {
    renderStrength(0, "Fuerza: —");
    els.out.value = "";
    showToast(e.message);
    }
}

// ====== Listeners ======
els.length.addEventListener("input", () => {
    els.lengthOut.textContent = els.length.value;
});

[els.useLower, els.useUpper, els.useNumbers, els.useSymbols, els.avoidSimilar, els.noRepeat]
    .forEach(ctrl => ctrl.addEventListener("change", () => {
    // Opcional: regenerar en caliente si ya hay una contraseña
    if (els.out.value) onGenerate();
    }));

els.generate.addEventListener("click", onGenerate);
els.copy.addEventListener("click", () => {
    const val = els.out.value.trim();
    if (!val) { showToast("Nada que copiar"); return; }
    copyToClipboard(val);
});
els.clear.addEventListener("click", () => {
    els.out.value = "";
    renderStrength(0, "Fuerza: —");
});

// Accesibilidad: Enter para generar si el focus está en un control
document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (document.activeElement === els.length || document.activeElement.type === "checkbox")) {
    onGenerate();
    }
});

// Genera una por defecto al cargar
window.addEventListener("DOMContentLoaded", onGenerate);
