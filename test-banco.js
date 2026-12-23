#!/usr/bin/env node
"use strict";
// Uso: node test-banco.js [banco/archivo.js ...]  (sin argumentos valida todo el banco)
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");

const RAIZ = process.env.LICENCIA_RAIZ || __dirname;
const PDF = path.join(RAIZ, "material", "Libro_para_la_conduccion_en_Chile_Clase_B_27-02-2026.pdf");
const OPCIONES = 4;
const PAGINAS = 170;
const CAPITULOS = 10;
const MIN_CITA = 20;
const MIN_EXPLICACION = 20;
const MAX_RATIO_CORRECTA_MAS_LARGA = 0.4;
const CAMPOS = ["id", "capitulo", "tema", "enunciado", "opciones", "correcta", "explicacion", "pagina", "cita", "doble"];

const normalizar = (s) =>
  s.replace(/-\s*\n\s*/g, "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");

// Un distractor que solo alarga a otro deja la pregunta con 3 opciones reales.
const MIN_PALABRAS_CLAVE = 3;
const MIN_COINCIDENCIA = 0.8;
const LARGO_RAIZ = 5;
const PALABRAS_DE_RELLENO = new Set("de la el los las un una y o a en con sin por para que se tu su del al lo te es si no".split(" "));
const NUMERO = /^([0-9]+|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|cien|mil)$/;

const palabras = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const numeros = (s) => palabras(s).filter((w) => NUMERO.test(w)).join(" ");
const palabrasClave = (s) =>
  new Set(palabras(s).filter((w) => !PALABRAS_DE_RELLENO.has(w)).map((w) => w.slice(0, LARGO_RAIZ)));

function repite(corta, larga) {
  if (numeros(corta) !== numeros(larga)) return false;
  const [menos, mas] = [palabrasClave(corta), palabrasClave(larga)];
  if (menos.size < MIN_PALABRAS_CLAVE || menos.size >= mas.size) return false;
  const comunes = [...menos].filter((w) => mas.has(w)).length;
  return comunes / menos.size >= MIN_COINCIDENCIA;
}

function distractorRepetido({ opciones, correcta }) {
  const distractores = opciones.filter((_, i) => i !== correcta);
  return distractores.find((corta) => distractores.some((larga) => larga !== corta && repite(corta, larga)));
}

const paginas = new Map();
function textoPagina(n) {
  if (!paginas.has(n)) {
    const crudo = execFileSync("pdftotext", ["-f", String(n), "-l", String(n), PDF, "-"], { encoding: "utf8" });
    paginas.set(n, normalizar(crudo));
  }
  return paginas.get(n);
}

const archivos = process.argv.length > 2
  ? process.argv.slice(2)
  : fs.readdirSync(path.join(RAIZ, "banco")).filter((f) => f.endsWith(".js")).map((f) => path.join(RAIZ, "banco", f));

const contexto = { window: {} };
vm.createContext(contexto);
for (const archivo of archivos) vm.runInContext(fs.readFileSync(archivo, "utf8"), contexto, { filename: archivo });
const preguntas = contexto.window.__PREGUNTAS__ || [];

const errores = [];
const ids = new Set();
const enunciados = new Set();
for (const p of preguntas) {
  const falla = (msg) => errores.push(`${p.id}: ${msg}`);
  const faltantes = CAMPOS.filter((c) => p[c] === undefined);
  if (faltantes.length) { falla("faltan " + faltantes.join(",")); continue; }
  if (ids.has(p.id)) falla("id duplicado");
  ids.add(p.id);
  const clave = normalizar(p.enunciado) + (p.imagen || "");
  if (enunciados.has(clave)) falla("enunciado repetido");
  enunciados.add(clave);
  if (p.opciones.length !== OPCIONES || new Set(p.opciones.map((o) => o.trim().toLowerCase())).size !== OPCIONES) falla("deben ser 4 opciones distintas");
  const repetido = !p.imagen && distractorRepetido(p);
  if (repetido) falla(`dos distractores dicen lo mismo: «${repetido}»`);
  if (!Number.isInteger(p.correcta) || p.correcta < 0 || p.correcta >= OPCIONES) falla("correcta fuera de rango");
  if (!Number.isInteger(p.capitulo) || p.capitulo < 1 || p.capitulo > CAPITULOS) falla("capitulo fuera de rango");
  if (p.explicacion.length < MIN_EXPLICACION) falla("explicacion muy corta");
  if (typeof p.doble !== "boolean") falla("doble debe ser boolean");
  if (p.imagen && !fs.existsSync(path.join(RAIZ, p.imagen))) falla("no existe " + p.imagen);
  if (!Number.isInteger(p.pagina) || p.pagina < 1 || p.pagina > PAGINAS) { falla("pagina fuera de rango"); continue; }
  const cita = normalizar(p.cita);
  // Las señales se ven como imagen: su nombre puede no estar en la capa de texto.
  if (!p.imagen && (cita.length < MIN_CITA || !textoPagina(p.pagina).includes(cita))) falla("la cita no está en la página " + p.pagina);
}

const masLarga = preguntas.filter((p) => p.opciones && p.opciones.every((o, i) => i === p.correcta || o.length < p.opciones[p.correcta].length)).length;
const ratio = preguntas.length ? masLarga / preguntas.length : 0;

console.log(`archivos: ${archivos.length} · preguntas: ${preguntas.length} · correcta es la más larga: ${(ratio * 100).toFixed(0)}%`);
if (!preguntas.length) errores.push("banco vacío");
if (ratio > MAX_RATIO_CORRECTA_MAS_LARGA) errores.push("la opción correcta se delata por ser la más larga");
for (const e of errores) console.log("ERROR " + e);
console.log(errores.length ? `${errores.length} error(es)` : "OK");
process.exit(errores.length ? 1 : 0);
