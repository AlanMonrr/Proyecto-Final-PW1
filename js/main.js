
const ciudades = [
    { nombre: "La Paz", lat: -16.4897, lng: -68.1193 },
    { nombre: "Santa Cruz", lat: -17.7833, lng: -63.1821 },
    { nombre: "Cochabamba", lat: -17.3895, lng: -66.1568 },
    { nombre: "Sucre", lat: -19.0196, lng: -65.2619 },
    { nombre: "Oruro", lat: -17.9647, lng: -67.1060 },
    { nombre: "Potosí", lat: -19.5836, lng: -65.7531 },
    { nombre: "Tarija", lat: -21.5355, lng: -64.7296 },
    { nombre: "Trinidad", lat: -14.8333, lng: -64.9000 },
    { nombre: "Cobija", lat: -11.0267, lng: -68.7692 }
];

let ciudadActual = ciudades[0];

const mapa = L.map("mapa").setView([-16.5, -64.7], 5);

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(mapa);


L.control.scale({
    metric: true,
    imperial: false
}).addTo(mapa);


const emptyState = document.getElementById("empty-state");
const locationPanel = document.getElementById("location-panel");
const selectedTitle = document.getElementById("selected-title");
const selectedAddress = document.getElementById("selected-address");
const selectedCoordinates = document.getElementById("selected-coordinates");

const mapStatus = document.getElementById("map-status");

const reportsPanel = document.getElementById("reports-panel");
const reportsList = document.getElementById("reports-list");
const reportsEmpty = document.getElementById("reports-empty");
const reportsCount = document.getElementById("reports-count");

const communityForm = document.getElementById("community-form");
const reportType = document.getElementById("report-type");
const reportDescription = document.getElementById("report-description");

const tourismStatus = document.getElementById("tourism-status");
const tourismList = document.getElementById("tourism-list");


const nombresCategorias = {
    bloqueos: "Bloqueo",
    concurrencia: "Concurrencia",
    peligro: "Precaución",
    historia: "Historia",
    leyendas: "Leyenda",
    sugerencias: "Sugerencia"
};

const coloresCategorias = {
    bloqueos: "#dc5454",
    concurrencia: "#e5a438",
    peligro: "#d97736",
    historia: "#3986c9",
    leyendas: "#9271c5",
    sugerencias: "#299b83"
};


const capas = {
    bloqueos: L.layerGroup(),
    concurrencia: L.layerGroup(),
    peligro: L.layerGroup(),
    historia: L.layerGroup(),
    leyendas: L.layerGroup(),
    sugerencias: L.layerGroup()
};

const capasActivas = new Set();

const capaTurismo = L.layerGroup().addTo(mapa);

let puntoSeleccionado = null;
let marcadorSeleccionado = null;
let ultimaConsulta = 0;
let versionSeleccion = 0;


function cargarReportes() {
    try {
        const datos = JSON.parse(localStorage.getItem("trama-reportes"));

        if (!Array.isArray(datos)) {
            return [];
        }

        return datos.filter(function (reporte) {
            return (
                reporte &&
                nombresCategorias[reporte.type] &&
                Number.isFinite(Number(reporte.lat)) &&
                Number.isFinite(Number(reporte.lng)) &&
                typeof reporte.description === "string"
            );
        });

    } catch (error) {
        return [];
    }
}


let reportes = cargarReportes();


function cambiarEstado(mensaje) {
    mapStatus.textContent = mensaje;
}


function mostrarConAnimacion(elemento) {
    elemento.hidden = false;
    elemento.classList.remove("main__animation-enter");

    void elemento.offsetWidth;

    elemento.classList.add("main__animation-enter");
}


function obtenerCoordenadas(latlng) {
    return latlng.lat.toFixed(5) + ", " + latlng.lng.toFixed(5);
}


async function consultarNominatim(url) {
    const ahora = Date.now();

    if (ahora - ultimaConsulta < 1100) {
        throw new Error("Espera un segundo antes de realizar otra búsqueda.");
    }

    ultimaConsulta = ahora;

    const respuesta = await fetch(url, {
        headers: {
            Accept: "application/json"
        }
    });

    if (!respuesta.ok) {
        throw new Error("No se pudo consultar el servicio de ubicaciones.");
    }

    return await respuesta.json();
}


