#!/usr/bin/env python3
"""Génère les sons d'alarme de l'app iPhone. Mêmes motifs PROVISOIRES que web/src/platform/feedback.ts (Q-07).

Usage : python3 ios/outils/generer-sons.py
"""
import math
import pathlib
import struct
import wave

RATE = 22050
OUT = pathlib.Path(__file__).resolve().parent.parent / "ECASurveillance/Resources/Sons"

INTERMEDIATE = [(1046, 160, 0, .9), (1046, 160, 260, .9), (1046, 160, 520, .9)]
CRITICAL = [(1318, 380, 0, .9), (988, 380, 420, .9)]
START = [(784, 110, 0, .6), (1175, 160, 140, .6)]
FAILURE = [(330, 600, 0, .9), (330, 600, 900, .9)]


def render(beeps, total_ms):
    """beeps : (fréquence Hz, durée ms, départ ms, amplitude). Onde carrée avec attaque douce."""
    n = RATE * total_ms // 1000
    out = [0.0] * n
    for freq, ms, at, gain in beeps:
        start, length = RATE * at // 1000, RATE * ms // 1000
        for i in range(length):
            env = min(1.0, i / (RATE * .01), (length - i) / (RATE * .02))
            if start + i < n:
                out[start + i] = gain * env * (1 if math.sin(2 * math.pi * freq * i / RATE) >= 0 else -1)
    return out


def save(name, samples):
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(s * 32000)) for s in samples))


OUT.mkdir(parents=True, exist_ok=True)
save("alarme1", render(INTERMEDIATE, 4000))         # 10 min : salve toutes les 4 s (D-37)
save("alarme2", render(INTERMEDIATE, 2000))         # 20 min : salve toutes les 2 s (D-37)
save("critique", render(CRITICAL, 850))             # signal persistant
save("demarrage", render(START, 400))
save("defaillance", render(FAILURE, 1600))
save("silence", [0.0] * RATE)                       # garde l'app active écran verrouillé
save("notif-intermediaire", render(INTERMEDIATE, 800))
save("notif-critique", render(CRITICAL, 850) * 10)  # une notification ne boucle pas
