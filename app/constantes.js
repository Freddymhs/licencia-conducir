"use strict";

const PDF_LIBRO = "material/Libro_para_la_conduccion_en_Chile_Clase_B_27-02-2026.pdf";

const CAPITULOS = [
  { id: 1, nombre: "Los siniestros de tránsito", pagina: 6 },
  { id: 2, nombre: "Los principios de la conducción", pagina: 11 },
  { id: 3, nombre: "Convivencia vial", pagina: 33 },
  { id: 4, nombre: "La persona en el tránsito", pagina: 37 },
  { id: 5, nombre: "Usuarios vulnerables", pagina: 68 },
  { id: 6, nombre: "Normas de circulación", pagina: 77 },
  { id: 7, nombre: "Circunstancias especiales", pagina: 109 },
  { id: 8, nombre: "Conducción eficiente", pagina: 127 },
  { id: 9, nombre: "Siniestros y disposiciones", pagina: 136 },
  { id: 10, nombre: "Señales y anexos", pagina: 149 },
];

// Formato del examen teórico: mejoresconductores.conaset.cl/DudasFrecuentes/LicenciaClaseB
const EXAMEN = { preguntas: 35, dobles: 3, puntosAprobacion: 33, puntosMaximo: 38, minutos: 45 };

const UN_DIA_MS = 24 * 60 * 60 * 1000;
// Días de espera según el nivel alcanzado. Dominar exige acertar en días distintos.
const ESPERA_DIAS = [0, 1, 3, 7];
const NIVEL_DOMINADA = 3;
const TAMANO_SESION = 20;
const REPASOS_POR_SESION = 12;
// Las señales están al final del libro: sin este cupo recién aparecen al terminar de leerlo.
const CAPITULO_SENALES = 10;
const SENALES_POR_SESION = 3;
const CLAVE_PROGRESO = "licencia_b_progreso_v1";
const CLAVE_TEMA = "licencia_b_tema";

// Rutina diaria de la tarjeta «Hoy toca». Las páginas del PDF coinciden con las impresas.
const LECTURA = { primeraPagina: 6, ultimaPagina: 170, paginasPorDia: 2 };
const DIA_DE_REPASO = 5; // viernes, según Date.getDay()
const DIAS_DE_LA_PRIMERA_SEMANA = 7; // el primer viernes de cada mes toca simulacro
const DIAS_DE_ESTUDIO = [1, 3, 5]; // lunes, miércoles y viernes; martes y jueves son de estudio rotativo
const NOMBRE_DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const CARPETA_PAGINAS = "paginas"; // imágenes del libro, las genera la publicación
const PASO = { estudio: "estudio", errores: "errores", simulacro: "simulacro" };
const NOMBRE_PASO = {
  [PASO.estudio]: "Preguntas",
  [PASO.errores]: "Repasar mis errores",
  [PASO.simulacro]: `Simulacro de examen (${EXAMEN.preguntas} preguntas)`,
};
