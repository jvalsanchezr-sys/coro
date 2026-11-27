let mic, recorder, soundFile;
let estado = "esperando"; // esperando, grabando, procesando
let vocesCoro = [];
let amplitud;

const poema = "Somos el eco de quienes hablaron antes,\nun hilo tenso entre la memoria y el aire.";

function setup() {
  createCanvas(800, 500);
  textAlign(CENTER, CENTER);
  
  mic = new p5.AudioIn();
  recorder = new p5.SoundRecorder();
  recorder.setInput(mic);
  soundFile = new p5.SoundFile();
  amplitud = new p5.Amplitude();
}

function draw() {
  background(13, 13, 18);

  // Ondas concéntricas reactivas a la gran voz
  let nivel = amplitud.getLevel();
  let diametro = map(nivel, 0, 0.3, 80, 350);
  noFill();
  stroke(255, 255, 255, 60);
  strokeWeight(2);
  for (let i = 0; i < vocesCoro.length; i++) {
    ellipse(width / 2, height / 2, diametro + i * 25);
  }

  // Poema en pantalla
  fill(240);
  noStroke();
  textSize(20);
  textLeading(30);
  text(poema, width / 2, 120);

  // Estado e instrucciones
  textSize(14);
  fill(170);
  if (estado === "esperando") {
    text("Presiona [ESPACIO] para leer el poema y sumar tu voz", width / 2, height - 80);
  } else if (estado === "grabando") {
    fill(255, 90, 90);
    text("● GRABANDO... Lee el poema y presiona [ESPACIO] al terminar", width / 2, height - 80);
  } else if (estado === "procesando") {
    fill(120, 200, 255);
    text("Extrayendo timbre y tejiendo la nueva voz al coro...", width / 2, height - 80);
  }

  fill(120);
  text(`Voces en la gran voz: ${vocesCoro.length}`, width / 2, height - 45);
}

function keyPressed() {
  if (key === ' ') {
    if (estado === "esperando") {
      userStartAudio();
      mic.start(() => {
        soundFile = new p5.SoundFile();
        recorder.record(soundFile);
        estado = "grabando";
      });
    } else if (estado === "grabando") {
      recorder.stop();
      mic.stop();
      estado = "procesando";
      
      setTimeout(() => {
        enviarAudioAlServidor(soundFile.getBlob());
      }, 500);
    }
  }
}

async function enviarAudioAlServidor(audioBlob) {
  let formData = new FormData();
  formData.append("audio", audioBlob, "poema.wav");

  try {
    let respuesta = await fetch("http://127.0.0.1:5000/clonar", {
      method: "POST",
      body: formData
    });

    if (respuesta.ok) {
      let nuevoAudioBlob = await respuesta.blob();
      let urlAudio = URL.createObjectURL(nuevoAudioBlob);
      
      loadSound(urlAudio, (nuevaVoz) => {
        nuevaVoz.setVolume(0.5);
        nuevaVoz.pan(random(-0.5, 0.5));
        nuevaVoz.loop();
        vocesCoro.push(nuevaVoz);
        estado = "esperando";
      });
    } else {
      console.error("Error en el servidor:", await respuesta.text());
      estado = "esperando";
    }
  } catch (error) {
    console.error("No se pudo conectar con servidor.py:", error);
    estado = "esperando";
  }
}