import type { Attack } from './physics.ts';
import { MOVES, type GunId } from './armory.ts';
import type { Cue } from './world.ts';

type Voice = [OscillatorType, number, number, number];
const effects: Record<Cue, Voice> = {
	arrival: ['triangle', 48, 122, .55],
	ascend: ['sawtooth', 78, 316, .48],
	shatter: ['square', 420, 60, .18],
	execute: ['sawtooth', 190, 28, .45],
	land: ['triangle', 120, 60, 0.06],
	clang: ['square', 720, 180, 0.08],
	shard: ['sine', 970, 1680, 0.16],
	switch: ['square', 440, 880, 0.11],
	bounce: ['triangle', 196, 744, 0.17],
	warp: ['sine', 1840, 240, 0.32],
	blast: ['sawtooth', 110, 32, 0.2],
	jump: ['triangle', 240, 400, 0.11],
	slash: ['sawtooth', 410, 72, 0.09],
	thrust: ['sawtooth', 240, 940, 0.08],
	heave: ['triangle', 92, 210, 0.16],
	quake: ['sine', 96, 24, 0.34],
	flurry: ['square', 1180, 520, 0.045],
	reap: ['sawtooth', 620, 96, 0.2],
	burn: ['sawtooth', 190, 88, 0.07],
	frost: ['sine', 1560, 2340, 0.13],
	storm: ['square', 1720, 130, 0.09],
	rift: ['triangle', 72, 310, 0.36],
	counter: ['triangle', 420, 1740, 0.18],
	recharge: ['sine', 659, 1318, 0.21],
	dash: ['triangle', 580, 100, 0.13],
	shot: ['square', 650, 160, 0.1],
	finish: ['sawtooth', 295, 38, 0.16],
	hit: ['triangle', 150, 47, 0.09],
	hurt: ['sawtooth', 122, 42, 0.19],
	chime: ['sine', 520, 860, 0.26],
	fall: ['triangle', 220, 41, 0.55],
	warning: ['triangle', 160, 223, 0.28],
	clear: ['sine', 440, 880, 0.65]
};
const songs = [
	{ beat: 0.28, notes: [50, 57, 62, 0, 60, 57, 53, 0] },
	{ beat: 0.41, notes: [47, 0, 54, 0, 58, 57, 0, 50] },
	{ beat: 0.23, notes: [45, 0, 52, 45, 55, 0, 52, 48] },
	{ beat: 0.36, notes: [55, 62, 0, 67, 64, 0, 59, 62] },
	{ beat: 0.31, notes: [48, 55, 58, 0, 56, 51, 55, 0] },
	{ beat: 0.25, notes: [43, 50, 0, 53, 46, 0, 51, 50] }
];
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function knightAudio() {
	let context: AudioContext | null = null;
	let enabled = false;
	let lastBeat = -1;

	function set(on: boolean) {
		enabled = on;
		try {
			if (on && !context) context = new AudioContext();
			if (context && context.state !== 'closed') void (on ? context.resume() : context.suspend()).catch(() => {});
		} catch {
			enabled = false;
		}
		return enabled;
	}

	function voice([type, start, end, duration]: Voice, volume: number, delay = 0) {
		if (!enabled || !context || context.state !== 'running') return;
		const at = context.currentTime + delay;
		const oscillator = context.createOscillator(),
			gain = context.createGain();
		oscillator.type = type;
		oscillator.frequency.setValueAtTime(start, at);
		if (start !== end) oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
		gain.gain.setValueAtTime(0.001, at);
		gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
		gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
		oscillator.connect(gain).connect(context.destination);
		oscillator.start(at);
		oscillator.stop(at + duration + 0.01);
	}

	function score(stage: number, seconds: number, duel: boolean) {
		if (!enabled) return;
		const song = songs[stage],
			beat = Math.floor(seconds / song.beat);
		if (beat === lastBeat) return;
		lastBeat = beat;
		const note = song.notes[beat % song.notes.length];
		if (note) voice(['triangle', hz(note + 12), hz(note + 12), song.beat * 1.3], 0.023);
		if (beat % (duel ? 2 : 4) === 0) {
			const bass = hz(song.notes[0] - 12 + (beat % 16 >= 8 ? -2 : 0));
			voice(['sine', bass, bass, song.beat * 2], 0.032);
		}
	}

	return {
		set,
		score,
		fire(id: GunId, charged: boolean) {
			if (charged) voice(['sine', 310, 49, .26], .09);
			switch (id) {
				case 'bolter':
					voice(effects.shot, .06);
					break;
				case 'scatter':
					for (const pitch of [380, 510, 690]) voice(['sawtooth', pitch, 64, .13], .029);
					break;
				case 'rail':
					voice(['triangle', 2240, 142, .18], .09);
					voice(['square', 770, 330, .09], .027, .03);
					break;
				case 'wisp':
					voice(['sine', 530, 960, .13], .09);
					voice(['sine', 780, 1440, .17], .062, .054);
					break;
				case 'disc':
					voice(['triangle', 1050, 185, .17], .082);
					voice(['triangle', 185, 820, .21], .058, .14);
			}
		},
		ready() {
			voice(['sine', 880, 880, .16], .065);
			voice(['triangle', 1320, 1320, .22], .05, .045);
		},
		accent(a: Attack) {
			if (a.heavy) {
				const impact = MOVES[a.weapon ?? 'sword'].heavy.start;
				voice(['triangle', 190, 760, impact + .04], .07);
				voice(['sine', 152, 34, .28], .16, impact);
				voice(['sawtooth', 520, 85, .1], .04, impact);
			} else if (a.combo === 1) voice(['sine', 440, 880, .085], .045);
			else if (a.combo === 2) voice(['triangle', 330, 65, .16], .085);
		},
		play(cue: Cue, streak = 0) {
			if (cue === 'clear') {
				for (const [i, note] of [64, 67, 71, 76].entries()) {
					const pitch = hz(note);
					voice(['triangle', pitch, pitch, .42], .075, i * .085);
				}
			}
			if (cue === 'ascend' || cue === 'arrival' || cue === 'execute') {
				const notes = cue === 'execute' ? [71, 64, 52, 40] : cue === 'ascend' ? [45, 52, 58, 69] : [38, 45, 50];
				notes.forEach((note, i) => voice(['triangle', hz(note), hz(note), .34], .09, i * .08));
			}
			if (cue === 'counter') voice(['square', 1780, 420, .08], .045);
			if ((cue === 'hit' || cue === 'finish') && streak >= 2) {
				const pitch = hz(64 + [0, 3, 5, 7, 10, 12, 15, 17][Math.min(streak - 2, 7)]);
				voice(['sine', pitch, pitch, .16], .047);
			}
			voice(effects[cue], 0.06);
			if (cue === 'finish') {
				voice(['sine', 128, 28, .23], .17);
				voice(['triangle', 1260, 530, .12], .055);
			}
			if (cue === 'hit') {
				voice(['sine', 176, 33, 0.14], 0.15);
				voice(['square', 1100, 240, 0.038], 0.028);
			}
			if (cue === 'slash') voice(['triangle', 1020, 180, 0.055], 0.04);
			if (cue === 'thrust') voice(['sine', 1480, 2100, 0.06], 0.03);
			if (cue === 'heave') voice(['sawtooth', 70, 46, 0.2], 0.03);
			if (cue === 'quake') {
				voice(['sawtooth', 130, 30, 0.22], 0.1);
				voice(['square', 310, 48, 0.07], 0.05);
			}
			if (cue === 'flurry') voice(['triangle', 1900, 900, 0.035], 0.035);
			if (cue === 'reap') voice(['sine', 1320, 330, 0.24], 0.04);
		},
		dispose() {
			if (context) void context.close().catch(() => {});
			context = null;
		}
	};
}
