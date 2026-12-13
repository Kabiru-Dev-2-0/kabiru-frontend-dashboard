import type {
  GameModuleDetailDto,
  GameModuleListItemDto,
  GameModuleVersionDetailDto,
  GameTemplateListItemDto,
} from "@/types/game";
import type {
  BadgeCatalogItemDto,
  ChallengeCatalogItemDto,
  MaterialAuthoringDetailDto,
  MaterialListItemDto,
  PracticeCaseStudyItemDto,
  QuizItemDto,
  SubjectItemDto,
  TopicItemDto,
} from "@/types/learning";

// ==========================================
// 1. KATALOG 8 TEMPLATE GAME (SINKRON SEED.TS BACKEND v1.1.0)
// ==========================================

const SHARED_THEME_SCHEMA = {
  type: "object",
  title: "Tema Warna",
  properties: {
    primaryColor: { type: "string", title: "Warna Utama", default: "#0284C7", "x-ui-widget": "color" },
    backgroundColor: { type: "string", title: "Warna Latar", default: "#F8FAFC", "x-ui-widget": "color" },
    surfaceColor: { type: "string", title: "Warna Kartu", default: "#FFFFFF", "x-ui-widget": "color" },
    textColor: { type: "string", title: "Warna Teks", default: "#0F172A", "x-ui-widget": "color" },
    accentColor: { type: "string", title: "Warna Aksen", default: "#16A34A", "x-ui-widget": "color" },
  },
};

const SHARED_ASSETS_SCHEMA = {
  type: "object",
  title: "Aset Gambar & Audio",
  properties: {
    backgroundImage: { type: "object", nullable: true, title: "Gambar Latar", "x-ui-widget": "image-upload" },
    bgmAudio: { type: "object", nullable: true, title: "Musik Latar (BGM)", "x-ui-widget": "audio-upload" },
    correctSfx: { type: "object", nullable: true, title: "Suara Jawaban Benar", "x-ui-widget": "audio-upload" },
    wrongSfx: { type: "object", nullable: true, title: "Suara Jawaban Salah", "x-ui-widget": "audio-upload" },
  },
};

const SHARED_GAMEPLAY_SCHEMA = {
  type: "object",
  title: "Pengaturan Permainan",
  properties: {
    bgmVolume: { type: "number", title: "Volume Musik Latar (0 - 1)", minimum: 0, maximum: 1, default: 0.5 },
    timeLimitSeconds: { type: "integer", title: "Batas Waktu (Detik)", minimum: 10, maximum: 600, default: 60 },
  },
};

const DEFAULT_THEME_CONFIG = {
  primaryColor: "#0284C7",
  backgroundColor: "#F8FAFC",
  surfaceColor: "#FFFFFF",
  textColor: "#0F172A",
  accentColor: "#16A34A",
};

const DEFAULT_ASSETS_CONFIG = {
  backgroundImage: null,
  bgmAudio: null,
  correctSfx: null,
  wrongSfx: null,
};

function wrapV11Templates(rawTemplates: GameTemplateListItemDto[]): GameTemplateListItemDto[] {
  return rawTemplates.map((tpl) => ({
    ...tpl,
    configSchema: {
      type: "object",
      properties: {
        theme: SHARED_THEME_SCHEMA,
        assets: SHARED_ASSETS_SCHEMA,
        gameplay: SHARED_GAMEPLAY_SCHEMA,
        content: {
          ...tpl.configSchema,
          title: "Konten & Soal Permainan",
        },
      },
    },
    defaultConfig: {
      theme: DEFAULT_THEME_CONFIG,
      assets: DEFAULT_ASSETS_CONFIG,
      gameplay: { bgmVolume: 0.5, timeLimitSeconds: 60 },
      content: tpl.defaultConfig,
    },
  }));
}

