"use strict";

// Qué toca hoy: se calcula de la fecha y del avance, así no hay que recordar ninguna regla.
const Rutina = (() => {
  const leidas = (preguntas, progreso) => preguntas.filter((p) => p.pagina <= hastaPagina(progreso));
  const alcanzaParaSimulacro = (preguntas) => preguntas.length >= EXAMEN.preguntas;

  // El simulacro sale de lo ya leído; si todavía no alcanza para uno, de todo el banco.
  function paraSimulacro(preguntas, progreso) {
    const vistas = leidas(preguntas, progreso);
    return alcanzaParaSimulacro(vistas) ? vistas : preguntas;
  }

  function tiposDelDia(preguntas, progreso, fecha) {
    const normal = [PASO.estudio, PASO.estudio];
    if (fecha.getDay() !== DIA_DE_REPASO) return normal;
    const { total, vistas } = Sesiones.resumen(preguntas, progreso);
    const primerViernes = fecha.getDate() <= DIAS_DE_LA_PRIMERA_SEMANA;
    const mideLoLeido = primerViernes && alcanzaParaSimulacro(leidas(preguntas, progreso));
    if (vistas === total || mideLoLeido) return [PASO.estudio, PASO.simulacro];
    if (Sesiones.falladas(preguntas, progreso).length) return [PASO.estudio, PASO.errores];
    return normal;
  }

  function lectura(progreso, dia) {
    if (dia.leido) return { ...dia.leido, hecha: true };
    const desde = progreso.paginaPorLeer;
    if (desde > LECTURA.ultimaPagina) return null;
    const hasta = Math.min(desde + LECTURA.paginasPorDia - 1, LECTURA.ultimaPagina);
    return { desde, hasta, hecha: false };
  }

  const hastaPagina = ({ paginaPorLeer }) =>
    (paginaPorLeer > LECTURA.ultimaPagina ? Infinity : paginaPorLeer - 1);

  function proximoDia(diaSemana) {
    const siguiente = DIAS_DE_ESTUDIO.find((d) => d > diaSemana) ?? DIAS_DE_ESTUDIO[0];
    return NOMBRE_DIA[siguiente];
  }

  function deHoy(preguntas, progreso, ahora) {
    const dia = Progreso.delDia(progreso, ahora);
    const diaSemana = new Date(ahora).getDay();
    const hechas = [...dia.sesiones];
    const leer = lectura(progreso, dia);
    // Antes de leer lo de hoy no se sabe cuántas preguntas habrá: no se da nada por hecho.
    const sinPreguntas = !(leer && !leer.hecha) && !Sesiones.estudio(preguntas, progreso, hastaPagina(progreso)).length;
    const sesiones = tiposDelDia(preguntas, progreso, new Date(ahora)).map((tipo) => {
      const posicion = hechas.indexOf(tipo);
      if (posicion >= 0) hechas.splice(posicion, 1);
      return { tipo, hecha: posicion >= 0 || (tipo === PASO.estudio && sinPreguntas) };
    });
    const diaLibre = !DIAS_DE_ESTUDIO.includes(diaSemana);
    return { lectura: leer, sesiones, diaLibre, proximo: proximoDia(diaSemana) };
  }

  return { deHoy, hastaPagina, paraSimulacro };
})();
