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

  const textoPaginas = ({ desde, hasta }) => (desde === hasta ? `la página ${desde}` : `las páginas ${desde} y ${hasta}`);

  function sesionDe(tipo) {
    const preguntas = Sesiones.banco();
    const progreso = Progreso.leer();
    if (tipo === PASO.simulacro) return Sesiones.simulacro(Rutina.paraSimulacro(preguntas, progreso));
    if (tipo === PASO.errores) return Sesiones.falladas(preguntas, progreso);
    return Sesiones.estudio(preguntas, progreso, Rutina.hastaPagina(progreso));
  }
  const iniciar = (tipo) => empezar(sesionDe(tipo), tipo);

  // Las páginas van como imagen: en el teléfono el PDF no abre en la página pedida.
  function leerPaginas({ desde, hasta }) {
    const paginas = Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
    const hoja = (pagina) => {
      const imagen = el("img", {
        src: `${CARPETA_PAGINAS}/p-${String(pagina).padStart(3, "0")}.jpg`,
        alt: `Página ${pagina} del libro`,
        className: "pagina",
      });
      imagen.onerror = () => imagen.replaceWith(enlaceLibro(pagina, `Abrir la página ${pagina} en el PDF`));
      return imagen;
    };
    const listo = () => {
      Progreso.anotarLectura(desde, hasta);
      inicio();
    };
    pintar(
      el("header", { className: "fila" }, boton("← Salir", inicio, "chico"),
        el("span", { className: "tenue" }, `Leer ${textoPaginas({ desde, hasta })}`)),
      ...paginas.map(hoja),
      el("div", { className: "acciones" }, boton("Ya leí, seguir", listo, "principal")));
  }

  function accionDeHoy(lectura, pendiente) {
    if (lectura && !lectura.hecha) {
      return [boton(`Empezar: leer ${textoPaginas(lectura)}`, () => leerPaginas(lectura), "principal")];
    }
    if (pendiente) return [boton(`Empezar: ${NOMBRE_PASO[pendiente.tipo]}`, () => iniciar(pendiente.tipo), "principal")];
    const manana = lectura ? ` La próxima lectura parte en la página ${lectura.hasta + 1}.` : "";
    return [el("p", { className: "texto-bien" }, `Listo por hoy.${manana}`)];
  }

  function tarjetaHoy(preguntas, progreso) {
    const { lectura, sesiones, diaLibre, proximo } = Rutina.deHoy(preguntas, progreso, Date.now());
    const paso = (texto, hecho) => el("li", { className: hecho ? "texto-bien" : "" }, hecho ? `✓ ${texto}` : texto);
    const rutina = [
      el("ol", {},
        lectura && paso(`Leer ${textoPaginas(lectura)}`, lectura.hecha),
        ...sesiones.map(({ tipo, hecha }) => paso(NOMBRE_PASO[tipo], hecha))),
      el("div", { className: "acciones" }, ...accionDeHoy(lectura, sesiones.find((s) => !s.hecha))),
    ];
    return el("section", { className: "tarjeta" },
      el("h2", {}, "Hoy toca"),
      ...(diaLibre
        ? [el("p", {}, `Hoy no toca licencia. La próxima es el ${proximo}.`),
          el("details", {}, el("summary", {}, "Adelantar igual"), ...rutina)]
        : rutina));
  }

  function descargarCopia() {
    const url = URL.createObjectURL(new Blob([Progreso.copia()], { type: "application/json" }));
    el("a", { href: url, download: "avance-licencia.json" }).click();
    URL.revokeObjectURL(url);
  }

  function restaurarCopia() {
    const selector = el("input", { type: "file", accept: "application/json" });
    selector.onchange = async () => {
      try {
        const texto = await selector.files[0].text();
        if (!window.confirm("Esto reemplaza el avance de este navegador. ¿Seguir?")) return;
        Progreso.restaurar(texto);
        inicio();
      } catch (error) {
        registrarError("restaurar copia", error);
        window.alert("Ese archivo no es una copia de tu avance.");
      }
    };
    selector.click();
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
      tarjetaHoy(preguntas, progreso),
      el("details", {},
        el("summary", {}, "Capítulos y otras opciones"),
        el("section", { className: "acciones" },
          boton("Estudiar ahora", () => iniciar(PASO.estudio)),
          boton("Repasar mis errores", () => iniciar(PASO.errores)),
          boton(NOMBRE_PASO[PASO.simulacro], () => iniciar(PASO.simulacro))),
        el("p", { className: "tenue" }, `Una pregunta queda dominada al acertarla ${NIVEL_DOMINADA} veces en días distintos.`),
        el("ul", { className: "capitulos" }, ...capitulos),
        el("div", { className: "acciones" },
          boton("Guardar una copia de mi avance", descargarCopia),
          boton("Restaurar una copia", restaurarCopia)),
        boton("Borrar mi progreso", () => {
          if (window.confirm("¿Borrar todo el progreso?")) { Progreso.borrar(); inicio(); }
        }, "chico")));
  }

  // `tipo` marca la sesión para «Hoy toca»; practicar un capítulo suelto no cuenta.
  function empezar(preguntas, tipo = null) {
    const esSimulacro = tipo === PASO.simulacro;
    if (!preguntas.length) {
      window.alert("No hay preguntas pendientes en este modo por ahora.");
      return;
    }
    sesion.actual = { cola: preguntas, indice: 0, tipo, esSimulacro, respuestas: [], inicio: Date.now() };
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
    const cerrar = (cuentaComoAcierto) => {
      // Un error, o un acierto adivinado, vuelve al final de la sesión hasta que salga bien.
      if (!cuentaComoAcierto) actual.cola = [...actual.cola, pregunta];
      actual.respuestas = [...actual.respuestas.slice(0, -1), { pregunta, elegida, acerto: cuentaComoAcierto }];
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
    const { respuestas, tipo, esSimulacro, inicio: desde } = sesion.actual;
    if (tipo) Progreso.anotarSesion(tipo);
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
      el("p", { className: "tenue" }, `Tiempo: ${minutos} min${esSimulacro ? ` (el examen real da ${EXAMEN.minutos})` : ""}`),
      boton("Volver al inicio", inicio, "principal"),
      ...(revision || []));
  }

  document.addEventListener("keydown", (evento) => {
    const opcion = raiz.querySelectorAll(".opcion")[Number(evento.key) - 1];
    if (opcion && !opcion.disabled) opcion.click();
  });

  const temaGuardado = localStorage.getItem(CLAVE_TEMA);
  if (temaGuardado) document.documentElement.dataset.theme = temaGuardado;
  // Pide que el navegador no borre el avance por falta de espacio o de uso.
  navigator.storage?.persist?.().catch((error) => registrarError("persistir avance", error));
  inicio();
})();
