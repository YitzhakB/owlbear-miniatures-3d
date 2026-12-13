#!/usr/bin/env python3
"""Servidor local de la extensión, sin dependencias externas."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser
root=Path(__file__).resolve().parent/'extension'
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin','*')
        super().end_headers()
if not (root/'manifest.json').is_file():
    raise SystemExit('No se encontró la carpeta extension junto al servidor.')
try:
    server=ThreadingHTTPServer(('127.0.0.1',5173),partial(Handler,directory=str(root)))
except OSError as exc:
    raise SystemExit(f'No se pudo abrir el puerto 5173: {exc}')
print('Mesa: http://localhost:5173/')
print('Instalar en Owlbear: http://localhost:5173/manifest.json')
print('Mantén esta ventana abierta. Ctrl+C para detener.')
webbrowser.open('http://localhost:5173/')
try: server.serve_forever()
except KeyboardInterrupt: pass
finally: server.server_close()
