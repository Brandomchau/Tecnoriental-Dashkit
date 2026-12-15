"""
Genera data/images.json con la lista de fotos de:
  img/productos/      (fotos normales)
  img/productos-ia/   (fotos en formato IA)

Es la opción de respaldo para el selector de fotos del admin
(si no puedes usar "Conectar carpeta", que funciona en Chrome y Edge).

Uso:  python actualizar-fotos.py
"""
import json
import os

base = os.path.dirname(os.path.abspath(__file__))
exts = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg")


def listar(carpeta):
    ruta = os.path.join(base, "img", carpeta)
    os.makedirs(ruta, exist_ok=True)
    return sorted(
        f for f in os.listdir(ruta)
        if f.lower().endswith(exts) and not f.startswith(".")
    )


data = {"normal": listar("productos"), "ia": listar("productos-ia")}

os.makedirs(os.path.join(base, "data"), exist_ok=True)
with open(os.path.join(base, "data", "images.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

print(f"Listo: {len(data['normal'])} fotos normales y {len(data['ia'])} IA en data/images.json")