function mostrarReportesCercanos(latlng) {
    const cercanos = reportes.filter(function (reporte) {
        const distancia = mapa.distance(
            latlng,
            L.latLng(reporte.lat, reporte.lng)
        );

        return distancia <= 500;
    });

    reportsList.innerHTML = "";
    reportsCount.textContent = cercanos.length;

    reportsEmpty.hidden = cercanos.length > 0;

    if (cercanos.length === 0) {
        reportsEmpty.textContent = "Todavía no hay reportes cerca de este punto.";
    }

    cercanos.forEach(function (reporte) {
        const elemento = document.createElement("li");
        elemento.className = "main__report";

        const titulo = document.createElement("h3");
        titulo.className = "main__report-title";
        titulo.textContent = nombresCategorias[reporte.type];

        const descripcion = document.createElement("p");
        descripcion.className = "main__report-description";
        descripcion.textContent = reporte.description;

        const fecha = document.createElement("small");
        fecha.className = "main__report-date";

        const textoFecha = reporte.createdAt
            ? new Date(reporte.createdAt).toLocaleString("es-BO")
            : "Fecha no disponible";

        fecha.textContent = reporte.author
            ? "Por " + reporte.author + " · " + textoFecha
            : textoFecha;

        const eliminar = document.createElement("button");
        eliminar.type = "button";
        eliminar.className = "main__report-delete";
        eliminar.textContent = "Eliminar";
        eliminar.setAttribute("aria-label", "Eliminar este reporte");

        eliminar.addEventListener("click", function () {
            eliminarReporte(reporte);
        });

        elemento.appendChild(titulo);
        elemento.appendChild(descripcion);
        elemento.appendChild(fecha);
        elemento.appendChild(eliminar);

        reportsList.appendChild(elemento);
    });
}


function eliminarReporte(reporte) {
    reportes = reportes.filter(function (item) {
        return item !== reporte;
    });

    try {
        localStorage.setItem("trama-reportes", JSON.stringify(reportes));
    } catch (error) {
        cambiarEstado("No se pudo actualizar el almacenamiento del navegador.");
        return;
    }

    actualizarCapas();

    if (puntoSeleccionado) {
        mostrarReportesCercanos(
            L.latLng(puntoSeleccionado.lat, puntoSeleccionado.lng)
        );
    }

    cambiarEstado("Reporte eliminado.");
}


function seleccionarPunto(latlng, informacion = {}, consultarDireccion = true) {
    puntoSeleccionado = {
        lat: latlng.lat,
        lng: latlng.lng,
        titulo: informacion.title || "Punto seleccionado",
        direccion: informacion.address || "Ubicación seleccionada en el mapa."
    };

    versionSeleccion++;

    const versionActual = versionSeleccion;

    emptyState.hidden = true;
    mostrarConAnimacion(locationPanel);
    mostrarConAnimacion(reportsPanel);
    communityForm.hidden = true;

    selectedTitle.textContent = informacion.title || "Punto seleccionado";

    selectedAddress.textContent =
        informacion.address || "Ubicación seleccionada en el mapa.";

    selectedCoordinates.textContent =
        "Coordenadas: " + obtenerCoordenadas(latlng);

    if (marcadorSeleccionado) {
        mapa.removeLayer(marcadorSeleccionado);
    }

    marcadorSeleccionado = L.marker(latlng).addTo(mapa);

    if (marcadorSeleccionado.getElement()) {
        marcadorSeleccionado.getElement().classList.add("main__marker-selected");
    }

    marcadorSeleccionado.on("add", function () {
        const elemento = marcadorSeleccionado.getElement();

        if (elemento) {
            elemento.classList.add("main__marker-selected");
        }
    });

    mostrarReportesCercanos(latlng);
    actualizarBotonGuardar();

    cambiarEstado("Punto seleccionado. Consulta los datos de esta zona.");

    if (consultarDireccion) {
        const parametros = new URLSearchParams({
            format: "jsonv2",
            lat: latlng.lat,
            lon: latlng.lng
        });

        const url = "https://nominatim.openstreetmap.org/reverse?" + parametros;

        consultarNominatim(url)
            .then(function (datos) {
                if (versionActual !== versionSeleccion) {
                    return;
                }

                if (datos.display_name) {
                    selectedAddress.textContent = datos.display_name;
                    puntoSeleccionado.direccion = datos.display_name;
                }
            })
            .catch(function (error) {
                if (versionActual === versionSeleccion) {
                    selectedAddress.textContent =
                        "Dirección no disponible. Puedes consultar las coordenadas.";

                    cambiarEstado(error.message);
                }
            });
    }
}


