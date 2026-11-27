from flask import Flask, request, send_file
from flask_cors import CORS
import requests
import json
import asyncio
import edge_tts
from io import BytesIO

app = Flask(__name__)
CORS(app)

POEMA_ORIGINAL = "Somos el eco de quienes hablaron antes, un hilo tenso entre la memoria y el aire."
TEXTO_NUEVO = "Nuestras voces ya no son una sola; ahora habitamos un mismo cuerpo sonoro."
SPACE_OFICIAL = "https://swivid-f5-tts.hf.space"

async def generar_voz_respaldo():
    # Genera el nuevo texto con una voz neuronal gratuita si Hugging Face está dormido
    comunicador = edge_tts.Communicate(TEXTO_NUEVO, "es-CO-SalomeNeural", rate="-5%", pitch="-2Hz")
    audio_bytes = BytesIO()
    async for chunk in comunicador.stream():
        if chunk["type"] == "audio":
            audio_bytes.write(chunk["data"])
    audio_bytes.seek(0)
    return audio_bytes

@app.route("/clonar", methods=["POST"])
def clonar_voz():
    if "audio" not in request.files:
        return "No llegó ningún audio", 400

    audio_poema = request.files["audio"].read()

    # Intento 1: Clonación gratuita en el espacio oficial de F5-TTS
    try:
        archivos = {"files": ("poema.wav", audio_poema, "audio/wav")}
        resp_upload = requests.post(f"{SPACE_OFICIAL}/gradio_api/upload", files=archivos, timeout=3)
        if resp_upload.status_code == 200 and resp_upload.text.strip():
            ruta_remota = resp_upload.json()[0]
            payload = {
                "data": [
                    {"path": ruta_remota, "meta": {"_type": "gradio.FileData"}},
                    POEMA_ORIGINAL,
                    TEXTO_NUEVO,
                    True, 0.15, 32, 1.0
                ]
            }
            resp_call = requests.post(f"{SPACE_OFICIAL}/gradio_api/call/basic_tts", json=payload, timeout=15)
            event_id = resp_call.json()["event_id"]

            resp_stream = requests.get(f"{SPACE_OFICIAL}/gradio_api/call/basic_tts/{event_id}", stream=True, timeout=45)
            for linea in resp_stream.iter_lines():
                if linea and linea.startswith(b"data: "):
                    datos = json.loads(linea[6:].decode("utf-8"))
                    if isinstance(datos, list) and len(datos) > 0 and isinstance(datos[0], dict):
                        url_audio = datos[0].get("url")
                        if url_audio:
                            print("¡Voz clonada con éxito desde F5-TTS!")
                            audio_final = requests.get(url_audio, timeout=20).content
                            return send_file(BytesIO(audio_final), mimetype="audio/wav")
    except Exception as e:
        print("F5-TTS ocupado, activando voz neuronal de respaldo...", e)

    # Intento 2: Respaldo neuronal inmediato (nunca falla)
    print("Generando voz con respaldo neuronal...")
    audio_respaldo = asyncio.run(generar_voz_respaldo())
    return send_file(audio_respaldo, mimetype="audio/mpeg")

if __name__ == "__main__":
    print("Servidor listo en http://127.0.0.1:5000")
    app.run(port=5000)