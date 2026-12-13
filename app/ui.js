"use strict";

(() => {
  const raiz = document.getElementById("app");
  const sesion = { actual: null };

  function el(etiqueta, props = {}, ...hijos) {
    const nodo = Object.assign(document.createElement(etiqueta), props);
    nodo.append(...hijos.filter(Boolean));
    return nodo;
  }
  const boton = (texto, alPulsar, clase = "") => el("button", { type: "button", className: clase, onclick: alPulsar }, texto);
  const pintar = (...nodos) => {
    raiz.replaceChildren(...nodos.filter(Boolean));
    window.scrollTo(0, 0);
  };
  const porcentaje = (parte, total) => (total ? Math.floor((parte / total) * 100) : 0);
  const enlaceLibro = (pagina, texto) =>
    el("a", { href: `${PDF_LIBRO}#page=${pagina}`, target: "_blank", rel: "noopener" }, texto);

  function alternarTema() {
    const oscuroDelSistema = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const actual = document.documentElement.dataset.theme || (oscuroDelSistema ? "dark" : "light");
    const siguiente = actual === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = siguiente;
    localStorage.setItem(CLAVE_TEMA, siguiente);
  }

  function barra(valor, total) {
    return el("div", { className: "barra" }, el("span", { style: `width:${porcentaje(valor, total)}%` }));
  }

  function inicio() {
    sesion.actual = null;
    const preguntas = Sesiones.banco();
    const progreso = Progreso.leer();
    const { total, dominadas, vistas } = Sesiones.resumen(preguntas, progreso);
    const aprobados = progreso.simulacros.filter((s) => s.puntos >= EXAMEN.puntosAprobacion).length;
    const perfectos = progreso.simulacros.filter((s) => s.puntos === EXAMEN.puntosMaximo).length;

    const capitulos = CAPITULOS.map((capitulo) => {
      const propias = preguntas.filter((p) => p.capitulo === capitulo.id);
      const datos = Sesiones.resumen(propias, progreso);
      return el("li", {},
        el("div", { className: "fila" },
          el("strong", {}, `${capitulo.id}. ${capitulo.nombre}`),
          el("span", { className: "tenue" }, `${datos.dominadas}/${datos.total}`)),
        barra(datos.dominadas, datos.total),
        el("div", { className: "fila" },
          enlaceLibro(capitulo.pagina, `Leer (pág. ${capitulo.pagina})`),
          boton("Practicar", () => empezar(Sesiones.estudio(propias, Progreso.leer())), "chico")));
    });

    pintar(
      el("header", { className: "fila" }, el("h1", {}, "Licencia Clase B"), boton("◐", alternarTema, "chico")),
      el("section", { className: "tarjeta" },
        el("p", { className: "grande" }, `${porcentaje(dominadas, total)}% dominado`),
        barra(dominadas, total),
        el("p", { className: "tenue" }, `${dominadas} de ${total} dominadas · ${vistas} vistas · ${Sesiones.pendientes(preguntas, progreso)} para repasar hoy`),
        el("p", { className: "tenue" }, `Simulacros: ${progreso.simulacros.length} · aprobados ${aprobados} · con ${EXAMEN.puntosMaximo}/${EXAMEN.puntosMaximo}: ${perfectos}`)),
      el("section", { className: "acciones" },
        boton("Estudiar ahora", () => empezar(Sesiones.estudio(preguntas, Progreso.leer())), "principal"),
        boton("Repasar mis errores", () => empezar(Sesiones.falladas(preguntas, Progreso.leer()))),
        boton(`Simulacro de examen (${EXAMEN.preguntas} preguntas)`, () => empezar(Sesiones.simulacro(preguntas), true))),
      el("p", { className: "tenue" }, `Una pregunta queda dominada al acertarla ${NIVEL_DOMINADA} veces en días distintos.`),
      el("ul", { className: "capitulos" }, ...capitulos),
      boton("Borrar mi progreso", () => {
        if (window.confirm("¿Borrar todo el progreso?")) { Progreso.borrar(); inicio(); }
      }, "chico"));
  }

  function empezar(preguntas, esSimulacro = false) {
    if (!preguntas.length) {
      window.alert("No hay preguntas pendientes en este modo por ahora.");
      return;
    }
    sesion.actual = { cola: preguntas, indice: 0, esSimulacro, respuestas: [], inicio: Date.now() };
    preguntar();
  }

  function preguntar() {
    const { cola, indice, esSimulacro } = sesion.actual;
    const pregunta = cola[indice];
    const orden = Sesiones.mezclar([...pregunta.opciones.keys()]);
    const opciones = orden.map((original, posicion) => {
      const nodo = boton(`${posicion + 1}. ${pregunta.opciones[original]}`, () => elegir(original), "opcion");
      nodo.dataset.original = String(original);
      return nodo;
    });
    pintar(
      el("header", { className: "fila" },
        boton("← Salir", inicio, "chico"),
        el("span", { className: "tenue" }, `${indice + 1} / ${cola.length}${esSimulacro && pregunta.puntos > 1 ? " · vale doble" : ""}`)),
      barra(indice, cola.length),
      el("h2", {}, pregunta.enunciado),
      pregunta.imagen && el("img", { src: pregunta.imagen, alt: "Figura de la pregunta", className: "figura" }),
      el("div", { className: "opciones" }, ...opciones),
      el("div", { id: "despues" }));
  }

  function elegir(elegida) {
    const actual = sesion.actual;
    const pregunta = actual.cola[actual.indice];
    const acerto = elegida === pregunta.correcta;
    actual.respuestas.push({ pregunta, elegida, acerto });
    if (actual.esSimulacro) {
      Progreso.responder(pregunta.id, acerto);
      avanzar();
      return;
    }
    for (const nodo of raiz.querySelectorAll(".opcion")) {
      const original = Number(nodo.dataset.original);
      nodo.disabled = true;
      if (original === pregunta.correcta) nodo.classList.add("bien");
      else if (original === elegida) nodo.classList.add("mal");
    }
    // Un error vuelve al final de la sesión hasta que salga bien.
    if (!acerto) actual.cola = [...actual.cola, pregunta];
    const cerrar = (cuentaComoAcierto) => {
      Progreso.responder(pregunta.id, cuentaComoAcierto);
      avanzar();
    };
    document.getElementById("despues").append(
      explicacion(pregunta),
      el("div", { className: "acciones" },
        boton("Siguiente", () => cerrar(acerto), "principal"),
        acerto && boton("Acerté adivinando", () => cerrar(false))));
    document.querySelector("#despues .principal").focus();
  }

  function explicacion(pregunta) {
    return el("div", { className: "tarjeta" },
      el("p", {}, pregunta.explicacion),
      el("blockquote", {}, pregunta.cita),
      enlaceLibro(pregunta.pagina, `Ver en el libro, pág. ${pregunta.pagina}`));
  }

  function avanzar() {
    sesion.actual.indice += 1;
    if (sesion.actual.indice < sesion.actual.cola.length) preguntar();
    else terminar();
  }

  function terminar() {
    const { respuestas, esSimulacro, inicio: desde } = sesion.actual;
    const errores = respuestas.filter((r) => !r.acerto);
    const puntos = respuestas.filter((r) => r.acerto).reduce((suma, r) => suma + (r.pregunta.puntos || 1), 0);
    if (esSimulacro) Progreso.anotarSimulacro(puntos);
    const minutos = Math.max(1, Math.round((Date.now() - desde) / 60000));
    const titulo = esSimulacro
      ? `${puntos} / ${EXAMEN.puntosMaximo} — ${puntos >= EXAMEN.puntosAprobacion ? "Aprobado" : "Reprobado"}`
      : `${respuestas.length - errores.length} de ${respuestas.length} respuestas correctas`;
    const revision = esSimulacro && errores.map(({ pregunta, elegida }) => el("article", {},
      el("h3", {}, pregunta.enunciado),
      pregunta.imagen && el("img", { src: pregunta.imagen, alt: "Figura de la pregunta", className: "figura" }),
      el("p", { className: "texto-mal" }, `Marcaste: ${pregunta.opciones[elegida]}`),
      el("p", { className: "texto-bien" }, `Correcta: ${pregunta.opciones[pregunta.correcta]}`),
      explicacion(pregunta)));
    pintar(
      el("p", { className: "grande" }, titulo),
      el("p", { className: "tenue" }, `Tiempo: ${minutos} min`),
      boton("Volver al inicio", inicio, "principal"),
      ...(revision || []));
  }

  document.addEventListener("keydown", (evento) => {
    const opcion = raiz.querySelectorAll(".opcion")[Number(evento.key) - 1];
    if (opcion && !opcion.disabled) opcion.click();
  });

  const temaGuardado = localStorage.getItem(CLAVE_TEMA);
  if (temaGuardado) document.documentElement.dataset.theme = temaGuardado;
  inicio();
})();