function actualizarCapas() {
    Object.values(capas).forEach(function (capa) {
        capa.clearLayers();
    });

    reportes.forEach(function (reporte) {
        const categoria = reporte.type;

        const marcador = L.circleMarker(
            [reporte.lat, reporte.lng],
            {
                radius: 8,
                color: coloresCategorias[categoria],
                fillColor: coloresCategorias[categoria],
                fillOpacity: 0.8,
                weight: 2,
                bubblingMouseEvents: false
            }
        );

        const contenido = document.createElement("section");

        const titulo = document.createElement("h3");
        titulo.textContent = nombresCategorias[categoria];

        const descripcion = document.createElement("p");
        descripcion.textContent = reporte.description;

        contenido.appendChild(titulo);
        contenido.appendChild(descripcion);

        marcador.bindPopup(contenido);

        marcador.on("click", function () {
            seleccionarPunto(
                L.latLng(reporte.lat, reporte.lng),
                {
                    title: "Reporte comunitario",
                    address: reporte.description
                },
                false
            );
        });

        capas[categoria].addLayer(marcador);
    });

    Object.keys(capas).forEach(function (categoria) {
        if (capasActivas.has(categoria)) {
            capas[categoria].addTo(mapa);
        } else {
            mapa.removeLayer(capas[categoria]);
        }
    });
}


const filtros = document.querySelectorAll(".main__filter");

filtros.forEach(function (filtro) {
    filtro.addEventListener("click", function () {
        const categoria = filtro.dataset.filter;

        if (!capas[categoria]) {
            return;
        }

        if (capasActivas.has(categoria)) {
            capasActivas.delete(categoria);
            filtro.classList.remove("main__filter--active");
            filtro.setAttribute("aria-pressed", "false");
        } else {
            capasActivas.add(categoria);
            filtro.classList.add("main__filter--active");
            filtro.setAttribute("aria-pressed", "true");
        }

        actualizarCapas();

        cambiarEstado(
            "Filtro " + nombresCategorias[categoria] +
            (capasActivas.has(categoria) ? " activado." : " desactivado.")
        );
    });
});


mapa.on("click", function (evento) {
    seleccionarPunto(evento.latlng);
});


document.getElementById("search-form").addEventListener("submit", async function (evento) {
    evento.preventDefault();

    const busqueda = document.getElementById("search-location").value.trim();

    if (!busqueda) {
        return;
    }

    cambiarEstado("Buscando ubicación...");

    const parametros = new URLSearchParams({
        format: "jsonv2",
        q: busqueda,
        countrycodes: "bo",
        limit: "1"
    });

    try {
        const resultados = await consultarNominatim(
            "https://nominatim.openstreetmap.org/search?" + parametros
        );

        if (resultados.length === 0) {
            cambiarEstado("No se encontró esa ubicación en Bolivia.");
            return;
        }

        const lugar = resultados[0];

        const latlng = L.latLng(
            Number(lugar.lat),
            Number(lugar.lon)
        );

        mapa.setView(latlng, 16);

        seleccionarPunto(latlng, {
            title: lugar.name || "Ubicación encontrada",
            address: lugar.display_name
        }, false);

    } catch (error) {
        cambiarEstado(error.message);
    }
});


document.getElementById("location-button").addEventListener("click", function () {
    if (!navigator.geolocation) {
        cambiarEstado("Tu navegador no permite obtener la ubicación.");
        return;
    }

    cambiarEstado("Consultando tu ubicación...");

    navigator.geolocation.getCurrentPosition(
        function (posicion) {
            const latlng = L.latLng(
                posicion.coords.latitude,
                posicion.coords.longitude
            );

            mapa.setView(latlng, 16);

            seleccionarPunto(latlng, {
                title: "Mi ubicación",
                address: "Ubicación proporcionada por tu dispositivo."
            }, false);
        },

        function () {
            cambiarEstado("No se pudo obtener tu ubicación. Revisa los permisos del navegador.");
        },

        {
            enableHighAccuracy: true,
            timeout: 10000
        }
    );
});


function abrirFormularioReporte() {
    if (!puntoSeleccionado) {
        seleccionarPunto(mapa.getCenter(), {
            title: "Centro del mapa",
            address: "Punto central de la vista actual."
        });
    }

    mostrarConAnimacion(communityForm);

    communityForm.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });

    reportType.focus({ preventScroll: true });
}


document.getElementById("report-at-location").addEventListener("click", function () {
    abrirFormularioReporte();
});


const botonReportar = document.getElementById("report-button");

if (botonReportar) {
    botonReportar.addEventListener("click", abrirFormularioReporte);
}


document.getElementById("cancel-report").addEventListener("click", function () {
    communityForm.reset();
    communityForm.hidden = true;
});


