
/* =====================================
   ALLIANCE - APLICACION COMPLETA
===================================== */

// IDENTIFICADORES BLUETOOTH
const SERVICE_UUID =
    "4fafc201-1fb5-459e-8fcc-c5c9c331914b";

const CHARACTERISTIC_UUID =
    "beb5483e-36e1-4688-b7f5-ea07361b26a8";

// VARIABLES BLUETOOTH
let dispositivo = null;
let caracteristica = null;

// ELEMENTOS DE LA PAGINA
const botonesNavegacion =
    document.querySelectorAll(".nav-button");

const tarjetas =
    document.querySelectorAll(".feature-card");

const pantallas =
    document.querySelectorAll(".page");

const botonMiEspacio =
    document.getElementById("btn-mi-espacio");

const botonCompartir =
    document.getElementById("share-location");

const mensajeUbicacion =
    document.getElementById("location-feedback");

const botonAlerta =
    document.getElementById("simulate-alert");

const mensajeAlerta =
    document.getElementById("alert-feedback");

const botonConectar =
    document.getElementById("connect-device");

const estadoBluetooth =
    document.getElementById("ble-status");

// =====================================
// CAMBIAR DE PANTALLA
// =====================================

function cambiarPantalla(nombre) {

    const destino = document.getElementById(nombre);

    if (!destino) return;

    pantallas.forEach(pagina => {
        pagina.classList.toggle(
            "active",
            pagina === destino
        );
    });

    botonesNavegacion.forEach(boton => {
        boton.classList.toggle(
            "active",
            boton.dataset.page === nombre
        );
    });
}

// NAVEGACION DEL MENU
botonesNavegacion.forEach(boton => {

    boton.addEventListener("click", () => {
        cambiarPantalla(boton.dataset.page);
    });

});

// NAVEGACION DE TARJETAS
tarjetas.forEach(tarjeta => {

    tarjeta.addEventListener("click", () => {
        cambiarPantalla(tarjeta.dataset.page);
    });

});

// ABRIR MI ESPACIO
if (botonMiEspacio) {

    const abrirMiEspacio = () => {
        cambiarPantalla("mi-espacio");
    };

    botonMiEspacio.addEventListener(
        "click",
        abrirMiEspacio
    );

    botonMiEspacio.addEventListener(
        "keydown",
        evento => {

            if (
                evento.key === "Enter" ||
                evento.key === " "
            ) {
                evento.preventDefault();
                abrirMiEspacio();
            }

        }
    );
}

// =====================================
// SONIDOS DE ALLIANCE
// =====================================

function reproducirSonido(tipo) {

    const AudioContexto =
        window.AudioContext ||
        window.webkitAudioContext;

    if (!AudioContexto) return;

    const audio = new AudioContexto();

    function tono(
        frecuencia,
        inicio,
        duracion,
        volumen = 0.07
    ) {

        const oscilador = audio.createOscillator();
        const ganancia = audio.createGain();

        oscilador.type = "sine";
        oscilador.frequency.value = frecuencia;

        ganancia.gain.setValueAtTime(
            0,
            audio.currentTime + inicio
        );

        ganancia.gain.linearRampToValueAtTime(
            volumen,
            audio.currentTime + inicio + 0.02
        );

        ganancia.gain.linearRampToValueAtTime(
            0,
            audio.currentTime + inicio + duracion
        );

        oscilador.connect(ganancia);
        ganancia.connect(audio.destination);

        oscilador.start(audio.currentTime + inicio);

        oscilador.stop(
            audio.currentTime + inicio + duracion
        );
    }

    if (tipo === "ubicacion") {

        tono(880, 0, 0.12);
        tono(1175, 0.13, 0.16);

    } else if (tipo === "alerta") {

        tono(660, 0, 0.18);
        tono(880, 0.22, 0.18);
        tono(1046, 0.44, 0.25);

    }

    audio.resume().catch(() => {});

    window.setTimeout(() => {
        audio.close().catch(() => {});
    }, 1200);
}

// =====================================
// OBTENER UBICACION DEL TELEFONO
// =====================================

if (botonCompartir && mensajeUbicacion) {

    botonCompartir.addEventListener("click", () => {

        mensajeUbicacion.textContent =
            "Solicitando permiso para consultar ubicación...";

        if (!navigator.geolocation) {

            mensajeUbicacion.textContent =
                "Este navegador no permite consultar la ubicación.";

            return;
        }

        navigator.geolocation.getCurrentPosition(

            posicion => {

                reproducirSonido("ubicacion");

                const latitud =
                    posicion.coords.latitude.toFixed(5);

                const longitud =
                    posicion.coords.longitude.toFixed(5);

                mensajeUbicacion.textContent =
                    `Ubicación obtenida: ${latitud}, ${longitud}. ` +
                    "Solo se muestra en este dispositivo; aún no se comparte.";

                const mapa =
                    document.querySelector(".map-caption");

                if (mapa) {
                    mapa.textContent =
                        "Ubicación actual obtenida";
                }

            },

            error => {

                const mensajes = {
                    1: "Permiso de ubicación denegado. Revisa los permisos del navegador.",
                    2: "No fue posible determinar la ubicación. Intenta de nuevo.",
                    3: "La solicitud tardó demasiado. Intenta de nuevo."
                };

                mensajeUbicacion.textContent =
                    mensajes[error.code] ||
                    "No se pudo obtener la ubicación.";
            },

            {
                enableHighAccuracy: true,
                timeout: 12000,
                maximumAge: 0
            }
        );

    });
}