const RAW_GAME_TEMPLATES: GameTemplateListItemDto[] = [
  {
    id: "multiple_choice",
    name: "Multiple Choice",
    description: "Kuis pilihan ganda satu jawaban benar lengkap dengan penjelasan umpan balik.",
    isActive: true,
    configSchema: {
      type: "object",
      required: ["question", "options", "answerIndex"],
      properties: {
        question: { type: "string", title: "Pertanyaan Kuis", maxLength: 500 },
        options: {
          type: "array",
          title: "Daftar Pilihan Jawaban",
          minItems: 2,
          maxItems: 6,
          items: { type: "string", maxLength: 200 },
        },
        answerIndex: { type: "integer", title: "Indeks Jawaban Benar (mulai dari 0)", minimum: 0 },
        explanation: { type: "string", title: "Penjelasan Umpan Balik", maxLength: 500 },
      },
    },
    defaultConfig: {
      question: "Berapakah kompleksitas waktu mengakses elemen array langsung melalui indeks ke-i?",
      options: ["O(1)", "O(n)", "O(log n)", "O(n^2)"],
      answerIndex: 0,
      explanation: "Akses langsung ke indeks array menggunakan perhitungan offset memori konstan O(1).",
    },
  },
  {
    id: "sorting",
    name: "Sorting",
    description: "Permainan mengurutkan langkah algoritma atau nilai secara berurutan.",
    isActive: true,
    configSchema: {
      type: "object",
      required: ["instruction", "items"],
      properties: {
        instruction: { type: "string", title: "Instruksi Pengurutan", maxLength: 300 },
        items: {
          type: "array",
          title: "Urutan Item yang Benar (dari Pertama hingga Terakhir)",
          minItems: 2,
          maxItems: 10,
          items: { type: "string", maxLength: 150 },
        },
      },
    },
    defaultConfig: {
      instruction: "Urutkan tahapan kompilasi dan eksekusi program berikut dari awal hingga akhir:",
      items: ["Menulis Source Code", "Kompilasi ke Kode Mesin", "Linking Library", "Eksekusi Program"],
    },
  },
  {
    id: "checkbox",
    name: "Checkbox (Multi-Select)",
    description: "Pertanyaan pilihan jamak dengan perhitungan skor proporsional.",
    isActive: true,
    configSchema: {
      type: "object",
      required: ["question", "options", "correctIndices"],
      properties: {
        question: { type: "string", title: "Pertanyaan Pilihan Jamak", maxLength: 500 },
        options: { type: "array", title: "Opsi Pilihan", items: { type: "string" }, minItems: 2, maxItems: 8 },
        correctIndices: {
          type: "array",
          title: "Daftar Indeks Jawaban Benar (contoh: 0, 1, 3)",
          items: { type: "integer", minimum: 0 },
          minItems: 1,
        },
      },
    },
    defaultConfig: {
      question: "Pilih tipe data primitif pada bahasa pemrograman:",
      options: ["Integer", "Boolean", "Database", "Character"],
      correctIndices: [0, 1, 3],
    },
  },
  {
    id: "fill_blank",
    name: "Fill in the Blank",
    description: "Melengkapi bagian rumpang pada kalimat atau potongan algoritma.",
    isActive: true,
    configSchema: {
      type: "object",
      required: ["prompt", "blanks"],
      properties: {
        prompt: { type: "string", title: "Teks Soal (gunakan ___ untuk bagian rumpang)", maxLength: 1000 },
        blanks: { type: "array", title: "Kunci Jawaban Rumpang", items: { type: "string" }, minItems: 1 },
        caseSensitive: { type: "boolean", title: "Peka Huruf Besar/Kecil (Case Sensitive)", default: false },
      },
    },
    defaultConfig: {
      prompt: "Kompleksitas waktu pencarian Binary Search pada array terurut adalah O(___).",
      blanks: ["log n"],
      caseSensitive: false,
    },
  },
  {
    id: "drag_drop",
    name: "Drag & Drop",
    description: "Memasangkan konsep dengan kategori atau definisi yang sesuai.",
    isActive: true,
    configSchema: {
      type: "object",
      required: ["instruction", "pairs"],
      properties: {
        instruction: { type: "string", title: "Instruksi Pencocokan", maxLength: 300 },
        pairs: {
          type: "array",
          title: "Pasangan Konsep & Target (JSON Array { item, target })",
          minItems: 2,
          items: {
            type: "object",
            required: ["item", "target"],
            properties: {
              item: { type: "string", title: "Item" },
              target: { type: "string", title: "Pasangan Benar" },
            },
          },
        },
      },
    },
    defaultConfig: {
      instruction: "Pasangkan struktur data berikut dengan sifat utamanya:",
      pairs: [
        { item: "Stack", target: "LIFO (Last In First Out)" },
        { item: "Queue", target: "FIFO (First In First Out)" },
        { item: "Array", target: "Akses Indeks Konstan O(1)" },
      ],
    },
  },
  {
    id: "pattern_painter",
    name: "Pattern Painter",
    description: "Mewarnai sel grid sesuai pola target untuk melatih pengenalan pola.",
    isActive: true,
    configSchema: {
      type: "object",
      required: ["gridSize", "palette", "targetGrid"],
      properties: {
        gridSize: { type: "integer", title: "Ukuran Grid (N x N)", minimum: 2, maximum: 6 },
        palette: { type: "array", title: "Palet Warna (Hex)", items: { type: "string" } },
        targetGrid: { type: "array", title: "Indeks Warna Target per Sel", items: { type: "integer" } },
      },
    },
    defaultConfig: {
      gridSize: 3,
      palette: ["#ffffff", "#277BC0", "#00BC7D"],
      targetGrid: [1, 0, 1, 0, 2, 0, 1, 0, 1],
    },
  },
  {
    id: "maze_runner",
    name: "Maze Runner",
    description: "Menyusun langkah navigasi dari titik awal ke tujuan dengan langkah optimal.",
    isActive: true,
    configSchema: {
      type: "object",
      required: ["grid", "start", "goal", "maxSteps"],
      properties: {
        grid: { type: "array", title: "Peta Grid (0 = jalan, 1 = dinding)" },
        start: { type: "array", title: "Koordinat Awal [baris, kolom]", items: { type: "integer" } },
        goal: { type: "array", title: "Koordinat Tujuan [baris, kolom]", items: { type: "integer" } },
        maxSteps: { type: "integer", title: "Batas Langkah Optimal", minimum: 1 },
      },
    },
    defaultConfig: {
      grid: [
        [0, 0, 1],
        [1, 0, 0],
        [0, 0, 0],
      ],
      start: [0, 0],
      goal: [2, 2],
      maxSteps: 5,
    },
  },
  {
    id: "code_debugger",
    name: "Code Debugger",
    description: "Menemukan dan memperbaiki baris kode yang mengandung bug logika/sintaks.",
    isActive: true,
    configSchema: {
      type: "object",
      required: ["language", "buggyCode", "bugLine", "fixedLine"],
      properties: {
        language: { type: "string", title: "Bahasa Pemrograman", default: "python" },
        buggyCode: { type: "string", title: "Kode Awal yang Mengandung Bug", maxLength: 2000 },
        bugLine: { type: "integer", title: "Nomor Baris yang Salah (1-based)", minimum: 1 },
        fixedLine: { type: "string", title: "Kunci Baris Perbaikan", maxLength: 300 },
      },
    },
    defaultConfig: {
      language: "python",
      buggyCode: "def is_even(n):\n  return n % 2 == 1",
      bugLine: 2,
      fixedLine: "  return n % 2 == 0",
    },
  },
];

export const MOCK_GAME_TEMPLATES: GameTemplateListItemDto[] = wrapV11Templates(RAW_GAME_TEMPLATES);

// ==========================================
// 2. ENGINE RUNTIME INTERAKTIF UNTUK 8 TEMPLATE
// ==========================================