communityForm.addEventListener("submit", function (evento) {
    evento.preventDefault();

    if (!puntoSeleccionado) {
        cambiarEstado("Selecciona una ubicación antes de publicar.");
        return;
    }

    const categoria = reportType.value;
    const descripcion = reportDescription.value.trim();

    if (!nombresCategorias[categoria] || !descripcion) {
        cambiarEstado("Completa los datos del reporte.");
        return;
    }

    const nuevoReporte = {
        id: Date.now(),
        type: categoria,
        description: descripcion,
        lat: puntoSeleccionado.lat,
        lng: puntoSeleccionado.lng,
        author: sesion ? sesion.name : "",
        createdAt: new Date().toISOString()
    };

    reportes.unshift(nuevoReporte);

    try {
        localStorage.setItem("trama-reportes", JSON.stringify(reportes));
    } catch (error) {
        cambiarEstado("No se pudo guardar el reporte en el navegador.");
    }

    capasActivas.add(categoria);

    filtros.forEach(function (filtro) {
        if (filtro.dataset.filter === categoria) {
            filtro.classList.add("main__filter--active");
            filtro.setAttribute("aria-pressed", "true");
        }
    });

    actualizarCapas();

    mostrarReportesCercanos(
        L.latLng(puntoSeleccionado.lat, puntoSeleccionado.lng)
    );

    communityForm.reset();
    communityForm.hidden = true;

    cambiarEstado("Reporte añadido correctamente en este navegador.");
});


document.getElementById("load-tourism").addEventListener("click", async function () {
    if (!puntoSeleccionado) {
        tourismStatus.textContent =
            "Primero selecciona una ubicación en el mapa.";

        return;
    }

    tourismStatus.textContent = "Buscando atractivos cercanos...";
    tourismList.innerHTML = "";
    capaTurismo.clearLayers();

    const lat = puntoSeleccionado.lat;
    const lng = puntoSeleccionado.lng;

    const consulta = `
        [out:json][timeout:20];
        (
            node(around:2500,${lat},${lng})[tourism~"attraction|museum|viewpoint|artwork|gallery"];
            way(around:2500,${lat},${lng})[tourism~"attraction|museum|viewpoint|artwork|gallery"];
            relation(around:2500,${lat},${lng})[tourism~"attraction|museum|viewpoint|artwork|gallery"];
            node(around:2500,${lat},${lng})[historic~"monument|memorial|archaeological_site"];
            way(around:2500,${lat},${lng})[historic~"monument|memorial|archaeological_site"];
        );
        out center tags 15;
    `;

    try {
        const respuesta = await fetch(
            "https://overpass-api.de/api/interpreter?data=" +
            encodeURIComponent(consulta)
        );

        if (!respuesta.ok) {
            throw new Error("El servicio turístico no está disponible.");
        }

        const datos = await respuesta.json();

        if (!datos.elements || datos.elements.length === 0) {
            tourismStatus.textContent =
                "No se encontraron atractivos en esta zona.";

            return;
        }

        datos.elements.forEach(function (lugar) {
            const latLugar = Number(lugar.lat ?? lugar.center?.lat);
            const lngLugar = Number(lugar.lon ?? lugar.center?.lon);

            if (!Number.isFinite(latLugar) || !Number.isFinite(lngLugar)) {
                return;
            }

            const nombre = lugar.tags?.name || "Atractivo sin nombre";
            const tipo = lugar.tags?.tourism || lugar.tags?.historic || "Lugar de interés";

            const elemento = document.createElement("li");

            const boton = document.createElement("button");
            boton.type = "button";
            boton.className = "main__tourism-item";

            const titulo = document.createElement("h3");
            titulo.className = "main__tourism-item-title";
            titulo.textContent = nombre;

            const descripcion = document.createElement("p");
            descripcion.className = "main__tourism-item-description";
            descripcion.textContent = tipo;

            boton.appendChild(titulo);
            boton.appendChild(descripcion);
            elemento.appendChild(boton);

            tourismList.appendChild(elemento);

            const marcador = L.circleMarker(
                [latLugar, lngLugar],
                {
                    radius: 7,
                    color: "#3986c9",
                    fillColor: "#3986c9",
                    fillOpacity: 0.85,
                    bubblingMouseEvents: false
                }
            );

            marcador.addTo(capaTurismo);

            marcador.on("click", function () {
                mapa.setView([latLugar, lngLugar], 16);

                seleccionarPunto(
                    L.latLng(latLugar, lngLugar),
                    {
                        title: nombre,
                        address: "Atractivo turístico: " + tipo
                    },
                    false
                );
            });

            boton.addEventListener("click", function () {
                mapa.setView([latLugar, lngLugar], 16);

                seleccionarPunto(
                    L.latLng(latLugar, lngLugar),
                    {
                        title: nombre,
                        address: "Atractivo turístico: " + tipo
                    },
                    false
                );
            });
        });

        tourismStatus.textContent =
            "Se encontraron " + tourismList.children.length +
            " atractivos cercanos.";

    } catch (error) {
        tourismStatus.textContent = error.message;
    }
});


