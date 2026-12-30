# Posnetki napovedovalca: glas Artur (Piper, sl_SI), nabor posnetkov ARTUR, CC BY 4.0. Uporaba: python tools/glas.py model.onnx mapa_za_wav
import json, re, struct, subprocess, sys, wave, os, numpy as np
from piper_tts import PiperVoice, SynthesisConfig
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); V = PiperVoice.load(sys.argv[1]); O = sys.argv[2]; os.makedirs(O, exist_ok=True); L = json.load(open(R + '/tools/glas.json', encoding='utf8'))
FON = json.load(open(R + '/tools/glas_fon.json', encoding='utf8')) # popravki naglasov: kar da espeak -> prav
def fon(t): return [' '.join((lambda m: FON.get(m[1], m[1]) + m[2])(re.match(r'(.*?)([.,!?]*)$', w)) for w in ''.join(s).split(' ')) for s in V.phonemize(t)]
def say(t, c): z = np.zeros(int(22050 * 0.22), np.float32); return np.concatenate([q for s in fon(t) for q in (V.phoneme_ids_to_audio(V.phonemes_to_ids(list(s)), c), z)])
def fx(src, dst): # malo višje in hitreje, izrazitejše, z nekaj dvorane; na koncu enaka glasnost
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,asetrate=22050*1.05,aresample=24000,highpass=f=110,equalizer=f=180:t=q:w=1:g=3,equalizer=f=3200:t=q:w=1:g=3.5,acompressor=threshold=-20dB:ratio=4:attack=4:release=90:makeup=4,aecho=0.9:0.5:42|71:0.16|0.1,loudnorm=I=-15:TP=-1.2:LRA=7,aresample=24000', '-ac', '1', '-c:a', 'libopus', '-b:a', '26k', '-application', 'voip', dst], check=True)
H, B = {}, b''
for k, T in L.items():
    for i, t in enumerate(T):
        n = f'{k}{i}'; w = f'{O}/{n}.wav'
        a = say(t, SynthesisConfig(length_scale=0.98, noise_scale=0.75, noise_w_scale=0.95)); a = a / max(1e-6, np.abs(a).max()) * 0.9
        with wave.open(w, 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(22050); f.writeframes((a * 32767).astype(np.int16).tobytes())
        fx(w, f'{O}/{n}.ogg'); b = open(f'{O}/{n}.ogg', 'rb').read(); H[n] = [len(B), len(b)]; B += b
h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(R + '/assets/glas.bin', 'wb').write(struct.pack('<I', len(h)) + h + B); print(len(H), 'stavkov', len(B), 'B')