export function getTemplatePreviewFiles(templateId: string | null): {
  html: string;
  css: string;
  js: string;
} {
  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Kabiru Interactive Game</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div id="app" class="shell"></div>
  <script src="script.js"></script>
</body>
</html>`;

  const css = `
:root {
  --kabiru-primary: #277BC0;
  --kabiru-bg: #FAFCFF;
  --kabiru-surface: #FFFFFF;
  --kabiru-text: #11181C;
  --kabiru-accent: #008559;
  --kabiru-bg-image: none;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 20px;
  font-family: 'Sora', system-ui, -apple-system, sans-serif;
  background-color: var(--kabiru-bg);
  background-image: var(--kabiru-bg-image);
  background-size: cover;
  background-position: center;
  color: var(--kabiru-text);
  min-height: 100vh;
}
.shell {
  max-width: 560px;
  margin: 0 auto;
  background: var(--kabiru-surface);
  border: 2px solid #E8E8E8;
  border-radius: 16px;
  padding: 22px;
  box-shadow: 0 4px 12px rgba(17,24,28,0.04);
}
.badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  background: #E9F2F9;
  color: var(--kabiru-primary);
  font-size: 11px;
  font-weight: 700;
  margin-bottom: 10px;
}
h2 {
  margin: 0 0 12px 0;
  font-size: 16px;
  line-height: 1.45;
  color: var(--kabiru-text);
}
.option-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 14px 0;
}
.option-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  text-align: left;
  padding: 11px 14px;
  border-radius: 10px;
  border: 2px solid #D1D3D8;
  background: var(--kabiru-surface);
  color: var(--kabiru-text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.12s ease;
}
.option-btn:hover { border-color: var(--kabiru-primary); }
.option-btn.selected { border-color: var(--kabiru-primary); background: #E9F2F9; color: #1C5788; }
.input-box, .code-box {
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  border: 2px solid #BABEC6;
  font-size: 13px;
  font-family: monospace;
  margin-top: 6px;
}
.code-pre {
  background: #11181C;
  color: #E6F8F2;
  padding: 12px;
  border-radius: 10px;
  font-size: 12px;
  overflow-x: auto;
  line-height: 1.5;
}
.grid-board {
  display: grid;
  gap: 6px;
  margin: 14px auto;
  width: fit-content;
}
.grid-cell {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  border: 2px solid #BABEC6;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 13px;
}
.btn-submit {
  margin-top: 14px;
  width: 100%;
  height: 42px;
  border-radius: 10px;
  border: none;
  background: var(--kabiru-primary);
  color: #FFFFFF;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}
.feedback {
  margin-top: 14px;
  padding: 12px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.5;
  font-weight: 600;
}
.feedback.ok { background: #E6F8F2; color: #008559; border: 1px solid #008559; }
.feedback.err { background: #FFEAEB; color: #B21F26; border: 1px solid #B21F26; }
`;

  const js = `
(function () {
  var TEMPLATE_ID = ${JSON.stringify(templateId ?? "multiple_choice")};
  var root = document.getElementById("app");
  var startedAtMs = Date.now();
  var bgmEl = null;
  var latestFullConfig = {};

  function applyMediaAssets(fullCfg) {
    var assets = (fullCfg && fullCfg.assets) || {};
    var bgUrl = assets.backgroundImage && assets.backgroundImage.url ? assets.backgroundImage.url : null;
    document.documentElement.style.setProperty("--kabiru-bg-image", bgUrl ? 'url("' + encodeURI(bgUrl) + '")' : "none");

    var bgmUrl = assets.bgmAudio && assets.bgmAudio.url ? assets.bgmAudio.url : null;
    if (bgmUrl) {
      if (!bgmEl || bgmEl.src !== bgmUrl) {
        if (bgmEl) bgmEl.pause();
        bgmEl = new Audio(bgmUrl);
        bgmEl.loop = true;
        bgmEl.volume = Number((fullCfg.gameplay && fullCfg.gameplay.bgmVolume) ?? 0.5);
        bgmEl.play().catch(function () {});
      }
    } else if (bgmEl) {
      bgmEl.pause();
      bgmEl = null;
    }
  }

  function playSfx(slot) {
    var assets = (latestFullConfig && latestFullConfig.assets) || {};
    var url = assets[slot] && assets[slot].url ? assets[slot].url : null;
    if (url) new Audio(url).play().catch(function () {});
  }

  function mountGame(fullConfig, maxScore) {
    latestFullConfig = fullConfig || {};
    applyMediaAssets(latestFullConfig);
    var cfg = (latestFullConfig && latestFullConfig.content) ? latestFullConfig.content : latestFullConfig;
    var limitScore = typeof maxScore === "number" ? maxScore : 100;
    root.innerHTML = "";

    var badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "Template: " + TEMPLATE_ID + " • Max Skor: " + limitScore;
    root.appendChild(badge);

    var title = document.createElement("h2");
    title.textContent = cfg.question || cfg.instruction || cfg.prompt || "Tantangan Interaktif Kabiru";
    root.appendChild(title);

    var feedback = document.createElement("div");

    if (TEMPLATE_ID === "multiple_choice") {
      var opts = Array.isArray(cfg.options) ? cfg.options : ["O(1)", "O(n)"];
      var selected = -1;
      var list = document.createElement("div");
      list.className = "option-list";

      opts.forEach(function (optText, idx) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "option-btn";
        b.textContent = String.fromCharCode(65 + idx) + ". " + String(optText);
        b.onclick = function () {
          selected = idx;
          Array.from(list.children).forEach(function (c, i) {
            c.className = i === idx ? "option-btn selected" : "option-btn";
          });
        };
        list.appendChild(b);
      });
      root.appendChild(list);

      var submit = document.createElement("button");
      submit.className = "btn-submit";
      submit.textContent = "Periksa Jawaban";
      submit.onclick = async function () {
        if (selected < 0) return;
        var isRight = selected === Number(cfg.answerIndex || 0);
        playSfx(isRight ? "correctSfx" : "wrongSfx");
        var durationSeconds = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
        var res = window.Kabiru
          ? await window.Kabiru.complete({
              rawScore: isRight ? 3 : 0,
              rawMax: 3,
              unit: "stars",
              durationSeconds: durationSeconds,
              answers: { selectedIndex: selected }
            })
          : { finalScore: isRight ? limitScore : 0 };
        feedback.className = isRight ? "feedback ok" : "feedback err";
        feedback.textContent =
          (isRight ? "Benar! Skor Akhir: " + res.finalScore + ". " : "Kurang tepat. ") + (cfg.explanation || "");
        root.appendChild(feedback);
      };
      root.appendChild(submit);
      return;
    }

    if (TEMPLATE_ID === "sorting") {
      var targetItems = Array.isArray(cfg.items) ? cfg.items.slice() : ["Langkah 1", "Langkah 2"];
      var currentItems = targetItems.slice().reverse();
      var listEl = document.createElement("div");
      listEl.className = "option-list";

      function renderSortList() {
        listEl.innerHTML = "";
        currentItems.forEach(function (item, idx) {
          var row = document.createElement("div");
          row.className = "option-btn";
          var label = document.createElement("span");
          label.textContent = (idx + 1) + ". " + String(item);
          var upBtn = document.createElement("button");
          upBtn.type = "button";
          upBtn.textContent = "↑ Geser Naik";
          upBtn.style.cssText = "border:1px solid #277BC0;background:#E9F2F9;color:#277BC0;border-radius:6px;padding:4px 8px;cursor:pointer;font-size:11px;font-weight:700;";
          upBtn.disabled = idx === 0;
          upBtn.onclick = function () {
            var tmp = currentItems[idx - 1];
            currentItems[idx - 1] = currentItems[idx];
            currentItems[idx] = tmp;
            renderSortList();
          };
          row.appendChild(label);
          row.appendChild(upBtn);
          listEl.appendChild(row);
        });
      }
      renderSortList();
      root.appendChild(listEl);

      var btnSort = document.createElement("button");
      btnSort.className = "btn-submit";
      btnSort.textContent = "Periksa Urutan";
      btnSort.onclick = async function () {
        var matches = 0;
        targetItems.forEach(function (t, i) {
          if (currentItems[i] === t) matches++;
        });
        playSfx(matches === targetItems.length ? "correctSfx" : "wrongSfx");
        var durationSeconds = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
        var res = window.Kabiru
          ? await window.Kabiru.complete({
              rawScore: matches,
              rawMax: Math.max(targetItems.length, 1),
              unit: "stars",
              durationSeconds: durationSeconds,
              answers: { orderedItems: currentItems }
            })
          : { finalScore: Math.round((matches / Math.max(targetItems.length, 1)) * limitScore) };
        feedback.className = matches === targetItems.length ? "feedback ok" : "feedback err";
        feedback.textContent = "Cocok " + matches + "/" + targetItems.length + " posisi. Skor Akhir: " + res.finalScore;
        root.appendChild(feedback);
      };
      root.appendChild(btnSort);
      return;
    }

    if (TEMPLATE_ID === "checkbox") {
      var cOpts = Array.isArray(cfg.options) ? cfg.options : ["Opsi 1", "Opsi 2"];
      var correctSet = new Set(Array.isArray(cfg.correctIndices) ? cfg.correctIndices.map(Number) : [0]);
      var chosen = new Set();
      var cList = document.createElement("div");
      cList.className = "option-list";

      cOpts.forEach(function (txt, idx) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "option-btn";
        btn.textContent = "[ ] " + String(txt);
        btn.onclick = function () {
          if (chosen.has(idx)) chosen.delete(idx);
          else chosen.add(idx);
          btn.className = chosen.has(idx) ? "option-btn selected" : "option-btn";
          btn.textContent = (chosen.has(idx) ? "[✓] " : "[ ] ") + String(txt);
        };
        cList.appendChild(btn);
      });
      root.appendChild(cList);

      var cSubmit = document.createElement("button");
      cSubmit.className = "btn-submit";
      cSubmit.textContent = "Periksa Pilihan";
      cSubmit.onclick = async function () {
        var hits = 0;
        chosen.forEach(function (v) { if (correctSet.has(v)) hits++; else hits--; });
        var clampedHits = Math.max(0, hits);
        var totalMax = Math.max(correctSet.size, 1);
        playSfx(clampedHits === totalMax ? "correctSfx" : "wrongSfx");
        var res = window.Kabiru
          ? await window.Kabiru.complete({
              rawScore: clampedHits,
              rawMax: totalMax,
              unit: "stars",
              durationSeconds: Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)),
              answers: { selectedIndices: Array.from(chosen) }
            })
          : { finalScore: Math.round((clampedHits / totalMax) * limitScore) };
        feedback.className = clampedHits === totalMax ? "feedback ok" : "feedback err";
        feedback.textContent = "Skor Akhir Anda: " + res.finalScore + " / " + limitScore;
        root.appendChild(feedback);
      };
      root.appendChild(cSubmit);
      return;
    }

    if (TEMPLATE_ID === "fill_blank" || TEMPLATE_ID === "code_debugger") {
      if (cfg.buggyCode) {
        var pre = document.createElement("pre");
        pre.className = "code-pre";
        pre.textContent = String(cfg.buggyCode);
        root.appendChild(pre);
      }
      var inp = document.createElement("input");
      inp.className = "input-box";
      inp.placeholder = TEMPLATE_ID === "code_debugger" ? "Tulis perbaikan baris ke-" + (cfg.bugLine || 1) : "Ketik jawaban isian...";
      root.appendChild(inp);

      var fBtn = document.createElement("button");
      fBtn.className = "btn-submit";
      fBtn.textContent = "Periksa Jawaban";
      fBtn.onclick = async function () {
        var expected = TEMPLATE_ID === "code_debugger"
          ? String(cfg.fixedLine || "").trim()
          : String((cfg.blanks && cfg.blanks[0]) || "").trim();
        var actual = inp.value.trim();
        var ok = cfg.caseSensitive ? actual === expected : actual.toLowerCase() === expected.toLowerCase();
        playSfx(ok ? "correctSfx" : "wrongSfx");
        var res = window.Kabiru
          ? await window.Kabiru.complete({
              rawScore: ok ? 3 : 0,
              rawMax: 3,
              unit: "stars",
              durationSeconds: Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)),
              answers: { answer: actual }
            })
          : { finalScore: ok ? limitScore : 0 };
        feedback.className = ok ? "feedback ok" : "feedback err";
        feedback.textContent = ok ? "Tepat sekali! Skor Akhir: " + res.finalScore : "Belum tepat. Kunci yang diharapkan: " + expected;
        root.appendChild(feedback);
      };
      root.appendChild(fBtn);
      return;
    }

    // Fallback interaktif untuk drag_drop, pattern_painter, maze_runner
    var info = document.createElement("pre");
    info.className = "code-pre";
    info.textContent = JSON.stringify(cfg, null, 2);
    root.appendChild(info);

    var doneBtn = document.createElement("button");
    doneBtn.className = "btn-submit";
    doneBtn.textContent = "Simulasikan Selesai & Kirim Skor (" + limitScore + ")";
    doneBtn.onclick = async function () {
      playSfx("correctSfx");
      var res = window.Kabiru
        ? await window.Kabiru.complete({
            rawScore: 3,
            rawMax: 3,
            unit: "stars",
            durationSeconds: Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)),
            answers: {}
          })
        : { finalScore: limitScore };
      feedback.className = "feedback ok";
      feedback.textContent = "Hasil kabiru:result diterima! Skor Akhir: " + res.finalScore;
      root.appendChild(feedback);
    };
    root.appendChild(doneBtn);
  }

  if (window.Kabiru && typeof window.Kabiru.onInit === "function") {
    window.Kabiru.onInit(function (payload) {
      mountGame(payload.config, payload.maxScore);
    });
    if (typeof window.Kabiru.onConfigUpdate === "function") {
      window.Kabiru.onConfigUpdate(function (payload) {
        mountGame(payload.config, payload.maxScore);
      });
    }
  } else {
    mountGame(window.__KABIRU_INITIAL_CONFIG__ || {}, 100);
  }
})();
`;

  return { html, css, js };
}

// ==========================================
// 3. MOCK MODULES & VERSIONS (SINKRON DENGAN SEED BACKEND)
// ==========================================

export const MOCK_GAME_MODULES: GameModuleListItemDto[] = [
  {
    id: "11111111-1111-4111-8111-111111111701",
    slug: "kuis-akses-array-sma",
    name: "Kuis Interaktif Akses Array",
    description: "Modul kuis pilihan ganda untuk menguji pemahaman kompleksitas akses indeks array pada Materi 1 SMA.",
    source: "template",
    templateId: "multiple_choice",
    templateName: "Multiple Choice",
    status: "active",
    createdBy: "00000000-0000-4000-8000-000000000001",
    latestVersionId: "11111111-1111-4111-8111-111111111702",
    latestVersion: "1.0.0",
    latestVersionStatus: "published",
    publishedVersionId: "11111111-1111-4111-8111-111111111702",
    createdAt: "2026-11-10T08:00:00.000Z",
    updatedAt: "2026-11-15T09:30:00.000Z",
  },
  {
    id: "11111111-1111-4111-8111-111111111703",
    slug: "sorting-langkah-bubble-sort",
    name: "Simulasi Urutan Langkah Bubble Sort",
    description: "Latihan menyusun tahapan pertukaran elemen bersebelahan pada algoritma Bubble Sort.",
    source: "template",
    templateId: "sorting",
    templateName: "Sorting",
    status: "active",
    createdBy: "00000000-0000-4000-8000-000000000001",
    latestVersionId: "11111111-1111-4111-8111-111111111704",
    latestVersion: "1.0.0",
    latestVersionStatus: "published",
    publishedVersionId: "11111111-1111-4111-8111-111111111704",
    createdAt: "2026-11-12T10:15:00.000Z",
    updatedAt: "2026-11-16T11:20:00.000Z",
  },
  {
    id: "11111111-1111-4111-8111-111111111705",
    slug: "visualisasi-binary-search-custom",
    name: "Visualisasi Pointer Binary Search (Custom)",
    description: "Mini-game custom HTML/CSS/JS untuk menemukan elemen target dengan membagi rentang array menjadi dua.",
    source: "custom",
    templateId: null,
    templateName: null,
    status: "draft",
    createdBy: "00000000-0000-4000-8000-000000000003",
    latestVersionId: "11111111-1111-4111-8111-111111111706",
    latestVersion: "1.0.0",
    latestVersionStatus: "draft",
    publishedVersionId: null,
    createdAt: "2026-11-18T14:00:00.000Z",
    updatedAt: "2026-11-20T16:45:00.000Z",
  },
];

export const MOCK_MODULE_DETAILS: Record<string, GameModuleDetailDto> = {
  "11111111-1111-4111-8111-111111111701": {
    id: "11111111-1111-4111-8111-111111111701",
    slug: "kuis-akses-array-sma",
    name: "Kuis Interaktif Akses Array",
    description: "Modul kuis pilihan ganda untuk menguji pemahaman kompleksitas akses indeks array pada Materi 1 SMA.",
    source: "template",
    templateId: "multiple_choice",
    templateName: "Multiple Choice",
    status: "active",
    createdBy: "00000000-0000-4000-8000-000000000001",
    createdAt: "2026-11-10T08:00:00.000Z",
    updatedAt: "2026-11-15T09:30:00.000Z",
    versions: [
      {
        id: "11111111-1111-4111-8111-111111111702",
        version: "1.0.0",
        status: "published",
        publishedAt: "2026-11-15T09:30:00.000Z",
        publishedBy: "00000000-0000-4000-8000-000000000001",
        createdAt: "2026-11-10T08:00:00.000Z",
      },
    ],
  },
  "11111111-1111-4111-8111-111111111703": {
    id: "11111111-1111-4111-8111-111111111703",
    slug: "sorting-langkah-bubble-sort",
    name: "Simulasi Urutan Langkah Bubble Sort",
    description: "Latihan menyusun tahapan pertukaran elemen bersebelahan pada algoritma Bubble Sort.",
    source: "template",
    templateId: "sorting",
    templateName: "Sorting",
    status: "active",
    createdBy: "00000000-0000-4000-8000-000000000001",
    createdAt: "2026-11-12T10:15:00.000Z",
    updatedAt: "2026-11-16T11:20:00.000Z",
    versions: [
      {
        id: "11111111-1111-4111-8111-111111111704",
        version: "1.0.0",
        status: "published",
        publishedAt: "2026-11-16T11:20:00.000Z",
        publishedBy: "00000000-0000-4000-8000-000000000001",
        createdAt: "2026-11-12T10:15:00.000Z",
      },
    ],
  },
  "11111111-1111-4111-8111-111111111705": {
    id: "11111111-1111-4111-8111-111111111705",
    slug: "visualisasi-binary-search-custom",
    name: "Visualisasi Pointer Binary Search (Custom)",
    description: "Mini-game custom HTML/CSS/JS untuk menemukan elemen target dengan membagi rentang array menjadi dua.",
    source: "custom",
    templateId: null,
    templateName: null,
    status: "draft",
    createdBy: "00000000-0000-4000-8000-000000000003",
    createdAt: "2026-11-18T14:00:00.000Z",
    updatedAt: "2026-11-20T16:45:00.000Z",
    versions: [
      {
        id: "11111111-1111-4111-8111-111111111706",
        version: "1.0.0",
        status: "draft",
        publishedAt: null,
        publishedBy: null,
        createdAt: "2026-11-18T14:00:00.000Z",
      },
    ],
  },
};

export const DEFAULT_CUSTOM_STARTER_FILES = {
  html: `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Custom Game Module Kabiru</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="custom-card">
    <span class="tag">Custom Sandbox Runtime</span>
    <h1 id="title">Simulasi Pointer Binary Search</h1>
    <p id="desc">Klik elemen tengah (mid) untuk mencari angka target <strong>42</strong> dalam 1 langkah!</p>
    <div id="array-box" class="array-row"></div>
    <p id="status-msg" class="status"></p>
  </main>
  <script src="script.js"></script>
