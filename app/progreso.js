"use strict";

const registrarError = (contexto, error) => console.error(`[licencia] ${contexto}`, error);

const Progreso = (() => {
  const vacio = () => ({ preguntas: {}, simulacros: [] });

  function leer() {
    try {
      const crudo = localStorage.getItem(CLAVE_PROGRESO);
      return crudo ? { ...vacio(), ...JSON.parse(crudo) } : vacio();
    } catch (error) {
      registrarError("leer progreso", error);
      return vacio();
    }
  }

  function guardar(progreso) {
    try {
      localStorage.setItem(CLAVE_PROGRESO, JSON.stringify(progreso));
    } catch (error) {
      registrarError("guardar progreso", error);
    }
  }

  // Un acierto solo sube de nivel si la pregunta ya tocaba: repetirla al tiro no demuestra memoria.
  function siguienteEstado(anterior = { nivel: 0, toca: 0, fallos: 0 }, acerto, ahora) {
    if (!acerto) return { nivel: 0, toca: ahora, fallos: anterior.fallos + 1 };
    if (ahora < anterior.toca) return anterior;
    const nivel = Math.min(anterior.nivel + 1, NIVEL_DOMINADA);
    return { ...anterior, nivel, toca: ahora + ESPERA_DIAS[nivel] * UN_DIA_MS };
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

  const borrar = () => guardar(vacio());

  return { leer, responder, anotarSimulacro, borrar, siguienteEstado };
})();