// =====================================
// CONEXION BLUETOOTH CON ESP32
// =====================================

async function conectarAlliance() {

    if (!navigator.bluetooth) {

        estadoBluetooth.textContent =
            "Bluetooth BLE no está disponible. Abre Alliance en Chrome para Android mediante HTTPS.";

        return;
    }

    try {

        estadoBluetooth.textContent =
            "Buscando dispositivo Alliance...";

        // BUSCAR EL ESP32
        dispositivo =
            await navigator.bluetooth.requestDevice({

                filters: [
                    { name: "Alliance_Wearable" }
                ],

                optionalServices: [SERVICE_UUID]

            });

        // DETECTAR DESCONEXION
        dispositivo.addEventListener(
            "gattserverdisconnected",
            desconectarAlliance
        );

        estadoBluetooth.textContent =
            "Dispositivo encontrado. Conectando...";

        // CONECTAR AL SERVIDOR BLE
        const servidor =
            await dispositivo.gatt.connect();

        // BUSCAR EL SERVICIO
        const servicio =
            await servidor.getPrimaryService(
                SERVICE_UUID
            );

        // BUSCAR LA CARACTERISTICA
        caracteristica =
            await servicio.getCharacteristic(
                CHARACTERISTIC_UUID
            );

        // ACTIVAR NOTIFICACIONES
        await caracteristica.startNotifications();

        // ESCUCHAR MENSAJES DEL ESP32
        caracteristica.addEventListener(
            "characteristicvaluechanged",
            recibirMensaje
        );

        estadoBluetooth.textContent =
            "Alliance conectado correctamente.";

        botonConectar.textContent =
            "Dispositivo conectado";

        console.log(
            "Bluetooth conectado correctamente."
        );

    } catch (error) {

        console.error(
            "Error Bluetooth:",
            error
        );

        caracteristica = null;

        if (error.name === "NotFoundError") {

            estadoBluetooth.textContent =
                "No se seleccionó ningún dispositivo.";

        } else {

            estadoBluetooth.textContent =
                "No se pudo conectar. Comprueba que el ESP32 esté encendido y que su código BLE esté cargado.";
        }
    }
}

// BOTON PARA CONECTAR
if (botonConectar) {

    botonConectar.addEventListener(
        "click",
        conectarAlliance
    );

}

// =====================================
// RECIBIR MENSAJE DEL ESP32
// =====================================

function recibirMensaje(evento) {

    const valor = evento.target.value;

    const mensaje =
        new TextDecoder().decode(valor).trim();

    console.log(
        "Mensaje recibido:",
        mensaje
    );

    if (mensaje === "ALERTA_ALLIANCE") {

        activarAlertaFisica();

    }
}

// =====================================
// ACTIVAR ALERTA FISICA
// =====================================

function activarAlertaFisica() {

    cambiarPantalla("alerta");

    reproducirSonido("alerta");

    mensajeAlerta.textContent =
        "¡ALERTA ALLIANCE! Se recibió una solicitud de ayuda desde el dispositivo físico.";

    mensajeAlerta.style.color = "#a34b42";

    if (navigator.vibrate) {

        navigator.vibrate([
            300,
            150,
            300
        ]);

    }

    console.log(
        "Alerta física recibida desde Alliance."
    );
}

// =====================================
// DESCONECTAR ESP32
// =====================================

function desconectarAlliance() {

    caracteristica = null;

    estadoBluetooth.textContent =
        "Alliance se ha desconectado.";

    botonConectar.textContent =
        "Conectar dispositivo Alliance";

    console.log(
        "Bluetooth desconectado."
    );
}

// =====================================
// PRUEBA MANUAL DE LA PAGINA
// =====================================

if (botonAlerta && mensajeAlerta) {

    botonAlerta.addEventListener("click", () => {

        reproducirSonido("alerta");

        mensajeAlerta.textContent =
            "Prueba visual realizada desde la página. No se envió una alerta física.";

        mensajeAlerta.style.color =
            "#79916b";

    });

}

// =====================================
// INICIO DE ALLIANCE
// =====================================

console.log("Alliance está lista.");