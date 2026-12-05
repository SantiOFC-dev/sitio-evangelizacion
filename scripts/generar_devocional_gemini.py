#!/usr/bin/env python3
"""
Generador de Devocionales Diarios con Google Gemini para Pulso de Fe (AuraFlow Tech).
Genera una reflexión bíblica profunda con aplicación práctica y oración corta,
y opcionalmente la envía por WhatsApp vía Wabot.
"""

import os
import sys
import json
import sqlite3
import urllib.request
from google import genai
from google.genai import types

WABOT_URL = os.environ.get("WABOT_URL", "http://127.0.0.1:8001")
CONFIG_PATH = "/root/sitio-evangelizacion/data/whatsapp-grupos.json"

def get_api_key():
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        for db_path, query in [
            ("/root/sitio-evangelizacion/data/evangelizacion.db", "SELECT value FROM config WHERE key='gemini_api_key'"),
            ("/root/aura-agent-framework/aura_agents.db", "SELECT value FROM settings WHERE key='gemini_api_key'"),
        ]:
            if os.path.exists(db_path):
                try:
                    conn = sqlite3.connect(db_path)
                    c = conn.cursor()
                    c.execute(query)
                    row = c.fetchone()
                    conn.close()
                    if row and str(row[0]).strip():
                        return str(row[0]).strip()
                except Exception:
                    pass
    return key

def generar_devocional(tema: str = "") -> dict:
    key = get_api_key()
    if not key:
        raise ValueError("GEMINI_API_KEY no disponible.")

    client = genai.Client(api_key=key)
    tema_prompt = f"sobre el tema '{tema}'" if tema else "sobre la paz, la fe, la confianza en Dios o la perseverancia"
    
    prompt = (
        f"Eres el pastor y redactor devocional de 'Pulso de Fe' (ministerio cristiano). "
        f"Escribe un devocional edificante y cálido {tema_prompt}.\n\n"
        "Estructura obligatoria en formato JSON con estas claves exactas:\n"
        "- titulo: Título inspirador (corto)\n"
        "- pasaje: Cita bíblica (ej: Filipenses 4:6-7)\n"
        "- versiculo: Texto bíblico textual (en versión Reina Valera 1960)\n"
        "- reflexion: Reflexión pastoral clara y profunda (máximo 120 palabras)\n"
        "- oracion: Oración breve para declarar hoy (máximo 40 palabras)\n"
    )

    candidate_models = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-flash"]
    last_err = None
    for model_name in candidate_models:
        try:
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.7,
                    max_output_tokens=600
                )
            )
            raw = (resp.text or "").strip()
            if raw.startswith("```"):
                lines = raw.splitlines()
                if lines and lines[0].startswith("```"):
                    lines = lines[1:]
                if lines and lines[-1].startswith("```"):
                    lines = lines[:-1]
                raw = "\n".join(lines).strip()
            return json.loads(raw)
        except Exception as e:
            last_err = e
            continue
    raise RuntimeError(f"No se pudo generar el devocional con ningún modelo: {last_err}")

def formatear_mensaje_whatsapp(data: dict) -> str:
    return (
        f"📖 *PULSO DE FE — Devocional Diario*\n\n"
        f"✨ *{data.get('titulo', 'Palabra de Vida')}*\n\n"
        f"📜 *{data.get('pasaje', '')}* (RV1960)\n"
        f"_{data.get('versiculo', '')}_\n\n"
        f"💡 *Reflexión:*\n{data.get('reflexion', '')}\n\n"
        f"🙏 *Oración del Día:*\n_{data.get('oracion', '')}_\n\n"
        f"🕊️ https://pulsodefe.org\n"
        f"_Ministerio de Evangelización & Fe_"
    )

def main():
    tema = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else ""
    dry_run = "--dry-run" in sys.argv or "--test" in sys.argv

    print("Generando devocional con Google Gemini...")
    devocional = generar_devocional(tema)
    mensaje = formatear_mensaje_whatsapp(devocional)

    print("\n--- DEVOCIONAL GENERADO CON ÉXITO ---\n")
    print(mensaje)
    print("\n--------------------------------------")

    if dry_run or len(sys.argv) == 1:
        print("\nModo vista previa. Para enviar a WhatsApp usa: python3 generar_devocional_gemini.py --enviar")
        return

    if "--enviar" in sys.argv:
        jids = []
        if os.path.exists(CONFIG_PATH):
            try:
                with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                    cfg = json.load(f)
                    jids = cfg.get("jids", [])
            except Exception:
                pass
        
        target = os.environ.get("TARGET_PHONE", "50689418680@s.whatsapp.net")
        if target not in jids:
            jids.append(target)

        for jid in jids:
            try:
                req = urllib.request.Request(
                    f"{WABOT_URL}/api/chat/send",
                    data=json.dumps({"jid": jid, "text": mensaje}).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST"
                )
                with urllib.request.urlopen(req, timeout=8) as r:
                    print(f"✓ Enviado exitosamente a {jid}")
            except Exception as e:
                print(f"Error enviando a {jid}: {e}")

if __name__ == "__main__":
    main()
