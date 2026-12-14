import type { Attack } from './physics.ts';
import { MOVES, wielded, type GunId, type WeaponId } from './armory.ts';
import type { Cue, World } from './world.ts';

type Voice = [OscillatorType, number, number, number];
type Weapon = WeaponId | GunId;
const timbres: Record<Weapon, { strike: Voice; contact: Voice; grit: number }> = {
	sword: { strike: ['triangle', 1480, 465, .13], contact: ['sine', 1870, 1710, .22], grit: 3600 },
	lance: { strike: ['sine', 510, 2120, .09], contact: ['triangle', 2400, 870, .13], grit: 5100 },
	hammer: { strike: ['triangle', 165, 34, .34], contact: ['sine', 112, 28, .38], grit: 490 },
	twins: { strike: ['square', 1450, 540, .055], contact: ['triangle', 1560, 1130, .07], grit: 6400 },
	scythe: { strike: ['sawtooth', 365, 68, .23], contact: ['triangle', 640, 118, .28], grit: 1230 },
	bolter: { strike: ['square', 790, 155, .105], contact: ['triangle', 470, 60, .11], grit: 2300 },
	scatter: { strike: ['triangle', 185, 43, .23], contact: ['sawtooth', 250, 46, .14], grit: 970 },
	rail: { strike: ['triangle', 2480, 134, .2], contact: ['sine', 3300, 390, .15], grit: 7300 },
	wisp: { strike: ['sine', 530, 960, .13], contact: ['sine', 1175, 1175, .32], grit: 2900 },
	disc: { strike: ['triangle', 1050, 185, .17], contact: ['triangle', 850, 1420, .135], grit: 4400 }
};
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
	let noise: AudioBuffer | undefined;
	let lastImpact = -Infinity;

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

	function rush(frequency: number, duration: number, volume: number, delay = 0) {
		if (!enabled || !context || context.state !== 'running') return;
		if (!noise) {
			noise = context.createBuffer(1, Math.ceil(context.sampleRate * .4), context.sampleRate);
			const samples = noise.getChannelData(0);
			for (let i = 0; i < samples.length; i++) samples[i] = Math.random()*2-1;
		}
		const at = context.currentTime + delay;
		const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
		source.buffer = noise;
		filter.type = 'bandpass';
		filter.frequency.setValueAtTime(frequency, at);
		filter.frequency.exponentialRampToValueAtTime(frequency*.25, at + duration);
		gain.gain.setValueAtTime(0, at);
		gain.gain.linearRampToValueAtTime(volume, at + .004);
		gain.gain.exponentialRampToValueAtTime(.001, at + duration);
		source.connect(filter).connect(gain).connect(context.destination);
		source.start(at);
		source.stop(at + duration);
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
		combat(w: World, wasReady: boolean) {
			const k = w.knight, id = wielded(k.gear);
			const ready = k.meleeCharge >= MOVES[id].charge;
			if (ready && !wasReady) this.ready(id);
			if (k.struck && k.attack) this.accent(k.attack);
			for (const fx of w.fx) if (fx.style !== 'arc' && fx.weapon) this.impact(fx.weapon);
			for (const e of w.events) {
				if (e.cue === 'shot' && k.fired) this.fire(k.gear.loadout?.arsenal?.gun ?? 'bolter', k.fired === 'charged');
				else this.play(e.cue, w.chain.hits);
			}
			return ready;
		},
		fire(id: GunId, charged: boolean) {
			const { strike, grit } = timbres[id];
			voice(strike, strike[0] === 'square' ? .045 : .085);
			rush(grit, strike[3], id === 'wisp' ? .035 : .14);
			if (charged) {
				voice(['sine', strike[1] / 2, 49, .28], .095);
				voice(strike, .04, .075);
			}
			switch (id) {
				case 'bolter':
					voice(['triangle', 260, 58, .115], .08);
					break;
				case 'scatter':
					for (const pitch of [380, 510, 690]) voice(['sawtooth', pitch, 64, .13], .026);
					rush(3200, .08, .13, .09);
					break;
				case 'rail':
					voice(['square', 770, 330, .09], .027, .03);
					voice(['sine', 1800, 95, .22], .04, .052);
					break;
				case 'wisp':
					voice(['sine', 780, 1440, .17], .062, .054);
					break;
				case 'disc':
					voice(['triangle', 185, 820, .21], .058, .14);
			}
		},
		ready(id: Weapon = 'sword') {
			const root = Math.sqrt(timbres[id].strike[1] * 520);
			voice(['sine', root*.75, root, .16], .065);
			voice(['triangle', root*1.5, root*1.5, .22], .05, .045);
		},
		accent(a: Attack) {
			const id = a.weapon ?? 'sword';
			const { strike, grit } = timbres[id];
			const delay = a.heavy ? MOVES[id].heavy.start : 0;
			if (a.heavy) {
				voice(['triangle', strike[1]*.3, strike[1], delay + .04], .055);
				voice(['sine', 152, 34, .28], .13, delay);
			}
			const pitch = a.heavy ? .68 : a.combo === 1 ? 1.22 : a.combo === 2 ? .8 : 1;
			voice([strike[0], strike[1]*pitch, strike[2]*pitch, strike[3]], .048, delay);
			rush(grit*pitch, strike[3], a.heavy ? .19 : .105, delay);
			if (id === 'twins') voice(['triangle', 1750, 780, .055], .05, delay+.045);
		},
		impact(id: Weapon) {
			if (!enabled || !context || context.currentTime - lastImpact < .035) return;
			lastImpact = context.currentTime;
			const { contact, grit } = timbres[id];
			voice(contact, id === 'hammer' ? .115 : .055);
			rush(grit, id === 'hammer' || id === 'scatter' ? .21 : .085, .16);
			if (id === 'wisp') voice(['sine', 1760, 1760, .26], .042, .055);
			if (id === 'twins' || id === 'disc') voice(contact, .034, .047);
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
			noise = undefined;
			lastImpact = -Infinity;
		}
	};
}