/* ---------- Menús, ciudades, guardados y diálogos ---------- */

const botonMenu = document.getElementById("menu-button");
const menuMovil = document.getElementById("mobile-menu");
const botonCiudad = document.getElementById("city-button");
const menuCiudad = document.getElementById("city-menu");
const etiquetaCiudad = document.getElementById("city-label");

const listasCiudades = [
    { lista: document.getElementById("city-list"), clase: "header__dropdown-item" },
    { lista: document.getElementById("mobile-city-list"), clase: "header__mobile-city" }
];

const dialogoGuardados = document.getElementById("saved-dialog");
const dialogoAportar = document.getElementById("contribute-dialog");
const dialogoCuenta = document.getElementById("account-dialog");
const listaGuardados = document.getElementById("saved-list");
const guardadosVacio = document.getElementById("saved-empty");
const botonGuardar = document.getElementById("save-location");
const buscador = document.getElementById("search-location");
const enlacesNavegacion = document.querySelectorAll(".header__link");
const seccionMapa = document.querySelector(".main__map-section");


function cargarGuardados() {
    try {
        const datos = JSON.parse(localStorage.getItem("trama-guardados"));

        if (!Array.isArray(datos)) {
            return [];
        }

        return datos.filter(function (lugar) {
            return (
                lugar &&
                Number.isFinite(Number(lugar.lat)) &&
                Number.isFinite(Number(lugar.lng)) &&
                typeof lugar.title === "string"
            );
        });

    } catch (error) {
        return [];
    }
}

let guardados = cargarGuardados();


function claveLugar(lat, lng) {
    return Number(lat).toFixed(5) + "," + Number(lng).toFixed(5);
}


function estaGuardado(lat, lng) {
    const clave = claveLugar(lat, lng);

    return guardados.some(function (lugar) {
        return claveLugar(lugar.lat, lugar.lng) === clave;
    });
}


function actualizarBotonGuardar() {
    if (!puntoSeleccionado) {
        return;
    }

    const guardado = estaGuardado(puntoSeleccionado.lat, puntoSeleccionado.lng);

    botonGuardar.setAttribute("aria-pressed", String(guardado));
    botonGuardar.textContent = guardado ? "★ Guardado" : "☆ Guardar";
}


function actualizarContadorGuardados() {
    document.querySelectorAll("[data-saved-count]").forEach(function (insignia) {
        insignia.textContent = guardados.length;
        insignia.hidden = guardados.length === 0;
    });
}


function persistirGuardados() {
    try {
        localStorage.setItem("trama-guardados", JSON.stringify(guardados));
    } catch (error) {
        cambiarEstado("No se pudo guardar el lugar en el navegador.");
    }

    actualizarBotonGuardar();
    actualizarContadorGuardados();
    dibujarGuardados();
}


function alternarGuardado() {
    if (!puntoSeleccionado) {
        return;
    }

    const clave = claveLugar(puntoSeleccionado.lat, puntoSeleccionado.lng);

    if (estaGuardado(puntoSeleccionado.lat, puntoSeleccionado.lng)) {
        guardados = guardados.filter(function (lugar) {
            return claveLugar(lugar.lat, lugar.lng) !== clave;
        });

        cambiarEstado("Lugar quitado de guardados.");

    } else {
        guardados.unshift({
            title: puntoSeleccionado.titulo,
            address: puntoSeleccionado.direccion,
            lat: puntoSeleccionado.lat,
            lng: puntoSeleccionado.lng,
            savedAt: new Date().toISOString()
        });

        cambiarEstado("Lugar guardado en este navegador.");
    }

    persistirGuardados();
}


function irALugar(lugar) {
    const latlng = L.latLng(lugar.lat, lugar.lng);

    mapa.setView(latlng, 16);

    seleccionarPunto(latlng, {
        title: lugar.title,
        address: lugar.address
    }, false);

    seccionMapa.scrollIntoView({ behavior: "smooth", block: "start" });
}


