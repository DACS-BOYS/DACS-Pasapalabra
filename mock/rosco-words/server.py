import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


WORDS = [
    {"word": "árbol", "definition": "A perennial woody plant"},
    {"word": "barco", "definition": "A vessel used for transport by water"},
    {"word": "casa", "definition": "A building used as a place to live"},
    {"word": "dado", "definition": "A small cube used in games"},
    {"word": "elefante", "definition": "A large mammal with a trunk"},
    {"word": "flor", "definition": "The seed-bearing part of a plant"},
    {"word": "gato", "definition": "A small domesticated feline"},
    {"word": "hielo", "definition": "Frozen water"},
    {"word": "isla", "definition": "A piece of land surrounded by water"},
    {"word": "jirafa", "definition": "A tall African mammal with a long neck"},
    {"word": "kiwi", "definition": "A small flightless bird native to New Zealand"},
    {"word": "luna", "definition": "The natural satellite of Earth"},
    {"word": "mesa", "definition": "A piece of furniture with a flat top"},
    {"word": "nube", "definition": "A visible mass of water droplets in the sky"},
    {"word": "ñandú", "definition": "A large flightless bird native to South America"},
    {"word": "oso", "definition": "A large, strong mammal"},
    {"word": "perro", "definition": "A domesticated canine"},
    {"word": "queso", "definition": "A food made from milk"},
    {"word": "ratón", "definition": "A small rodent"},
    {"word": "sol", "definition": "The star at the center of the Solar System"},
    {"word": "tren", "definition": "A series of connected railway vehicles"},
    {"word": "uva", "definition": "A small fruit that grows in bunches"},
    {"word": "vela", "definition": "A wax cylinder with a wick"},
    {"word": "wifi", "definition": "A technology for wireless networking"},
    {"word": "xilófono", "definition": "A musical instrument with wooden bars"},
    {"word": "yate", "definition": "A recreational boat"},
    {"word": "zapato", "definition": "An item of footwear"},
]


class RoscoWordsHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/api/palabra/lista":
            self.send_error(404, "Not Found")
            return

        payload = json.dumps(WORDS, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 9002), RoscoWordsHandler).serve_forever()
