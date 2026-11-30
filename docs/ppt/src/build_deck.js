// OVERTURE deck generator — node build_deck.js content.json out.pptx
// Shared structured-deck generator for the three concept decks (A/B/C).
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const React = require("react");
const RDS = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const SKILL = "C:/Users/User/.claude/skills/synced/fd76438d-7f93-4c5d-a721-300605525043_56b9fb5a-5e63-4903-81a2-9b75485bc203/pptx";
const { applyTheme } = require(SKILL + "/scripts/apply_theme.js");

const [, , inFile, outFile] = process.argv;
const D = JSON.parse(fs.readFileSync(inFile, "utf8"));

const ACCENTS = { A: "22B8CF", B: "FF4F8B", C: "FFB238" };
const HEX = {
  dk1: "1A1433", lt1: "FFFFFF", dk2: "2B2350", lt2: "F3F0FF",
  accent1: ACCENTS[D.meta.concept] || "22B8CF",
  accent2: "7C5CFF", accent3: "FF4F8B", accent4: "22B8CF", accent5: "FFB238", accent6: "6E6890",
  hlink: "7C5CFF", folHlink: "6E6890",
};
const THEME = { name: "Overture " + D.meta.concept, headFontFace: "Malgun Gothic", bodyFontFace: "Malgun Gothic", colors: HEX };

const W = 13.333, H = 7.5, M = 0.6;
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.author = "OVERTURE";
pres.title = D.meta.title;
const C = pres.SchemeColor;
const ACC = C.accent1, VIO = C.accent2, PINK = C.accent3, CYAN = C.accent4, AMB = C.accent5, MUTE = C.accent6;

const shadow = () => ({ type: "outer", color: "1A1433", opacity: 0.12, blur: 8, offset: 2, angle: 90 });

// ---------- layouts ----------
const footer = (dark) => ({ text: { text: D.meta.footer, options: { x: M, y: 7.0, w: 8, h: 0.3, fontSize: 10, color: dark ? C.background2 : MUTE, margin: 0 } } });
pres.defineSlideMaster({
  title: "COVER", background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "kicker", type: "body", x: M, y: 1.0, w: 9, h: 0.45, fontSize: 16, bold: true, color: ACC, margin: 0 }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: M, y: 1.55, w: 11.5, h: 1.9, fontSize: 44, bold: true, color: C.background1, margin: 0, valign: "top", align: "left" }, text: "" } },
    { placeholder: { options: { name: "subtitle", type: "body", x: M, y: 3.55, w: 10.5, h: 1.0, fontSize: 18, color: C.background2, margin: 0, valign: "top" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "SECTION", background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: "num", type: "body", x: M, y: 1.7, w: 4, h: 1.3, fontSize: 72, bold: true, color: ACC, margin: 0 }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: M, y: 3.05, w: 11, h: 1.0, fontSize: 38, bold: true, color: C.background1, margin: 0, align: "left" }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: M, y: 4.15, w: 10, h: 1.0, fontSize: 18, color: C.background2, margin: 0, valign: "top" }, text: "" } },
    { slideNumber: { x: 12.2, y: 6.95, w: 0.6, h: 0.35, fontSize: 10, color: C.background2, align: "right" } },
  ],
});
for (const [name, bg] of [["CONTENT", C.background1], ["CONTENT_TINT", C.background2]]) {
  pres.defineSlideMaster({
    title: name, background: { color: bg },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: M, y: 0.62, w: W - 2 * M, h: 0.8, fontSize: 34, bold: true, color: C.text1, margin: 0, valign: "middle", align: "left" }, text: "" } },
      footer(false),
      { slideNumber: { x: 12.2, y: 6.95, w: 0.6, h: 0.35, fontSize: 10, color: MUTE, align: "right" } },
    ],
  });
}
pres.defineSlideMaster({
  title: "DARK", background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.62, w: W - 2 * M, h: 0.8, fontSize: 34, bold: true, color: C.background1, margin: 0, valign: "middle", align: "left" }, text: "" } },
    footer(true),
    { slideNumber: { x: 12.2, y: 6.95, w: 0.6, h: 0.35, fontSize: 10, color: C.background2, align: "right" } },
  ],
});