</body>
</html>`,
  css: `body {
  margin: 0;
  padding: 20px;
  font-family: system-ui, sans-serif;
  background: #FAFCFF;
  color: #11181C;
}
.custom-card {
  max-width: 520px;
  margin: 0 auto;
  background: #FFFFFF;
  border: 2px solid #E8E8E8;
  border-radius: 16px;
  padding: 22px;
}
.tag {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  background: #E9F2F9;
  color: #277BC0;
  font-size: 11px;
  font-weight: 700;
}
h1 { font-size: 18px; margin: 10px 0 6px; }
p { font-size: 13px; color: #606876; line-height: 1.5; }
.array-row {
  display: flex;
  gap: 8px;
  margin: 16px 0;
  flex-wrap: wrap;
}
.cell-btn {
  flex: 1;
  min-width: 54px;
  height: 52px;
  border-radius: 10px;
  border: 3px solid #2370AF;
  background: #277BC0;
  color: #FFFFFF;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 5px 0 #2370AF;
}
.cell-btn:active { transform: translateY(2px); box-shadow: 0 2px 0 #2370AF; }
.status { font-weight: 700; color: #008559; }`,
  js: `(function () {
  var numbers = [12, 25, 42, 68, 91];
  var target = 42;
  var maxScore = 100;
  var box = document.getElementById("array-box");
  var statusEl = document.getElementById("status-msg");

  function initGame(payload) {
    if (payload && typeof payload.maxScore === "number") {
      maxScore = payload.maxScore;
    }
    box.innerHTML = "";
    numbers.forEach(function (num, idx) {
      var btn = document.createElement("button");
      btn.className = "cell-btn";
      btn.textContent = "[" + idx + "] " + num;
      btn.onclick = function () {
        if (num === target) {
          statusEl.textContent = "Target 42 ditemukan pada indeks ke-2 (mid)! Skor +" + maxScore;
          statusEl.style.color = "#008559";
          if (window.Kabiru) {
            window.Kabiru.submitScore(maxScore);
            window.Kabiru.complete();
          }
        } else {
          statusEl.textContent = "Bukan indeks mid yang tepat, coba lagi!";
          statusEl.style.color = "#B21F26";
        }
      };
      box.appendChild(btn);
    });
  }

  if (window.Kabiru) {
    window.Kabiru.onInit(initGame);
  } else {
    initGame({ maxScore: 100 });
  }
})();`,
};

export function getMockVersionDetail(versionId: string): GameModuleVersionDetailDto {
  if (versionId === "11111111-1111-4111-8111-111111111704") {
    const tplFiles = getTemplatePreviewFiles("sorting");
    return {
      id: "11111111-1111-4111-8111-111111111704",
      gameModuleId: "11111111-1111-4111-8111-111111111703",
      moduleSlug: "sorting-langkah-bubble-sort",
      moduleName: "Simulasi Urutan Langkah Bubble Sort",
      source: "template",
      templateId: "sorting",
      version: "1.0.0",
      status: "published",
      config: {
        instruction: "Urutkan langkah algoritma Bubble Sort berikut secara benar:",
        items: [
          "Bandingkan dua elemen yang bersebelahan",
          "Tukar posisi jika elemen kiri lebih besar dari elemen kanan",
          "Geser ke pasangan elemen berikutnya hingga ujung array",
          "Ulangi iterasi sampai tidak ada lagi pertukaran",
        ],
      },
      manifest: {
        schema_version: 1,
        name: "Simulasi Urutan Langkah Bubble Sort",
        slug: "sorting-langkah-bubble-sort",
        version: "1.0.0",
        source: "template",
        template_id: "sorting",
        entry: { html: "index.html", css: "style.css", js: "script.js" },
        max_score: 100,
      },
      checksumSha256: "8f91e3a1c20b9f4e71c44b9122e31d98c72a11b2039481726354819203948172",
      storagePrefix: "games/sorting-langkah-bubble-sort/1.0.0",
      publishedAt: "2026-11-16T11:20:00.000Z",
      publishedBy: "00000000-0000-4000-8000-000000000001",
      createdAt: "2026-11-12T10:15:00.000Z",
      files: [
        {
          id: "file-sort-1",
          assetId: "asset-sort-1",
          relativePath: "index.html",
          isEntrypoint: true,
          mimeType: "text/html",
          sizeBytes: tplFiles.html.length,
          sha256: "sha-html",
          storagePath: "games/sorting-langkah-bubble-sort/1.0.0/index.html",
          content: tplFiles.html,
        },
        {
          id: "file-sort-2",
          assetId: "asset-sort-2",
          relativePath: "style.css",
          isEntrypoint: false,
          mimeType: "text/css",
          sizeBytes: tplFiles.css.length,
          sha256: "sha-css",
          storagePath: "games/sorting-langkah-bubble-sort/1.0.0/style.css",
          content: tplFiles.css,
        },
        {
          id: "file-sort-3",
          assetId: "asset-sort-3",
          relativePath: "script.js",
          isEntrypoint: false,
          mimeType: "application/javascript",
          sizeBytes: tplFiles.js.length,
          sha256: "sha-js",
          storagePath: "games/sorting-langkah-bubble-sort/1.0.0/script.js",
          content: tplFiles.js,
        },
      ],
    };
  }

  if (versionId === "11111111-1111-4111-8111-111111111706") {
    return {
      id: "11111111-1111-4111-8111-111111111706",
      gameModuleId: "11111111-1111-4111-8111-111111111705",
      moduleSlug: "visualisasi-binary-search-custom",
      moduleName: "Visualisasi Pointer Binary Search (Custom)",
      source: "custom",
      templateId: null,
      version: "1.0.0",
      status: "draft",
      config: { targetNumber: 42 },
      manifest: {
        schema_version: 1,
        name: "Visualisasi Pointer Binary Search (Custom)",
        slug: "visualisasi-binary-search-custom",
        version: "1.0.0",
        source: "custom",
        template_id: null,
        entry: { html: "index.html", css: "style.css", js: "script.js" },
        max_score: 100,
      },
      checksumSha256: null,
      storagePrefix: "games/visualisasi-binary-search-custom/1.0.0",
      publishedAt: null,
      publishedBy: null,
      createdAt: "2026-11-18T14:00:00.000Z",
      files: [
        {
          id: "file-cust-1",
          assetId: "asset-cust-1",
          relativePath: "index.html",
          isEntrypoint: true,
          mimeType: "text/html",
          sizeBytes: DEFAULT_CUSTOM_STARTER_FILES.html.length,
          sha256: "sha-c-html",
          storagePath: "games/visualisasi-binary-search-custom/1.0.0/index.html",
          content: DEFAULT_CUSTOM_STARTER_FILES.html,
        },
        {
          id: "file-cust-2",
          assetId: "asset-cust-2",
          relativePath: "style.css",
          isEntrypoint: false,
          mimeType: "text/css",
          sizeBytes: DEFAULT_CUSTOM_STARTER_FILES.css.length,
          sha256: "sha-c-css",
          storagePath: "games/visualisasi-binary-search-custom/1.0.0/style.css",
          content: DEFAULT_CUSTOM_STARTER_FILES.css,
        },
        {
          id: "file-cust-3",
          assetId: "asset-cust-3",
          relativePath: "script.js",
          isEntrypoint: false,
          mimeType: "application/javascript",
          sizeBytes: DEFAULT_CUSTOM_STARTER_FILES.js.length,
          sha256: "sha-c-js",
          storagePath: "games/visualisasi-binary-search-custom/1.0.0/script.js",
          content: DEFAULT_CUSTOM_STARTER_FILES.js,
        },
      ],
    };
  }

  // Default: 11111111-1111-4111-8111-111111111702 (Kuis Interaktif Akses Array - Multiple Choice)
  const mcFiles = getTemplatePreviewFiles("multiple_choice");
  return {
    id: versionId,
    gameModuleId: "11111111-1111-4111-8111-111111111701",
    moduleSlug: "kuis-akses-array-sma",
    moduleName: "Kuis Interaktif Akses Array",
    source: "template",
    templateId: "multiple_choice",
    version: "1.0.0",
    status: "published",
    config: {
      question: "Berapakah kompleksitas waktu mengakses elemen array langsung melalui indeks ke-i?",
      options: ["O(1)", "O(n)", "O(log n)", "O(n^2)"],
      answerIndex: 0,
      explanation: "Akses langsung ke indeks array menggunakan perhitungan offset memori konstan O(1).",
    },
    manifest: {
      schema_version: 1,
      name: "Kuis Interaktif Akses Array",
      slug: "kuis-akses-array-sma",
      version: "1.0.0",
      source: "template",
      template_id: "multiple_choice",
      entry: { html: "index.html", css: "style.css", js: "script.js" },
      max_score: 100,
    },
    checksumSha256: "3b7a98f22c9a114f0e819a772819283746519283746591827364519283746512",
    storagePrefix: "games/kuis-akses-array-sma/1.0.0",
    publishedAt: "2026-11-15T09:30:00.000Z",
    publishedBy: "00000000-0000-4000-8000-000000000001",
    createdAt: "2026-11-10T08:00:00.000Z",
    files: [
      {
        id: "file-mc-1",
        assetId: "asset-mc-1",
        relativePath: "index.html",
        isEntrypoint: true,
        mimeType: "text/html",
        sizeBytes: mcFiles.html.length,
        sha256: "sha-mc-html",
        storagePath: "games/kuis-akses-array-sma/1.0.0/index.html",
        content: mcFiles.html,
      },
      {
        id: "file-mc-2",
        assetId: "asset-mc-2",
        relativePath: "style.css",
        isEntrypoint: false,
        mimeType: "text/css",
        sizeBytes: mcFiles.css.length,
        sha256: "sha-mc-css",
        storagePath: "games/kuis-akses-array-sma/1.0.0/style.css",
        content: mcFiles.css,
      },
      {
        id: "file-mc-3",
        assetId: "asset-mc-3",
        relativePath: "script.js",
        isEntrypoint: false,
        mimeType: "application/javascript",
        sizeBytes: mcFiles.js.length,
        sha256: "sha-mc-js",
        storagePath: "games/kuis-akses-array-sma/1.0.0/script.js",
        content: mcFiles.js,
      },
    ],
  };
}

// ==========================================
// 4. MOCK KURIKULUM SMA, QUIZ, PRACTICE, & SIDE QUEST (SINKRON SEED.TS)
// ==========================================

export const MOCK_SUBJECTS: SubjectItemDto[] = [
  {
    id: "11111111-1111-4111-8111-111111111102",
    educationLevelId: "11111111-1111-4111-8111-111111111003",
    educationLevelCode: "SMA",
    name: "Informatika",
    publishedTopicCount: 1,
  },
];

export const MOCK_TOPICS: TopicItemDto[] = [
  {
    id: "11111111-1111-4111-8111-111111111201",
    subjectId: "11111111-1111-4111-8111-111111111102",
    subjectName: "Informatika",
    number: 1,
    title: "Struktur Data & Algoritma Dasar",
    description: "Fondasi struktur data array, pencarian, dan pengurutan untuk jenjang SMA.",
    coverAsset: null,
    status: "published",
    publishedMaterialCount: 2,
  },
  {
    id: "11111111-1111-4111-8111-111111111202",
    subjectId: "11111111-1111-4111-8111-111111111102",
    subjectName: "Informatika",
    number: 2,
    title: "Graf & Pemrograman Dinamis (Draft)",
    description: "Materi lanjutan yang masih disusun oleh guru.",
    coverAsset: null,
    status: "draft",
    publishedMaterialCount: 0,
  },
];

export const MOCK_MATERIALS: MaterialListItemDto[] = [
  {
    id: "11111111-1111-4111-8111-111111111301",
    topicId: "11111111-1111-4111-8111-111111111201",
    number: 1,
    title: "Pengenalan Array & Kompleksitas Waktu",
    description: "Memahami indeks memori dan notasi Big-O dasar.",
    learningOutcome: "Siswa mampu membedakan akses O(1) dan pencarian linear O(n).",
    summary: "Array menyimpan elemen bertipe sama secara berurutan.",
    coverAsset: null,
    status: "published",
    publishedTestCount: 1,
    updatedAt: "2026-11-15T10:00:00.000Z",
  },
  {
    id: "11111111-1111-4111-8111-111111111302",
    topicId: "11111111-1111-4111-8111-111111111201",
    number: 2,
    title: "Pencarian Linear vs Binary Search",
    description: "Membandingkan efisiensi pencarian pada data acak dan terurut.",
    learningOutcome: "Siswa mampu memilih algoritma pencarian yang tepat sesuai kondisi data.",
    summary: "Binary search membutuhkan data terurut dengan kompleksitas O(log n).",
    coverAsset: null,
    status: "published",
    publishedTestCount: 0,
    updatedAt: "2026-11-15T11:00:00.000Z",
  },
  {
    id: "11111111-1111-4111-8111-111111111303",
    topicId: "11111111-1111-4111-8111-111111111201",
    number: 3,
    title: "Pengantar Stack & Queue (Draft)",
    description: "Materi LIFO dan FIFO yang sedang disusun.",
    learningOutcome: "Siswa memahami perbedaan antrean dan tumpukan.",
    summary: "Stack bersifat LIFO, sedangkan Queue bersifat FIFO.",
    coverAsset: null,
    status: "draft",
    publishedTestCount: 0,
    updatedAt: "2026-11-16T08:00:00.000Z",
  },
];

export const MOCK_MATERIAL_AUTHORING: Record<string, MaterialAuthoringDetailDto> = {
  "11111111-1111-4111-8111-111111111301": {
    id: "11111111-1111-4111-8111-111111111301",
    topicId: "11111111-1111-4111-8111-111111111201",
    number: 1,
    title: "Pengenalan Array & Kompleksitas Waktu",
    description: "Memahami indeks memori dan notasi Big-O dasar.",
    learningOutcome: "Siswa mampu membedakan akses O(1) dan pencarian linear O(n).",
    content:
      "# Pengenalan Array\n\nArray adalah struktur data yang menyimpan sekumpulan elemen bertipe sama secara kontigu di memori.\n\n- **Akses Indeks (`arr[i]`):** `O(1)` karena alamat memori dihitung langsung.\n- **Pencarian Linear:** `O(n)` karena memeriksa elemen satu per satu.",
    summary: "Array menyimpan elemen bertipe sama secara berurutan.",
    coverAsset: null,
    status: "published",
    createdBy: "00000000-0000-4000-8000-000000000001",
    createdAt: "2026-11-10T08:00:00.000Z",
    updatedAt: "2026-11-15T10:00:00.000Z",
    tests: [
      {
        id: "11111111-1111-4111-8111-111111111401",
        number: 1,
        title: "Kompleksitas Akses Indeks Array",
        questionType: "multiple_choice",
        prompt: "Berapakah kompleksitas waktu mengakses elemen array langsung melalui indeks ke-i?",
        points: 10,
        difficulty: "easy",
        bloomLevel: "understand",
        maxAttempts: 3,
        gameModuleVersionId: "11111111-1111-4111-8111-111111111702",
        payload: {
          options: [
            { id: "opt-a", text: "O(1)" },
            { id: "opt-b", text: "O(n)" },
          ],
        },
        answerKey: { correctOptionId: "opt-a" },
        status: "published",
        testCases: [
          {
            id: "11111111-1111-4111-8111-111111111501",
            input: "arr = [10, 20, 30], idx = 1",
            expectedOutput: "20",
            weight: 1,
            isHidden: false,
          },
          {
            id: "11111111-1111-4111-8111-111111111502",
            input: "arr = [99, 88, 77], idx = 2",
            expectedOutput: "77",
            weight: 2,
            isHidden: true,
          },
        ],
      },
      {
        id: "11111111-1111-4111-8111-111111111402",
        number: 2,
        title: "Soal Rotasi Array (Draft Guru)",
        questionType: "fill_blank",
        prompt: "Lengkapi indeks elemen terakhir setelah rotasi ke kanan sebanyak k langkah.",
        points: 20,
        difficulty: "medium",
        bloomLevel: "apply",
        maxAttempts: 3,
        gameModuleVersionId: null,
        payload: { template: "(i + ___) % n" },
        answerKey: { blanks: ["k"] },
        status: "draft",
        testCases: [],
      },
    ],
  },
};

export const MOCK_PRACTICES: PracticeCaseStudyItemDto[] = [
  {
    id: "11111111-1111-4111-8111-111111111401",
    materialId: "11111111-1111-4111-8111-111111111301",
    number: 1,
    title: "Kompleksitas Akses Indeks Array",
    questionType: "multiple_choice",
    prompt: "Berapakah kompleksitas waktu mengakses elemen array langsung melalui indeks ke-i?",
    points: 10,
    difficulty: "easy",
    bloomLevel: "understand",
    maxAttempts: 3,
    gameModuleVersionId: "11111111-1111-4111-8111-111111111702",
    gameModule: {
      versionId: "11111111-1111-4111-8111-111111111702",
      gameModuleId: "11111111-1111-4111-8111-111111111701",
      moduleSlug: "kuis-akses-array-sma",
      moduleName: "Kuis Interaktif Akses Array",
      source: "template",
      templateId: "multiple_choice",
      version: "1.0.0",
      maxScore: 100,
      config: {
        question: "Berapakah kompleksitas waktu mengakses elemen array langsung melalui indeks ke-i?",
        options: ["O(1)", "O(n)", "O(log n)", "O(n^2)"],
        answerIndex: 0,
        explanation: "Akses langsung ke indeks array menggunakan perhitungan offset memori konstan O(1).",
      },
    },
    payload: {
      options: [
        { id: "opt-a", text: "O(1)" },
        { id: "opt-b", text: "O(n)" },
      ],
    },
    sampleTestCases: [
      {
        id: "11111111-1111-4111-8111-111111111501",
        input: "arr = [10, 20, 30], idx = 1",
        expectedOutput: "20",
      },
    ],
    availableHints: [
      { id: "11111111-1111-4111-8111-111111111601", level: 1, type: "pseudocode" },
      { id: "11111111-1111-4111-8111-111111111602", level: 2, type: "cloze_code" },
      { id: "11111111-1111-4111-8111-111111111603", level: 3, type: "full_code" },
    ],
  },
];

export const MOCK_QUIZZES: QuizItemDto[] = [
  {
    id: "11111111-1111-4111-8111-111111111401",
    materialId: "11111111-1111-4111-8111-111111111301",
    number: 1,
    title: "Kompleksitas Akses Indeks Array",
    questionType: "multiple_choice",
    prompt: "Berapakah kompleksitas waktu mengakses elemen array langsung melalui indeks ke-i?",
    points: 10,
    difficulty: "easy",
    bloomLevel: "understand",
    maxAttempts: 3,
    gameModuleVersionId: "11111111-1111-4111-8111-111111111702",
    gameModule: {
      versionId: "11111111-1111-4111-8111-111111111702",
      gameModuleId: "11111111-1111-4111-8111-111111111701",
      moduleSlug: "kuis-akses-array-sma",
      moduleName: "Kuis Interaktif Akses Array",
      source: "template",
      templateId: "multiple_choice",
      version: "1.0.0",
      maxScore: 100,
      config: {
        question: "Berapakah kompleksitas waktu mengakses elemen array langsung melalui indeks ke-i?",
        options: ["O(1)", "O(n)", "O(log n)", "O(n^2)"],
        answerIndex: 0,
        explanation: "Akses langsung ke indeks array menggunakan perhitungan offset memori konstan O(1).",
      },
    },
    payload: {
      options: [
        { id: "opt-a", text: "O(1)" },
        { id: "opt-b", text: "O(n)" },
      ],
    },
  },
];

export const MOCK_BADGES: BadgeCatalogItemDto[] = [
  {
    id: "11111111-1111-4111-8111-111111111801",
    code: "STREAK_WARRIOR_3",
    name: "Pejuang Konsisten",
    description: "Berhasil mempertahankan streak belajar 3 hari berturut-turut (Baca Materi, Practice, atau Quiz).",
    criteria: { streakDays: 3 },
    targetValue: 3,
    iconAsset: null,
  },
  {
    id: "11111111-1111-4111-8111-111111111802",
    code: "MASTER_ARRAY_SMA",
    name: "Master Struktur Data Dasar",
    description: "Menyelesaikan seluruh Materi, Practice Studi Kasus, dan Quiz pada topik Struktur Data & Algoritma Dasar.",
    criteria: { topicNumber: 1 },
    targetValue: 1,
    iconAsset: null,
  },
];

export const MOCK_CHALLENGES: ChallengeCatalogItemDto[] = [
  {
    id: "11111111-1111-4111-8111-111111111901",
    code: "SMA_DAILY_STREAK",
    type: "streak",
    educationLevelCode: "SMA",
    title: "Tantangan Konsistensi Belajar Harian",
    description: "Pertahankan streak dengan membaca materi, mengerjakan practice studi kasus, atau menyelesaikan quiz.",
    period: "weekly",
    gameModuleVersionId: null,
    maxScore: null,
    isActive: true,
    tiers: [
      {
        id: "tier-streak-bronze",
        tier: "bronze",
        threshold: 3,
        rewardExp: 50,
        badge: MOCK_BADGES[0],
      },
      {
        id: "tier-streak-silver",
        tier: "silver",
        threshold: 7,
        rewardExp: 150,
        badge: null,
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111902",
    code: "SMA_TOPIC_1_COMPLETION",
    type: "topic_completion",
    educationLevelCode: "SMA",
    title: "Tamatkan Topik Struktur Data & Algoritma Dasar",
    description: "Selesaikan seluruh materi, practice studi kasus, dan quiz pada Topik 1 SMA.",
    period: "permanent",
    gameModuleVersionId: "11111111-1111-4111-8111-111111111702",
    maxScore: 100,
    isActive: true,
    tiers: [
      {
        id: "tier-topic-gold",
        tier: "gold",
        threshold: 1,
        rewardExp: 200,
        badge: MOCK_BADGES[1],
      },
    ],
  },
];