function dibujarGuardados() {
    listaGuardados.innerHTML = "";
    guardadosVacio.hidden = guardados.length > 0;

    guardados.forEach(function (lugar) {
        const item = document.createElement("li");
        item.className = "dialog__item";

        const ir = document.createElement("button");
        ir.type = "button";
        ir.className = "dialog__item-go";

        const titulo = document.createElement("strong");
        titulo.className = "dialog__item-title";
        titulo.textContent = lugar.title;

        const texto = document.createElement("small");
        texto.className = "dialog__item-text";
        texto.textContent =
            lugar.address || obtenerCoordenadas(L.latLng(lugar.lat, lugar.lng));

        ir.appendChild(titulo);
        ir.appendChild(texto);

        ir.addEventListener("click", function () {
            dialogoGuardados.close();
            irALugar(lugar);
        });

        const quitar = document.createElement("button");
        quitar.type = "button";
        quitar.className = "dialog__item-delete";
        quitar.textContent = "Quitar";
        quitar.setAttribute("aria-label", "Quitar " + lugar.title + " de guardados");

        quitar.addEventListener("click", function () {
            guardados = guardados.filter(function (otro) {
                return otro !== lugar;
            });

            persistirGuardados();
        });

        item.appendChild(ir);
        item.appendChild(quitar);
        listaGuardados.appendChild(item);
    });
}


function dibujarCiudades() {
    listasCiudades.forEach(function (grupo) {
        grupo.lista.innerHTML = "";

        ciudades.forEach(function (ciudad) {
            const item = document.createElement("li");
            const boton = document.createElement("button");

            boton.type = "button";
            boton.className = grupo.clase;
            boton.textContent = ciudad.nombre;

            boton.setAttribute(
                "aria-current",
                ciudad.nombre === ciudadActual.nombre ? "true" : "false"
            );

            boton.addEventListener("click", function () {
                irACiudad(ciudad);
            });

            item.appendChild(boton);
            grupo.lista.appendChild(item);
        });
    });
}


function irACiudad(ciudad) {
    ciudadActual = ciudad;
    etiquetaCiudad.textContent = ciudad.nombre + ", Bolivia";

    dibujarCiudades();
    cerrarMenus();

    mapa.flyTo([ciudad.lat, ciudad.lng], 13, { duration: 1.2 });

    cambiarEstado("Mostrando " + ciudad.nombre + ".");
}


function alternarMenuMovil(abrir) {
    const abierto = typeof abrir === "boolean" ? abrir : menuMovil.hidden;

    if (abierto) {
        alternarMenuCiudad(false);
        mostrarConAnimacion(menuMovil);
    } else {
        menuMovil.hidden = true;
    }

    botonMenu.setAttribute("aria-expanded", String(abierto));
    botonMenu.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
    botonMenu.textContent = abierto ? "✕" : "☰";
}


function alternarMenuCiudad(abrir) {
    const abierto = typeof abrir === "boolean" ? abrir : menuCiudad.hidden;

    if (abierto) {
        alternarMenuMovil(false);
        mostrarConAnimacion(menuCiudad);
    } else {
        menuCiudad.hidden = true;
    }

    botonCiudad.setAttribute("aria-expanded", String(abierto));
}


function cerrarMenus() {
    alternarMenuMovil(false);
    alternarMenuCiudad(false);
}


function marcarActivo(accion) {
    enlacesNavegacion.forEach(function (enlace) {
        enlace.classList.toggle(
            "header__link--active",
            enlace.dataset.accion === accion
        );
    });
}


function abrirDialogo(dialogo, accion) {
    if (typeof dialogo.showModal !== "function") {
        return;
    }

    if (!dialogo.open) {
        dialogo.showModal();
    }

    if (accion) {
        marcarActivo(accion);
    }
}


function ejecutarAccion(accion) {
    cerrarMenus();

    switch (accion) {
        case "explorar":
            marcarActivo("explorar");

            document.getElementById("explorar").scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

            buscador.focus({ preventScroll: true });
            break;

        case "guardados":
            dibujarGuardados();
            abrirDialogo(dialogoGuardados, "guardados");
            break;

        case "aportar":
            abrirDialogo(dialogoAportar, "aportar");
            break;

        case "cuenta":
            prepararDialogoCuenta();
            abrirDialogo(dialogoCuenta);
            break;

        case "mi-ubicacion":
            seccionMapa.scrollIntoView({ behavior: "smooth", block: "start" });
            document.getElementById("location-button").click();
            break;

        case "reportar":
            abrirFormularioReporte();
            break;
    }
}