// ---------- helpers ----------
const iconCache = {};
async function icon(name, hex = "FFFFFF") {
  const key = name + hex;
  if (iconCache[key]) return iconCache[key];
  const Comp = fa[name] || fa.FaStar;
  if (!fa[name]) console.warn("missing icon", name);
  const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color: "#" + hex, size: 256 }));
  const buf = await sharp(Buffer.from(svg)).resize(256, 256).png().toBuffer();
  return (iconCache[key] = "image/png;base64," + buf.toString("base64"));
}
async function iconCircle(s, name, x, y, d, fill = ACC, iconHex = "1A1433", id = "icon") {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: "none" }, objectName: id + "-circle" });
  const p = d * 0.25;
  s.addImage({ data: await icon(name, iconHex), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, objectName: id + "-glyph", altText: name });
}
let cutNo = 0;
function cutTag(s, dark) {
  cutNo += 1;
  s.addText("CUT " + String(cutNo).padStart(2, "0"), {
    isTextBox: true, shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.15, x: M, y: 0.24, w: 1.0, h: 0.3,
    fill: { color: ACC }, color: C.text1, fontSize: 10, bold: true, align: "center", valign: "middle", margin: 0, objectName: "cut-tag",
  });
}
function addSlide(master) {
  const s = pres.addSlide({ masterName: master, sectionTitle: curSection });
  return s;
}
// the PV-timeline chip row motif
const CHIP_FILLS = () => [VIO, ACC, PINK, CYAN, AMB, VIO, PINK, ACC, AMB];
function chipRow(s, x, y, totalW, h, n, labels = true, textHex) {
  const widths = [1.2, 0.8, 1.5, 0.9, 1.3, 0.7, 1.1, 1.4, 1.0].slice(0, n);
  const sum = widths.reduce((a, b) => a + b, 0);
  const gap = 0.08;
  const scale = (totalW - gap * (n - 1)) / sum;
  let cx = x;
  const fills = CHIP_FILLS();
  widths.forEach((w0, i) => {
    const w = w0 * scale;
    s.addText(labels ? "CUT " + String(i + 1).padStart(2, "0") : "", {
      isTextBox: true, shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: cx, y, w, h,
      fill: { color: fills[i % fills.length] }, color: C.text1, fontSize: 9, bold: true, align: "center", valign: "middle", margin: 0, objectName: "chip-" + i,
    });
    cx += w + gap;
  });
}
const STATE = () => ({ done: [CYAN, C.text1, "완성"], wip: [AMB, C.text1, "진행"], empty: [MUTE, C.background1, "빈 구간"], alert: [PINK, C.text1, "확인"], open: [VIO, C.background1, "모집"] });

let curSection = "Intro";
// rough text-height estimate (inches) for Malgun Gothic
function estH(text, widthIn, pt, spacing = 1.1) {
  const em = pt / 72;
  let lines = 0;
  for (const para of String(text).split(/\r?\n/)) {
    let w = 0;
    for (const ch of para) w += /[ㄱ-힝一-鿿]/.test(ch) ? em * 0.95 : ch === " " ? em * 0.3 : em * 0.58;
    lines += Math.max(1, Math.ceil(w / widthIn));
  }
  return lines * em * 1.2 * spacing;
}

