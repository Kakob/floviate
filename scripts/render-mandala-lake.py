#!/usr/bin/env python3
"""Prepare one seekable Lake recording for each Mandala duration and goal.

Run with Python 3, numpy and ffmpeg. By default this uses the shipping voice
clips. Optionally supply --masters DIR for original WAVs of the same name.
The WAVs must match the bundled MP3s in content, level and length.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import tempfile

import numpy as np


DIST = Path(__file__).resolve().parents[1] / 'web' / 'public' / 'coming-home'
ROOT = DIST / 'mandala'
VOICE = ROOT / 'voice'
OUT = ROOT / 'listen'
HZ = 32000
GOALS = ('alignment', 'relief', 'joy', 'belonging', 'focus', 'confidence', 'rest')
FFMPEG = ['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-threads', '1', '-filter_threads', '1']


def read(path):
    pcm = subprocess.check_output(FFMPEG + ['-i', str(path), '-ar', str(HZ),
                                           '-ac', '1', '-f', 'f32le', '-'])
    return np.frombuffer(pcm, dtype='<f4')


def energy(x):
    return np.mean(x*x, dtype='float64')


def voice(path, masters):
    clip = read(path)
    if masters:
        original = read(masters / (path.stem + '.wav'))
        if len(clip) != len(original) or energy(clip-original) > .06*energy(original):
            raise ValueError(f'{path.name} does not match its original WAV')
        clip = original
    if energy(clip) < 1e-5:
        raise ValueError(f'Silent voice clip {path.name}')
    return path.stem, clip


def sessions():
    for goal in GOALS:
        for seconds in (180, 90, 300):
            cues = [(i*seconds/6+.5, f'j-{goal}-{i+1}') for i in range(6)]
            yield f'j-{goal}-{seconds}', seconds, cues
        for p in range(1, 16):
            cues = [(.5, f'p{p}-intro'), (20.5, f'p{p}-{goal}'), (46.5, 'close')]
            yield f'p{p}-{goal}', 60, cues


def mix(bed, voices, seconds, cues):
    # Match the Lake gain, narration ducking and fades of the studio player.
    spans = [(at, at+len(voices[key])/HZ) for at, key in cues]
    breaks = {.65, seconds-2, seconds}
    for at, end in spans:
        breaks.update(t for t in (at-2.2, at, end-.6, end+1.6) if .65 < t < seconds)

    def level(t):
        distance = min(max(at-t, t-end+.6, 0) for at, end in spans)
        return .237*min(1, .56+.44*distance/2.2)*min(1, (seconds-t)/2)

    audio = np.resize(bed, seconds*HZ)
    left, gain = 0, 0
    for t in sorted(breaks):
        right, target = round(t*HZ), level(t)
        audio[left:right] *= np.linspace(gain, target, right-left, endpoint=False, dtype='float32')
        left, gain = right, target
    for at, key in cues:
        first, clip = round(at*HZ), voices[key]
        audio[first:first+len(clip)] += clip
    return audio


def render(session, bed, voices):
    name, seconds, cues = session
    audio = mix(bed, voices, seconds, cues)
    # Leave headroom for new intersample peaks introduced by MP3 encoding.
    scale = min(1.0, .84 / np.max(np.abs(audio)))
    audio *= scale
    with tempfile.TemporaryDirectory(dir=OUT) as temp:
        path = Path(temp) / (name+'.mp3')
        # A seekable output allows LAME to write timing and padding metadata.
        subprocess.run(FFMPEG + ['-f', 'f32le', '-ar', str(HZ), '-ac', '1', '-i', '-',
                                '-c:a', 'libmp3lame', '-b:a', '80k', str(path)],
                       input=audio.astype('<f4', copy=False).tobytes(), check=True)
        decoded = read(path)
        peak = np.max(np.abs(decoded))
        if len(decoded) != seconds*HZ or not (0.05 < peak < .99):
            raise ValueError(f'Invalid duration or peak for {name}: {len(decoded)/HZ}s, {peak}')
        for at, key in cues:
            start, length = round(at*HZ), len(voices[key])
            signal = decoded[start:start+length]
            if energy(signal-scale*voices[key]) > .4*energy(voices[key]):
                raise ValueError(f'Voice verification failed for {name}, {key}')
        path.replace(OUT / path.name)
    print(name, seconds, f'peak={peak:.3f}', flush=True)
    return peak


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--masters', type=Path)
    parser.add_argument('--jobs', type=int, default=4)
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    bed = read(DIST/'sounds'/'lake.mp3')
    if len(bed) != 30*HZ or energy(bed) < 1e-5:
        raise ValueError('Invalid Lake background')
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        voices = dict(pool.map(lambda p: voice(p, args.masters), sorted(VOICE.glob('*.mp3'))))
        print(f'Checked {len(voices)} voice clips.', flush=True)
        peaks = list(pool.map(lambda plan: render(plan, bed, voices), sessions()))
    print(f'Checked {len(peaks)} mixes. Highest peak {max(peaks):.3f}.')


if __name__ == '__main__':
    main()
