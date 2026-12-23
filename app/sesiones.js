"use strict";

const Sesiones = (() => {
  const banco = () => window.__PREGUNTAS__ || [];

  function mezclar(lista) {
    const copia = [...lista];
    for (const i of [...copia.keys()].reverse()) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  // Se entienden mirando la figura, sin haber leído la página.
  const esSenal = (p) => p.capitulo === CAPITULO_SENALES && Boolean(p.imagen);

  const estaDominada = (estado) => Boolean(estado) && estado.nivel >= NIVEL_DOMINADA;

  function resumen(preguntas, progreso) {
    const dominadas = preguntas.filter((p) => estaDominada(progreso.preguntas[p.id])).length;
    const vistas = preguntas.filter((p) => progreso.preguntas[p.id]).length;
    return { total: preguntas.length, dominadas, vistas };
  }

  function porRepasar(preguntas, progreso) {
    const ahora = Date.now();
    return preguntas.filter((p) => {
      const estado = progreso.preguntas[p.id];
      return estado && !estaDominada(estado) && estado.toca <= ahora;
    });
  }

  const pendientes = (preguntas, progreso) => porRepasar(preguntas, progreso).length;

  // Primero lo que toca repasar; después señales y preguntas nuevas, en el orden del libro.
  // `hastaPagina` evita preguntar como nuevo algo que todavía no se leyó.
  function estudio(preguntas, progreso, hastaPagina = Infinity) {
    const repasos = mezclar(porRepasar(preguntas, progreso));
    const sinVer = preguntas.filter((p) => !progreso.preguntas[p.id]).sort((a, b) => a.pagina - b.pagina);
    const senales = sinVer.filter((p) => esSenal(p) && p.pagina > hastaPagina).slice(0, SENALES_POR_SESION);
    const nuevas = [...senales, ...sinVer.filter((p) => p.pagina <= hastaPagina)];
    const elegidas = repasos.slice(0, REPASOS_POR_SESION);
    const conNuevas = [...elegidas, ...nuevas.slice(0, TAMANO_SESION - elegidas.length)];
    const faltan = TAMANO_SESION - conNuevas.length;
    return mezclar([...conNuevas, ...repasos.slice(elegidas.length, elegidas.length + faltan)]);
  }

  function falladas(preguntas, progreso) {
    const conFallos = preguntas.filter((p) => {
      const estado = progreso.preguntas[p.id];
      return estado && estado.fallos > 0 && !estaDominada(estado);
    });
    return mezclar(conFallos).slice(0, TAMANO_SESION);
  }

  function simulacro(preguntas) {
    const dobles = mezclar(preguntas.filter((p) => p.doble)).slice(0, EXAMEN.dobles);
    const simples = mezclar(preguntas.filter((p) => !dobles.includes(p)))
      .slice(0, EXAMEN.preguntas - dobles.length);
    const valeDoble = new Set(dobles.map((p) => p.id));
    return mezclar([...dobles, ...simples]).map((p) => ({ ...p, puntos: valeDoble.has(p.id) ? 2 : 1 }));
  }

  return { banco, mezclar, pendientes, resumen, estudio, falladas, simulacro, estaDominada };
})();