// ---------- renderers ----------
const R = {
  async cover(d) {
    const s = addSlide("COVER");
    s.addText(d.kicker, { placeholder: "kicker" });
    s.addText(d.title, { placeholder: "title" });
    s.addText(d.subtitle, { placeholder: "subtitle" });
    // PV editor timeline motif
    s.addText("▶  PV TIMELINE", { isTextBox: true, x: M, y: 5.25, w: 3, h: 0.3, fontSize: 10, bold: true, color: C.background2, margin: 0 });
    chipRow(s, M, 5.65, W - 2 * M, 0.5, 9, true);
    s.addShape(pres.shapes.LINE, { x: M + 4.3, y: 5.5, w: 0, h: 0.85, line: { color: C.background1, width: 2 }, objectName: "playhead" });
    if (d.meta) s.addText(d.meta, { isTextBox: true, x: M, y: 6.55, w: 11, h: 0.35, fontSize: 12, color: C.background2, margin: 0 });
    return s;
  },
  async section(d) {
    curSection = d.title;
    pres.addSection({ title: d.title });
    const s = addSlide("SECTION");
    s.addText(d.no, { placeholder: "num" });
    s.addText(d.title, { placeholder: "title" });
    s.addText(d.desc || "", { placeholder: "body" });
    chipRow(s, M, 5.6, 5.2, 0.34, 5, false);
    return s;
  },
  async statement(d) {
    const s = addSlide("DARK");
    cutTag(s, true);
    s.addText(d.title, { placeholder: "title" });
    s.addText("“", { isTextBox: true, x: M, y: 1.6, w: 1.2, h: 1.2, fontSize: 96, bold: true, color: ACC, margin: 0, fontFace: "Arial" });
    s.addText(d.big, { isTextBox: true, x: M + 1.2, y: 2.0, w: 10.5, h: 2.4, fontSize: 32, bold: true, color: C.background1, margin: 0, valign: "top", lineSpacingMultiple: 1.15 });
    if (d.sub) s.addText(d.sub, { isTextBox: true, x: M + 1.2, y: 4.6, w: 10.5, h: 1.4, fontSize: 16, color: C.background2, margin: 0, valign: "top" });
    return s;
  },
  async cards(d) {
    const s = addSlide(d.tint ? "CONTENT_TINT" : "CONTENT");
    cutTag(s);
    s.addText(d.title, { placeholder: "title" });
    let top = 1.75;
    if (d.lead) { s.addText(d.lead, { isTextBox: true, x: M, y: 1.6, w: W - 2 * M, h: 0.55, fontSize: 16, color: C.text2, margin: 0 }); top = 2.35; }
    const n = d.items.length, gap = 0.3;
    const cw = (W - 2 * M - gap * (n - 1)) / n, avail = 6.7 - top;
    const bodyMax = Math.max(...d.items.map((it) => estH(it.body, cw - 0.6, 14)));
    const ch = Math.min(avail, Math.max(3.0, 2.0 + bodyMax + 0.5));
    top += Math.min(0.4, (avail - ch) * 0.3);
    for (let i = 0; i < n; i++) {
      const it = d.items[i], x = M + i * (cw + gap);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: top, w: cw, h: ch, rectRadius: 0.12, fill: { color: d.tint ? C.background1 : C.background2 }, line: { type: "none" }, shadow: d.tint ? shadow() : undefined, objectName: "card-" + i });
      await iconCircle(s, it.icon || "FaStar", x + 0.3, top + 0.3, 0.7, i % 2 ? VIO : ACC, i % 2 ? "FFFFFF" : "1A1433", "card-" + i);
      if (it.tag) s.addText(it.tag, { isTextBox: true, x: x + 1.15, y: top + 0.48, w: cw - 1.4, h: 0.35, fontSize: 11, bold: true, color: MUTE, margin: 0 });
      s.addText(it.head, { isTextBox: true, x: x + 0.3, y: top + 1.2, w: cw - 0.6, h: 0.8, fontSize: 18, bold: true, color: C.text1, margin: 0, valign: "top" });
      s.addText(it.body, { isTextBox: true, x: x + 0.3, y: top + 2.0, w: cw - 0.6, h: ch - 2.25, fontSize: 14, color: C.text2, margin: 0, valign: "top", lineSpacingMultiple: 1.1 });
    }
    return s;
  },
  async stats(d) {
    const s = addSlide("CONTENT");
    cutTag(s);
    s.addText(d.title, { placeholder: "title" });
    const n = d.items.length, gap = 0.3, cw = (W - 2 * M - gap * (n - 1)) / n;
    const top = d.lead ? 2.4 : 2.0;
    if (d.lead) s.addText(d.lead, { isTextBox: true, x: M, y: 1.6, w: W - 2 * M, h: 0.55, fontSize: 16, color: C.text2, margin: 0 });
    d.items.forEach((it, i) => {
      const x = M + i * (cw + gap);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: top, w: cw, h: 3.4, rectRadius: 0.12, fill: { color: i === 0 ? C.text1 : C.background2 }, line: { type: "none" }, objectName: "stat-" + i });
      s.addText(it.value, { isTextBox: true, x: x + 0.3, y: top + 0.35, w: cw - 0.6, h: 1.3, fontSize: 48, bold: true, color: i === 0 ? ACC : VIO, margin: 0, valign: "middle" });
      s.addText(it.label, { isTextBox: true, x: x + 0.3, y: top + 1.8, w: cw - 0.6, h: 0.7, fontSize: 17, bold: true, color: i === 0 ? C.background1 : C.text1, margin: 0, valign: "top" });
      if (it.note) s.addText(it.note, { isTextBox: true, x: x + 0.3, y: top + 2.55, w: cw - 0.6, h: 1.2, fontSize: 13, color: i === 0 ? C.background2 : MUTE, margin: 0, valign: "top" });
    });
    if (d.source) s.addText(d.source, { isTextBox: true, x: M, y: 6.45, w: W - 2 * M, h: 0.35, fontSize: 11, color: MUTE, margin: 0, italic: true });
    return s;
  },
  async steps(d) {
    const s = addSlide("CONTENT");
    cutTag(s);
    s.addText(d.title, { placeholder: "title" });
    if (d.lead) s.addText(d.lead, { isTextBox: true, x: M, y: 1.6, w: W - 2 * M, h: 0.55, fontSize: 16, color: C.text2, margin: 0 });
    const n = d.items.length, gap = 0.35, cw = (W - 2 * M - gap * (n - 1)) / n, dia = 0.9;
    const rt = d.lead ? 2.35 : 1.9, rh = 6.6 - rt;
    const bodyMax = Math.max(...d.items.map((it) => estH(it.body, cw, 14)));
    const top = rt + Math.max(0, (rh - (1.95 + bodyMax)) / 2);
    d.items.forEach((it, i) => {
      const x = M + i * (cw + gap);
      s.addText(String(i + 1), { isTextBox: true, shape: pres.shapes.OVAL, x, y: top, w: dia, h: dia, fill: { color: i % 2 ? VIO : ACC }, color: i % 2 ? C.background1 : C.text1, fontSize: 22, bold: true, align: "center", valign: "middle", margin: 0, objectName: "step-num-" + i });
      if (i < n - 1) s.addShape(pres.shapes.LINE, { x: x + dia + 0.15, y: top + dia / 2, w: cw + gap - dia - 0.3, h: 0, line: { color: MUTE, width: 1.5, endArrowType: "triangle" }, objectName: "step-arrow-" + i });
      s.addText(it.head, { isTextBox: true, x, y: top + 1.15, w: cw, h: 0.75, fontSize: 19, bold: true, color: C.text1, margin: 0, valign: "top" });
      s.addText(it.body, { isTextBox: true, x, y: top + 1.9, w: cw, h: Math.max(1.0, 6.7 - top - 1.9), fontSize: 14, color: C.text2, margin: 0, valign: "top", lineSpacingMultiple: 1.1 });
    });
    return s;
  },
  async table(d) {
    const s = addSlide("CONTENT");
    cutTag(s);
    s.addText(d.title, { placeholder: "title" });
    let top = 1.75;
    if (d.lead) { s.addText(d.lead, { isTextBox: true, x: M, y: 1.6, w: W - 2 * M, h: 0.5, fontSize: 16, color: C.text2, margin: 0 }); top = 2.25; }
    const head = d.columns.map((c) => ({ text: c, options: { bold: true, color: C.background1, fill: { color: C.text2 }, fontSize: 14 } }));
    const rows = d.rows.map((r, ri) => r.map((c, ci) => ({ text: String(c), options: { color: C.text1, bold: ci === 0, fill: { color: ri % 2 ? C.background1 : C.background2 }, fontSize: 14 } })));
    const tw = W - 2 * M;
    const colW = d.colW ? d.colW.map((f) => f * tw) : d.columns.map(() => tw / d.columns.length);
    s.addTable([head, ...rows], { x: M, y: top, w: tw, colW, border: { type: "solid", pt: 0.75, color: "E2DCF7" }, margin: [0.08, 0.12, 0.08, 0.12], valign: "middle", rowH: Math.max(0.48, Math.min(0.66, ((d.note ? 6.3 : 6.6) - top) / (d.rows.length + 1))), objectName: "table" });
    if (d.note) s.addText(d.note, { isTextBox: true, x: M, y: 6.45, w: W - 2 * M, h: 0.35, fontSize: 11, color: MUTE, margin: 0, italic: true });
    return s;
  },
  async compare(d) {
    const s = addSlide("CONTENT");
    cutTag(s);
    s.addText(d.title, { placeholder: "title" });
    const gap = 0.4, cw = (W - 2 * M - gap) / 2, nmax = Math.max(d.left.items.length, d.right.items.length), ch = Math.min(4.85, Math.max(3.0, 1.45 + nmax * 0.5)), top = 1.8 + Math.min(0.5, (4.85 - ch) * 0.3);
    for (const [i, side] of [d.left, d.right].entries()) {
      const x = M + i * (cw + gap), dark = i === 1;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: top, w: cw, h: ch, rectRadius: 0.12, fill: { color: dark ? C.text1 : C.background2 }, line: { type: "none" }, objectName: "panel-" + i });
      s.addText(side.head, { isTextBox: true, shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.18, x: x + 0.35, y: top + 0.35, w: Math.min(cw - 0.7, 0.3 + side.head.length * 0.2), h: 0.42, fill: { color: dark ? ACC : MUTE }, color: dark ? C.text1 : C.background1, fontSize: 14, bold: true, align: "center", valign: "middle", margin: 0 });
      s.addText(side.items.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < side.items.length - 1 } })), { isTextBox: true, x: x + 0.35, y: top + 1.0, w: cw - 0.7, h: ch - 1.25, fontSize: 15, color: dark ? C.background1 : C.text1, margin: 0, valign: "top", paraSpaceAfter: 8 });
    }
    return s;
  },
  async timeline(d) {
    const s = addSlide("CONTENT");
    cutTag(s);
    s.addText(d.title, { placeholder: "title" });
    if (d.lead) s.addText(d.lead, { isTextBox: true, x: M, y: 1.6, w: W - 2 * M, h: 0.5, fontSize: 16, color: C.text2, margin: 0 });
    const n = d.items.length, gap = 0.3, cw = (W - 2 * M - gap * (n - 1)) / n;
    const rt = d.lead ? 2.25 : 1.9, rh = 6.6 - rt;
    const bodyMax = Math.max(...d.items.map((it) => estH(it.body, cw, 14)));
    const off = Math.max(0, (rh - (1.95 + bodyMax)) / 2), py = rt + off, ly = py + 0.8;
    s.addShape(pres.shapes.LINE, { x: M, y: ly, w: W - 2 * M, h: 0, line: { color: "D6CFF2", width: 2 }, objectName: "track" });
    d.items.forEach((it, i) => {
      const x = M + i * (cw + gap);
      s.addText(it.when, { isTextBox: true, shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.15, x, y: py, w: Math.min(cw, 2.2), h: 0.38, fill: { color: i === 0 ? ACC : C.background2 }, color: C.text1, fontSize: 12, bold: true, align: "center", valign: "middle", margin: 0 });
      s.addShape(pres.shapes.OVAL, { x: x + 0.05, y: ly - 0.13, w: 0.26, h: 0.26, fill: { color: i === 0 ? ACC : VIO }, line: { color: C.background1, width: 2 }, objectName: "dot-" + i });
      s.addText(it.head, { isTextBox: true, x, y: ly + 0.35, w: cw, h: 0.75, fontSize: 17, bold: true, color: C.text1, margin: 0, valign: "top" });
      s.addText(it.body, { isTextBox: true, x, y: ly + 1.1, w: cw, h: Math.max(1.0, 6.7 - ly - 1.1), fontSize: 14, color: C.text2, margin: 0, valign: "top", lineSpacingMultiple: 1.1 });
    });
    return s;
  },
  async quotes(d) {
    const s = addSlide("CONTENT_TINT");
    cutTag(s);
    s.addText(d.title, { placeholder: "title" });
    const n = d.items.length, gap = 0.3, cw = (W - 2 * M - gap * (n - 1)) / n, top = 1.85, ch = 4.0;
    d.items.forEach((q, i) => {
      const x = M + i * (cw + gap);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: top, w: cw, h: ch, rectRadius: 0.12, fill: { color: C.background1 }, line: { type: "none" }, shadow: shadow(), objectName: "quote-" + i });
      s.addText("“", { isTextBox: true, x: x + 0.3, y: top + 0.15, w: 0.8, h: 0.8, fontSize: 54, bold: true, color: i % 2 ? VIO : PINK, margin: 0, fontFace: "Arial" });
      s.addText(q.text, { isTextBox: true, x: x + 0.3, y: top + 0.95, w: cw - 0.6, h: 2.5, fontSize: 16, bold: true, color: C.text1, margin: 0, valign: "top", lineSpacingMultiple: 1.15 });
      s.addText(q.who, { isTextBox: true, x: x + 0.3, y: top + ch - 0.75, w: cw - 0.6, h: 0.5, fontSize: 12, color: MUTE, margin: 0 });
    });
    s.addText(d.note || "※ 가설 페르소나 기반 발화 — 실인터뷰로 검증 예정", { isTextBox: true, x: M, y: 6.45, w: W - 2 * M, h: 0.35, fontSize: 11, color: MUTE, margin: 0, italic: true });
    return s;
  },
  async mockup(d) {
    const s = addSlide("CONTENT");
    cutTag(s);
    s.addText(d.title, { placeholder: "title" });
    // left: feature rows
    const lx = M, lw = 5.3, top = 1.85;
    const rowH = Math.min(1.2, 4.8 / d.points.length);
    for (let i = 0; i < d.points.length; i++) {
      const p = d.points[i], y = top + i * rowH;
      await iconCircle(s, p.icon || "FaCheck", lx, y + 0.05, 0.55, i % 2 ? VIO : ACC, i % 2 ? "FFFFFF" : "1A1433", "pt-" + i);
      s.addText(p.head, { isTextBox: true, x: lx + 0.75, y, w: lw - 0.75, h: 0.4, fontSize: 16, bold: true, color: C.text1, margin: 0, valign: "top" });
      s.addText(p.body, { isTextBox: true, x: lx + 0.75, y: y + 0.4, w: lw - 0.75, h: rowH - 0.45, fontSize: 14, color: C.text2, margin: 0, valign: "top" });
    }
    // right: app window
    const sc = d.screen, wx = 6.35, wy = 1.7, ww = W - M - wx, wh = 5.05;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: wx, y: wy, w: ww, h: wh, rectRadius: 0.15, fill: { color: C.text1 }, line: { type: "none" }, shadow: shadow(), objectName: "app-window" });
    ["FF4F8B", "FFB238", "22B8CF"].forEach((c, i) => s.addShape(pres.shapes.OVAL, { x: wx + 0.25 + i * 0.22, y: wy + 0.2, w: 0.13, h: 0.13, fill: { color: c }, line: { type: "none" }, objectName: "win-dot-" + i }));
    s.addText(sc.header, { isTextBox: true, x: wx + 1.0, y: wy + 0.1, w: ww - 1.3, h: 0.35, fontSize: 12, bold: true, color: C.background2, margin: 0, valign: "middle" });
    let y = wy + 0.6;
    const st = STATE();
    if (sc.segments) {
      s.addText(sc.segLabel || "곡 타임라인", { isTextBox: true, x: wx + 0.3, y, w: ww - 0.6, h: 0.3, fontSize: 11, color: C.background2, margin: 0 });
      y += 0.35;
      const tot = sc.segments.reduce((a, g) => a + (g.w || 1), 0), gap = 0.05, avail = ww - 0.6 - gap * (sc.segments.length - 1);
      let x = wx + 0.3;
      sc.segments.forEach((g, i) => {
        const w = (avail * (g.w || 1)) / tot, [f, tc] = st[g.state] || st.open;
        s.addText(g.label, { isTextBox: true, shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x, y, w, h: 0.5, fill: { color: f }, color: tc, fontSize: 9, bold: true, align: "center", valign: "middle", margin: 0, objectName: "seg-" + i });
        x += w + gap;
      });
      y += 0.7;
    }
    const rows = sc.rows || [];
    const rh = Math.min(0.62, (wy + wh - 0.25 - y) / Math.max(rows.length, 1) - 0.08);
    rows.forEach((r, i) => {
      const [f, tc, defLabel] = st[r.state] || st.open;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: wx + 0.3, y, w: ww - 0.6, h: rh, rectRadius: 0.08, fill: { color: C.text2 }, line: { type: "none" }, objectName: "row-" + i });
      s.addText(r.label, { isTextBox: true, x: wx + 0.5, y, w: ww - 2.6, h: rh, fontSize: 12, color: C.background1, margin: 0, valign: "middle", bold: !!r.bold });
      s.addText(r.status || defLabel, { isTextBox: true, shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.12, x: wx + ww - 1.9, y: y + (rh - 0.32) / 2, w: 1.4, h: 0.32, fill: { color: f }, color: tc, fontSize: 10, bold: true, align: "center", valign: "middle", margin: 0 });
      y += rh + 0.08;
    });
    return s;
  },
  async closing(d) {
    const s = addSlide("DARK");
    s.addText(d.title, { placeholder: "title" });
    const top = 1.75;
    for (let i = 0; i < d.items.length; i++) {
      const y = top + i * 0.78;
      await iconCircle(s, "FaCheck", M, y, 0.5, i % 2 ? VIO : ACC, i % 2 ? "FFFFFF" : "1A1433", "next-" + i);
      s.addText(d.items[i], { isTextBox: true, x: M + 0.75, y, w: 11, h: 0.5, fontSize: 18, color: C.background1, margin: 0, valign: "middle" });
    }
    if (d.cta) s.addText(d.cta, { isTextBox: true, shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.3, x: M, y: 6.0, w: Math.min(11, 0.8 + d.cta.length * 0.2), h: 0.6, fill: { color: ACC }, color: C.text1, fontSize: 18, bold: true, align: "center", valign: "middle", margin: 0 });
    return s;
  },
};

(async () => {
  pres.addSection({ title: "Intro" });
  for (const sd of D.slides) {
    const fn = R[sd.type];
    if (!fn) throw new Error("unknown slide type " + sd.type);
    const s = await fn(sd);
    if (sd.notes) s.addNotes(sd.notes);
  }
  await pres.writeFile({ fileName: outFile });
  await applyTheme(outFile, THEME);
  console.log("wrote", outFile, D.slides.length, "slides");
})().catch((e) => { console.error(e); process.exit(1); });
