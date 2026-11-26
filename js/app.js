import { initializeApp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import {
    getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
    GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import {
    getFirestore, collection, doc, query, where,
    onSnapshot, setDoc, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBMck_SSXFChdkbr-DAovo2FUUf-3CkUSY",
    authDomain: "post-its-a2c4e.firebaseapp.com",
    projectId: "post-its-a2c4e",
    storageBucket: "post-its-a2c4e.firebasestorage.app",
    messagingSenderId: "1005354149221",
    appId: "1:1005354149221:web:1a73a7c6be06c37e0e6d8c"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();


//===================================
//Obstención del tablero
//===================================
const main = document.getElementById("tablero");
console.log("APP.JS FUNCIONA, por fiiin!!");

//===================================================
//Obtener post-its en firebase (solo los del usuario)
//===================================================
let user = null;
let cargando = false;   // evita crear dos escuchas a la vez
let detenerEscucha = null;

function cargarNotas() {
    if (cargando || !user) return;
    cargando = true;

    const consulta = query(collection(db, "postits"), where("uid", "==", user.uid));

    detenerEscucha = onSnapshot(consulta, (resultado) => {
        main.querySelectorAll(".postit").forEach(postit => postit.remove());

        resultado.forEach((documento) => {
            const datos = documento.data();

            if (datos.ID === "crearPostit") {
                let boton = document.getElementById("crearPostit");
                boton.style.left = datos.coordenadaX + "px";
                boton.style.top = datos.coordenadaY + "px";
                return;
            }

            const postit = document.createElement("div");
            postit.dataset.id = documento.id;
            postit.className = "postit " + datos.color;
            postit.textContent = datos.texto;
            postit.style.left = datos.coordenadaX + "px";
            postit.style.top = datos.coordenadaY + "px";
            main.appendChild(postit);
        });
    }, (error) => console.log(error));
}

//===================================
//Mostrar y ocultar formulario
//===================================
let click = 0;

function click_button() {
    const contenedor = document.querySelector('.formulario');
    click++;
    if (click > 1) click = 0;

    if (click === 1) contenedor.classList.add('modo-flex');
    else contenedor.classList.remove('modo-flex');
}
window.click_button = click_button;   // el HTML lo llama con onclick

//====================================
//Variables para mover los post-its
//====================================
let postitSeleccionado = null;
let posicionInicialX = 0;
let posicionInicialY = 0;
let offsetX = 0;
let offsetY = 0;
let tiempoInicio = 0;

//====================================
//Obtener elemento mediante pointerdown
//====================================
main.addEventListener("pointerdown", function(event) {
    let elemento = event.target.closest(".postit, #crearPostit");

    if (elemento) {
        postitSeleccionado = elemento;
        posicionInicialX = elemento.offsetLeft;
        posicionInicialY = elemento.offsetTop;
        offsetX = event.clientX - elemento.offsetLeft;
        offsetY = event.clientY - elemento.offsetTop;
        tiempoInicio = Date.now();
        main.setPointerCapture(event.pointerId);
    }
});

//====================================
//Mover postits con pointermove
//====================================
main.addEventListener("pointermove", function(event) {
    if (postitSeleccionado !== null) {
        let x = event.clientX - offsetX;
        let y = event.clientY - offsetY;
        postitSeleccionado.style.left = x + "px";
        postitSeleccionado.style.top = y + "px";
    }
});

// Preguntado a la IA:
// Por repasar...
main.addEventListener("pointerup", function() {
    if (postitSeleccionado === null) return;

    let movimientoX = postitSeleccionado.offsetLeft - posicionInicialX;
    let movimientoY = postitSeleccionado.offsetTop - posicionInicialY;
    let tiempo = Date.now() - tiempoInicio;

    if (postitSeleccionado.classList.contains("postit") && Math.abs(movimientoX) > 80 && Math.abs(movimientoX) > Math.abs(movimientoY) && tiempo < 500) {
        let confirmar = confirm("¿Quieres eliminar este post-it?");

        if (confirmar) {
            deleteDoc(doc(db, "postits", postitSeleccionado.dataset.id));
        } else {
            postitSeleccionado.style.transition = "left 0.3s, top 0.3s";
            postitSeleccionado.style.left = posicionInicialX + "px";
            postitSeleccionado.style.top = posicionInicialY + "px";
            setTimeout(() => postitSeleccionado.style.transition = "", 300);
        }

        postitSeleccionado = null;
        return;
    }

    let x = postitSeleccionado.offsetLeft;
    let y = postitSeleccionado.offsetTop;

    if (postitSeleccionado.id === "crearPostit") {
        setDoc(doc(db, "postits", "boton_" + user.uid), {
            ID: "crearPostit",
            uid: user.uid,
            coordenadaX: x,
            coordenadaY: y
        }, { merge: true });
    } else {
        updateDoc(doc(db, "postits", postitSeleccionado.dataset.id), {
            coordenadaX: x,
            coordenadaY: y
        });
    }

    postitSeleccionado = null;
});

//===============================================================================================================================================================================
// Función al aplicar doble click en el postit y editar el texto // preguntado a la IA: ¿Cómo puedo editar el texto de un post-it al hacer doble clic en él?
//===============================================================================================================================================================================
let ultimoToque = 0;
let ultimoPostit = null;
let postitTocado = null;
let inicioX = 0;
let inicioY = 0;

main.addEventListener("pointerdown", function(event) {
    postitTocado = event.target.closest(".postit");
    inicioX = event.clientX;
    inicioY = event.clientY;
});

main.addEventListener("pointerup", function(event) {
    if (event.pointerType !== "touch" || postitTocado === null) return;

    let movimiento = Math.abs(event.clientX - inicioX) + Math.abs(event.clientY - inicioY);

    if (movimiento > 10) {
        ultimoToque = 0;
        postitTocado = null;
        return;
    }

    let tiempo = Date.now();

    if (tiempo - ultimoToque < 400 && ultimoPostit === postitTocado) {
        let texto = prompt("Nuevo texto:", postitTocado.textContent);

        if (texto !== null && texto.trim() !== "") {
            let colorActual = Array.from(postitTocado.classList).find(clase => clase !== "postit");
            let color = prompt("Nuevo color: amarillo, rosa, azul o verde", colorActual);
            let colores = ["amarillo", "rosa", "azul", "verde"];

            if (color === null || !colores.includes(color)) color = colorActual;

            updateDoc(doc(db, "postits", postitTocado.dataset.id), {
                texto: texto,
                color: color
            });
        }
        ultimoToque = 0;
    } else {
        ultimoToque = tiempo;
    }

    ultimoPostit = postitTocado;
    postitTocado = null;
});

//====================================================
// Función: agregar postits
//====================================================
const formulario = document.getElementById("formulario");

formulario.addEventListener("submit", function(event) {
    event.preventDefault();

    let texto = document.getElementById("texto").value.trim();
    let color = document.getElementById("opciones").value;

    if (texto === "" || !user) return;

    let x = main.clientWidth / 2 - 75;
    let y = main.clientHeight / 2 - 75;
    let nuevoPostit = doc(collection(db, "postits"));

    setDoc(nuevoPostit, {
        id: nuevoPostit.id,
        uid: user.uid,
        texto: texto,
        color: color,
        coordenadaX: x,
        coordenadaY: y,
        fechaCreacion: new Date()
    }).then(() => {
        formulario.reset();
        formulario.classList.remove("modo-flex");
        click = 0;
    }).catch(error => console.log(error));
});

//===================================
// LOGIN Y REGISTRO
//===================================
const panelSesion = document.getElementById("panelSesion");
const botonSesion = document.getElementById("botonSesion");
const errorSesion = document.getElementById("errorSesion");
const correo = document.getElementById("correo");
const password = document.getElementById("password");

//===================================
// REGISTRO 
//===================================
document.getElementById("registrar").addEventListener("click", () => {
    createUserWithEmailAndPassword(auth, correo.value, password.value).then((userCredential) => {
            user = userCredential.user;
            console.log("Usuario registrado:", user.email);
        }).catch((error) => {
            errorSesion.textContent = error.code;
            console.log(error.message);
        });
});

//===============================
// LOGIN con correo y contraseña
//===============================
document.getElementById("entrar").addEventListener("click", () => {
    signInWithEmailAndPassword(auth, correo.value, password.value).then((userCredential) => {
            user = userCredential.user;
            console.log("Sesión iniciada:", user.email);
            cargarNotas();
        }).catch((error) => {
            errorSesion.textContent = error.code;
            console.log(error.message);
        });
});

//====================================
// LOGIN con Google 
//====================================
document.getElementById("entrarGoogle").addEventListener("click", () => {
    signInWithPopup(auth, provider).then((result) => {
            user = result.user;
            console.log("Sesión con Google:", user.displayName);
            cargarNotas();
        }).catch((error) => {
            errorSesion.textContent = error.code;
            console.log(error.message);
        });
});

//====================================
// CERRAR SESIÓN 
//====================================
botonSesion.addEventListener("click", () => {
    signOut(auth)
        .then(() => console.log("Sesión cerrada"))
        .catch((error) => console.log(error.code));
});

//======================================================================================
// Firebase llama a esta función al cargar la página y cada vez que alguien entra o sale
//======================================================================================
// Estado de la sesión
onAuthStateChanged(auth, usr => {
    if (usr) {
        user = usr;
        panelSesion.classList.add("oculto");
        main.classList.remove("oculto");
        botonSesion.classList.remove("oculto");
        errorSesion.textContent = "";
        correo.value = "";
        password.value = "";
        cargarNotas();   // también al recargar la página
    } else {
        if (detenerEscucha) detenerEscucha();
        cargando = false;
        user = null;
        panelSesion.classList.remove("oculto");
        main.classList.add("oculto");
        botonSesion.classList.add("oculto");
        main.querySelectorAll(".postit").forEach(postit => postit.remove());
    }
});