botonMenu.addEventListener("click", function () {
    alternarMenuMovil();
});

botonCiudad.addEventListener("click", function () {
    alternarMenuCiudad();
});

botonGuardar.addEventListener("click", alternarGuardado);


[dialogoGuardados, dialogoAportar, dialogoCuenta].forEach(function (dialogo) {
    dialogo.addEventListener("click", function (evento) {
        if (evento.target === dialogo || evento.target.closest("[data-cerrar]")) {
            dialogo.close();
        }
    });

    dialogo.addEventListener("close", function () {
        marcarActivo("explorar");
    });
});


document.addEventListener("click", function (evento) {
    const disparador = evento.target.closest("[data-accion]");

    if (disparador) {
        evento.preventDefault();
        ejecutarAccion(disparador.dataset.accion);
        return;
    }

    const dentroDeMenu =
        evento.target.closest(".header__places") ||
        evento.target.closest(".header__mobile") ||
        evento.target.closest("#menu-button");

    if (!dentroDeMenu) {
        cerrarMenus();
    }
});


document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape") {
        cerrarMenus();
    }
});


/* ---------- Cuenta: registro e inicio de sesión (localStorage) ---------- */

const botonCuenta = document.getElementById("account-button");
const etiquetaCuentaMovil = document.getElementById("mobile-account-label");
const tituloCuenta = document.getElementById("account-title");
const seccionAcceso = document.getElementById("account-access");
const seccionPerfil = document.getElementById("account-profile");
const formularioCuenta = document.getElementById("account-form");
const campoNombre = document.getElementById("account-name-field");
const entradaNombre = document.getElementById("account-name");
const entradaCorreo = document.getElementById("account-email");
const entradaClave = document.getElementById("account-password");
const mensajeCuenta = document.getElementById("account-message");
const botonEnviarCuenta = document.getElementById("account-submit");
const pestanasCuenta = document.querySelectorAll(".account__tab");
const avatarPerfil = document.getElementById("account-avatar");
const nombrePerfil = document.getElementById("account-profile-name");
const correoPerfil = document.getElementById("account-profile-email");


function cargarUsuarios() {
    try {
        const datos = JSON.parse(localStorage.getItem("trama-usuarios"));

        if (!Array.isArray(datos)) {
            return [];
        }

        return datos.filter(function (usuario) {
            return (
                usuario &&
                typeof usuario.email === "string" &&
                typeof usuario.name === "string" &&
                typeof usuario.hash === "string" &&
                typeof usuario.salt === "string"
            );
        });

    } catch (error) {
        return [];
    }
}


function cargarSesion() {
    try {
        const id = localStorage.getItem("trama-sesion");

        return usuarios.find(function (usuario) {
            return String(usuario.id) === id;
        }) || null;

    } catch (error) {
        return null;
    }
}


let usuarios = cargarUsuarios();
let sesion = cargarSesion();
let modoCuenta = "ingresar";


function generarSal() {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);

    return Array.from(bytes).map(function (byte) {
        return byte.toString(16).padStart(2, "0");
    }).join("");
}


async function cifrarClave(clave, sal) {
    const texto = sal + clave;

    if (window.crypto && crypto.subtle) {
        const datos = new TextEncoder().encode(texto);
        const resumen = await crypto.subtle.digest("SHA-256", datos);

        return Array.from(new Uint8Array(resumen)).map(function (byte) {
            return byte.toString(16).padStart(2, "0");
        }).join("");
    }

    /* Respaldo para páginas abiertas sin contexto seguro. */
    let valor = 5381;

    for (const caracter of texto) {
        valor = ((valor << 5) + valor + caracter.charCodeAt(0)) | 0;
    }

    return "simple-" + valor;
}


function obtenerIniciales(nombre) {
    return nombre
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(function (palabra) {
            return palabra.charAt(0).toUpperCase();
        })
        .join("") || "?";
}


function mostrarMensajeCuenta(texto) {
    mensajeCuenta.textContent = texto;
    mensajeCuenta.hidden = !texto;
}


function cambiarModoCuenta(modo) {
    modoCuenta = modo;

    const registrando = modo === "registrar";

    pestanasCuenta.forEach(function (pestana) {
        const activa = pestana.dataset.modo === modo;

        pestana.classList.toggle("account__tab--active", activa);
        pestana.setAttribute("aria-pressed", String(activa));
    });

    campoNombre.hidden = !registrando;
    entradaNombre.required = registrando;

    entradaClave.autocomplete = registrando ? "new-password" : "current-password";

    botonEnviarCuenta.textContent = registrando ? "Crear cuenta" : "Ingresar";
    tituloCuenta.textContent = registrando ? "Crear cuenta" : "Ingresar";

    mostrarMensajeCuenta("");
}


