"use strict";

const registrarError = (contexto, error) => console.error(`[licencia] ${contexto}`, error);

const Progreso = (() => {
  const diaVacio = (fecha) => ({ fecha, leido: null, sesiones: [] });
  const vacio = () => ({ preguntas: {}, simulacros: [], paginaPorLeer: LECTURA.primeraPagina, dia: diaVacio("") });
  const fechaLocal = (ahora) => new Date(ahora).toLocaleDateString("sv-SE");

  // Si el avance no se puede leer, se conserva tal cual antes de que una respuesta nueva lo pise.
  function apartarDanado() {
    try {
      localStorage.setItem(`${CLAVE_PROGRESO}_danado`, localStorage.getItem(CLAVE_PROGRESO));
    } catch (error) {
      registrarError("apartar progreso dañado", error);
    }
  }

  function leer() {
    try {
      const crudo = localStorage.getItem(CLAVE_PROGRESO);
      return crudo ? { ...vacio(), ...JSON.parse(crudo) } : vacio();
    } catch (error) {
      registrarError("leer progreso", error);
      apartarDanado();
      return vacio();
    }
  }

  function guardar(progreso) {
    try {
      localStorage.setItem(CLAVE_PROGRESO, JSON.stringify(progreso));
    } catch (error) {
      registrarError("guardar progreso", error);
      window.alert("No se pudo guardar tu avance en este navegador.");
    }
  }

  // Un acierto solo sube de nivel si la pregunta ya tocaba: repetirla al tiro no demuestra memoria.
  function siguienteEstado(anterior = { nivel: 0, toca: 0, fallos: 0 }, acerto, ahora) {
    if (!acerto) return { nivel: 0, toca: ahora, fallos: anterior.fallos + 1 };
    if (ahora < anterior.toca) return anterior;
    const nivel = Math.min(anterior.nivel + 1, NIVEL_DOMINADA);
    // Desde el inicio del día: estudiar unos minutos antes que la vez pasada no debe atrasar el repaso.
    const inicioDelDia = new Date(ahora).setHours(0, 0, 0, 0);
    return { ...anterior, nivel, toca: inicioDelDia + ESPERA_DIAS[nivel] * UN_DIA_MS };
  }

  function responder(id, acerto) {
    const progreso = leer();
    const estado = siguienteEstado(progreso.preguntas[id], acerto, Date.now());
    guardar({ ...progreso, preguntas: { ...progreso.preguntas, [id]: estado } });
  }

  function anotarSimulacro(puntos) {
    const progreso = leer();
    guardar({ ...progreso, simulacros: [...progreso.simulacros, { puntos, fecha: Date.now() }] });
  }

  function delDia(progreso, ahora) {
    const fecha = fechaLocal(ahora);
    return progreso.dia.fecha === fecha ? progreso.dia : diaVacio(fecha);
  }

  function anotarLectura(desde, hasta) {
    const progreso = leer();
    const dia = { ...delDia(progreso, Date.now()), leido: { desde, hasta } };
    guardar({ ...progreso, paginaPorLeer: hasta + 1, dia });
  }

  function anotarSesion(tipo) {
    const progreso = leer();
    const hoy = delDia(progreso, Date.now());
    guardar({ ...progreso, dia: { ...hoy, sesiones: [...hoy.sesiones, tipo] } });
  }

  const borrar = () => guardar(vacio());

  const copia = () => JSON.stringify(leer());

  function restaurar(texto) {
    const datos = JSON.parse(texto);
    if (!datos?.preguntas || typeof datos.preguntas !== "object") throw new Error("no es una copia del avance");
    guardar({ ...vacio(), ...datos });
  }

  return { leer, responder, anotarSimulacro, delDia, anotarLectura, anotarSesion, borrar, copia, restaurar, siguienteEstado };
})();