function actualizarCuenta() {
    const conSesion = sesion !== null;

    seccionAcceso.hidden = conSesion;
    seccionPerfil.hidden = !conSesion;

    botonCuenta.classList.toggle("header__account--user", conSesion);

    if (conSesion) {
        const iniciales = obtenerIniciales(sesion.name);

        botonCuenta.textContent = iniciales;
        botonCuenta.setAttribute("aria-label", "Mi cuenta: " + sesion.name);

        etiquetaCuentaMovil.textContent = "☺ Mi cuenta (" + sesion.name + ")";

        avatarPerfil.textContent = iniciales;
        nombrePerfil.textContent = sesion.name;
        correoPerfil.textContent = sesion.email;

        tituloCuenta.textContent = "Mi cuenta";

    } else {
        botonCuenta.textContent = "Ingresar";
        botonCuenta.setAttribute("aria-label", "Ingresar o crear una cuenta");

        etiquetaCuentaMovil.textContent = "☺ Ingresar o crear cuenta";

        cambiarModoCuenta(modoCuenta);
    }
}


function prepararDialogoCuenta() {
    formularioCuenta.reset();
    mostrarMensajeCuenta("");
    actualizarCuenta();
}


function iniciarSesion(usuario) {
    sesion = usuario;

    try {
        localStorage.setItem("trama-sesion", String(usuario.id));
    } catch (error) {
        cambiarEstado("No se pudo recordar la sesión en este navegador.");
    }

    actualizarCuenta();
    formularioCuenta.reset();
    dialogoCuenta.close();

    cambiarEstado("Sesión iniciada como " + usuario.name + ".");
}


function cerrarSesion() {
    sesion = null;

    try {
        localStorage.removeItem("trama-sesion");
    } catch (error) {
        /* La sesión ya se cerró en pantalla. */
    }

    cambiarModoCuenta("ingresar");
    actualizarCuenta();
    dialogoCuenta.close();

    cambiarEstado("Sesión cerrada.");
}


pestanasCuenta.forEach(function (pestana) {
    pestana.addEventListener("click", function () {
        cambiarModoCuenta(pestana.dataset.modo);
    });
});


formularioCuenta.addEventListener("submit", async function (evento) {
    evento.preventDefault();

    const correo = entradaCorreo.value.trim().toLowerCase();
    const clave = entradaClave.value;

    if (!correo || clave.length < 6) {
        mostrarMensajeCuenta("Escribe un correo y una contraseña de al menos 6 caracteres.");
        return;
    }

    if (modoCuenta === "registrar") {
        const nombre = entradaNombre.value.trim();

        if (!nombre) {
            mostrarMensajeCuenta("Escribe tu nombre.");
            return;
        }

        const existe = usuarios.some(function (usuario) {
            return usuario.email === correo;
        });

        if (existe) {
            mostrarMensajeCuenta("Ya existe una cuenta con ese correo. Prueba a ingresar.");
            return;
        }

        const sal = generarSal();

        const nuevoUsuario = {
            id: Date.now(),
            name: nombre,
            email: correo,
            salt: sal,
            hash: await cifrarClave(clave, sal),
            createdAt: new Date().toISOString()
        };

        usuarios.push(nuevoUsuario);

        try {
            localStorage.setItem("trama-usuarios", JSON.stringify(usuarios));
        } catch (error) {
            usuarios.pop();
            mostrarMensajeCuenta("No se pudo guardar la cuenta en este navegador.");
            return;
        }

        iniciarSesion(nuevoUsuario);
        return;
    }

    const usuario = usuarios.find(function (item) {
        return item.email === correo;
    });

    if (!usuario || await cifrarClave(clave, usuario.salt) !== usuario.hash) {
        mostrarMensajeCuenta("Correo o contraseña incorrectos.");
        return;
    }

    iniciarSesion(usuario);
});


document.getElementById("logout-button").addEventListener("click", cerrarSesion);


etiquetaCiudad.textContent = ciudadActual.nombre + ", Bolivia";

dibujarCiudades();
dibujarGuardados();
actualizarContadorGuardados();
actualizarCuenta();
actualizarCapas();

window.addEventListener("resize", function () {
    mapa.invalidateSize();

    if (window.innerWidth >= 769) {
        alternarMenuMovil(false);
    }
});
