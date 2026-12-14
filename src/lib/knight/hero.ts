import { glints, restLength, weaponArt, type Edge } from './weapon-art.ts';
import { drawGun, gunArt } from './gun-art.ts';
import { MOVES, RUNES, type GunId, type WeaponId } from './armory.ts';
import { line, oval, poly, rect, sprite, star, type Ink } from './art.ts';
import { CHARGE_TIME, stroke, type Attack, type Knight } from './physics.ts';

const steel = {
	o: '#100d29', s: '#302455', b: '#514882', v: '#887db8', l: '#bfbfee',
	h: '#e2ebff', w: '#fffefa', t: '#11baeb', a: '#72ffff', y: '#ffce67',
	g: '#ca6938', r: '#ae204c', f: '#ff4955', p: '#ff9662'
};
const helm = [
	'oo..............',
	'ohho..ooooo.....',
	'.owlhohwwwho....',
	'..olhhwhhhhlho..',
	'oo.oblhhllhhwho.',
	'.ohvlbvbyyyggyo.',
	'..obvbgoooooooo.',
	'...osbgoaawwao..',
	'....osbogtoooho.',
	'.....oblvbhhlo..',
	'......osvolvo...',
	'.......oooho....'
];
const chest = [
	'...offfpffro.',
	'.oorrfffrroo.',
	'osbhlbbgylho.',
	'osvlvlgayhvo.',
	'.osbbvgylbo..',
	'..osbbvllo...',
	'..oogyggyo...',
	'.orffosbbo...',
	'orrsosvbvo...'
];
const shoulder = [
	'..oooo..',
	'.ohwwho.',
	'ohlhhvlo',
	'olvlvbbo',
	'ogyyyggo',
	'.osbbso.',
	'..oooo..'
];

// Knee and heel offsets from the planted foot line. The second leg runs half a cycle behind.
type Leg = [number, number, number, number];
const strides: Leg[] = [
	[5, -6, 7, -2], [3, -5, 3, -2], [0, -6, -2, -2], [-3, -6, -7, -2],
	[-4, -7, -10, -4], [-2, -7, -9, -7], [2, -8, -5, -8], [5, -10, 0, -6],
	[7, -10, 5, -5], [7, -8, 9, -3]
];
function leg(c: Ink, hip: number, [x, y, foot, heel]: Leg, near: boolean) {
	line(c, steel.o, -2, hip - 2, x - 2, y - 2, 5);
	line(c, steel.o, x - 2, y - 2, foot - 2, heel - 2, 5);
	line(c, near ? steel.b : steel.s, -1, hip - 1, x - 1, y - 1, 3);
	line(c, near ? steel.v : steel.b, x - 1, y - 1, foot - 1, heel - 1, 3);
	rect(c, near ? steel.h : steel.v, x, y - 1, 2, 2);
	rect(c, steel.o, foot - 2, heel - 1, 7, 3);
	rect(c, near ? steel.l : steel.b, foot - 1, heel - 1, 5, 2);
	rect(c, near ? steel.w : steel.v, foot + 2, heel - 1, 2, 1);
}

function mantle(c: Ink, x: number, y: number, time: number, wind: number, fall: number) {
	const dx = 2 + wind * 1.6;
	const dy = (1 - wind) * 2.1 - fall;
	for (let i = 7; i > 0; i--) {
		const at = (j: number) => Math.round(y + dy * j + Math.sin(time * 13 - j * .86) * (j * .35) - 1);
		const a = x - i * dx, b = a + dx, ya = at(i), yb = at(i - 1);
		const width = 9 - i;
		poly(c, '#70194c', [a, ya, b, yb, b, yb + width + 3, a, ya + width]);
		poly(c, i > 4 ? '#d52650' : steel.f, [a, ya, b, yb, b, yb + width, a, ya + width - 1]);
		line(c, i > 4 ? steel.f : steel.p, a, ya, b, yb);
		if (i < 7) line(c, steel.r, a, ya + width + 2, b, yb + width + 1, 2);
	}
}

/** A two-bone arm. The elbow drops out of line as the hand comes closer to the shoulder. */
function arm(c: Ink, x: number, y: number, hx: number, hy: number, near: boolean) {
	const dx = hx - x, dy = hy - y, gap = Math.hypot(dx, dy) || 1;
	const bend = Math.sqrt(Math.max(0, 49 - (gap * gap) / 4)) * .6;
	const side = dx >= 0 ? -1 : 1;
	const ex = x + dx / 2 + side * (dy / gap) * bend, ey = y + dy / 2 - side * (dx / gap) * bend;
	for (const [color, offset, size] of [[steel.o, 2, near ? 5 : 4], [near ? steel.b : steel.s, 1, near ? 3 : 2]] as const) {
		line(c, color, x - offset, y - offset, ex - offset, ey - offset, size);
		line(c, color, ex - offset, ey - offset, hx - offset, hy - offset, size);
	}
	line(c, near ? steel.l : steel.v, ex - 1, ey - 1, hx - 1, hy - 1);
	if (near) rect(c, steel.h, ex - 1, ey - 1, 2, 2);
	rect(c, steel.y, hx - dx / gap * 3 - 1, hy - dy / gap * 3 - 1, 2, 2);
}

/**
 * Light left by the edge. It is sampled from the same keyframes that move the sword, so it always
 * starts on the blade, thins to nothing at its tail and closes up as the cut slows down.
 */
function trail(c: Ink, at: (t: number) => Edge, from: number, to: number, heavy: boolean, id: WeaponId, gems: string[], fade = 1) {
	const steps = 18, path = Array.from({ length: steps + 1 }, (_, i) => at(from + ((to - from) * i) / steps));
	const reach = (e: Edge, u: number) => [e.x + e.dx * u, e.y + e.dy * u];
	const layer = (color: string, outer: number, depth: number) => {
		for (let i = 0; i < steps; i++) {
			const a = path[i], b = path[i + 1], thin = (j: number) => depth * fade * (j / steps) ** 1.4;
			poly(c, color, [
				...reach(a, a.length + outer), ...reach(b, b.length + outer),
				...reach(b, b.length + outer - thin(i + 1)), ...reach(a, a.length + outer - thin(i))
			]);
		}
	};
	const [low, mid, high] = glints[id];
	const width = { sword: 13, lance: 5, hammer: 17, twins: 7, scythe: 10 }[id] + (heavy ? 5 : 0);
	if (id === 'scythe') {
		layer(low, -15, 4);
		layer(high, -15, 1);
	} else if (id === 'twins') {
		layer(mid, -11, 3);
		layer(high, -11, 1);
	} else if (id === 'sword') layer(gems[1] ?? mid, 4, 1.5);
	layer(heavy ? '#a52f35' : low, 1.5, width);
	layer(gems[0] ?? (heavy ? '#ff8f2f' : mid), 1, width * .7);
	layer(gems[1] ?? (heavy ? '#ffd35c' : high), .6, width * .44);
	layer('#fffdf0', .2, width * .21);
	// Sparks shed where the tip has just been.
	for (const i of heavy ? [2, 5, 8, 12] : [3, 8]) {
		const [x, y] = reach(path[i], path[i].length + 4 + (i % 3));
		if (id === 'hammer') {
			poly(c, heavy ? steel.y : mid, [x,y-2, x+2,y, x-1,y+3, x-2,y]);
			rect(c, high, x, y-1, 1, 2);
		} else rect(c, gems[0] ?? (heavy ? steel.y : high), x, y, heavy ? 2 : 1, 1);
	}
}

/**
 * Key poses: lean, dip, shoulder twist, hand x, hand y, blade angle, how flat the arc lies to the
 * viewer, then the front and back legs. Times are seconds into the stroke.
 */
type Pose = number[];
type Key = [time: number, pose: Pose];
/** The blade is level with whatever it hits, early in the window that can hurt. */
const CONTACT = .062;
const legs = (front: Leg, back: Leg) => [...front, ...back];
const cuts: Record<'forward' | 'rise' | 'finish' | 'up' | 'air', Key[]> = {
	// Step into a forward cut. Keep the tip at torso height throughout contact.
	forward: [
		[.016, [-5, 1, -3, -5, -16, -2.9, .35, ...legs([6, -9, 3, -5], [-4, -6, -7, -2])]],
		[MOVES.sword.cut.start, [5, 3, 3, 8, -14, -.14, 1, ...legs([9, -7, 11, -2], [-3, -5, -10, -2])]],
		[.14, [7, 4, 4, 9, -12, .04, 1, ...legs([10, -6, 11, -2], [-5, -4, -13, -2])]],
		[.2, [4, 3, 2, 6, -13, -.08, .85, ...legs([10, -6, 11, -2], [-5, -4, -13, -2])]]
	],
	// The sword is already low, so the hips turn first and drag it round and up.
	rise: [
		[0, [6, 5, 3, 5, -9, .6, .7, ...legs([10, -6, 11, -2], [-5, -4, -13, -2])]],
		[.032, [1, 6, -4, -7, -10, 3.05, .3, ...legs([7, -6, 9, -2], [-4, -5, -9, -2])]],
		[CONTACT, [5, 2, 4, 9, -13, .1, .5, ...legs([8, -7, 11, -2], [-2, -6, -9, -3])]],
		[.14, [1, -2, 5, 8, -21, -1.25, 1, ...legs([6, -7, 8, -2], [-2, -7, -8, -5])]],
		[.2, [0, -2, 4, 6, -22, -1.5, 1, ...legs([6, -7, 8, -2], [-2, -7, -8, -5])]]
	],
	// Both hands, weight back on one heel, then everything comes down.
	finish: [
		[0, [-1, -2, 3, 5, -22, -1.5, 1, ...legs([6, -7, 7, -2], [-2, -7, -7, -4])]],
		[.034, [-7, -2, -4, -6, -27, -3.05, 1, ...legs([8, -13, 7, -8], [-5, -6, -6, -2])]],
		[CONTACT, [7, 4, 4, 10, -17, -.25, 1, ...legs([10, -7, 13, -2], [-3, -5, -11, -2])]],
		[.14, [9, 8, 5, 8, -9, .27, 1, ...legs([12, -6, 13, -2], [-6, -3, -15, -2])]],
		[.21, [9, 8, 5, 7, -9, .3, 1, ...legs([12, -6, 13, -2], [-6, -3, -15, -2])]]
	],
	// Sink, then spring from the toes into a crescent that stays above the helm.
	up: [
		[.03, [3, 7, -2, 6, -9, .25, .8, ...legs([8, -6, 6, -2], [-6, -5, -6, -2])]],
		[CONTACT, [2, -2, 2, 6, -23, -.95, 1, ...legs([4, -8, 4, -2], [-2, -7, -4, -4])]],
		[.14, [-2, -3, 0, -1, -25, -2.15, 1, ...legs([4, -9, 4, -3], [-2, -7, -4, -5])]],
		[.18, [-2, -2, -1, -2, -24, -2.35, 1, ...legs([4, -8, 4, -2], [-2, -7, -4, -4])]]
	],
	// A level turn with the knees tucked.
	air: [
		[.016, [-3, 0, -4, -6, -15, -2.9, .35, ...legs([7, -12, 4, -8], [-3, -8, -8, -6])]],
		[MOVES.sword.cut.start, [5, 2, 4, 8, -13, -.1, 1, ...legs([8, -10, 10, -6], [-4, -8, -11, -8])]],
		[.14, [6, 3, 5, 9, -12, 0, 1, ...legs([7, -11, 8, -6], [-5, -9, -12, -10])]],
		[.18, [5, 2, 4, 6, -13, -.12, .85, ...legs([7, -10, 7, -5], [-4, -8, -11, -9])]]
	]
};
const mix = (a: Pose, b: Pose, u: number) => a.map((v, i) => v + (b[i] - v) * u);

// Weapon keys share the simulation's wind-up, active window and recovery.
function weaponKeys(a: Attack, id: WeaponId): Key[] {
	const { start, end, duration } = stroke(a);
	const wind = start * .82, hit = start + (end - start) * .23, settle = end + (duration - end) * .32;
	const high = a.combo === 1, finish = a.combo === 2;
	const plant = legs([10,-6,12,-2], [-5,-5,-12,-2]);
	const brace = legs([6,-8,7,-2], [-5,-6,-8,-2]);
	if (a.kind === 'up') return [
		[wind, [2,6,-3, 4,-10, .18,.8, ...brace]],
		[hit, [2,-2,3, 4,-22, -1.3,1, ...legs([4,-8,4,-2],[-3,-7,-7,-5])]],
		[end, [-2,-3,1, 0,-25, id === 'lance' ? -1.6 : -2.04,1, ...brace]],
		[settle, [-2,-1,0, 1,-23, -1.9,1, ...brace]]
	];
	switch (id) {
		case 'lance': return [
			[wind, [-5,4,-4, -6,-12, high ? -.28 : .11,1, ...brace]],
			[hit, [7,4,4, 12,high ? -17 : -12, high ? -.1 : 0,1, ...plant]],
			[end, [finish ? 10 : 7,5,5, 13,-12, .02,1, ...plant]],
			[settle, [0,3,-2, 1,-12, -.15,1, ...brace]]
		];
		case 'hammer': return high ? [
			[wind, [-4,6,-5, -3,-7, .32,.65, ...brace]],
			[hit, [6,3,4, 11,-12, -.12,1, ...plant]],
			[end, [4,-2,5, 8,-21, -1.14,1, ...plant]],
			[settle, [1,-2,2, 4,-22, -1.65,1, ...brace]]
		] : [
			[wind, [-7,-2,-5, -7,-26, -2.8,1, ...legs([7,-12,6,-7],[-5,-7,-6,-2])]],
			[hit, [6,4,5, 10,-16, -.16,1, ...plant]],
			[end, [9,8,5, 10,-10, .03,1, ...plant]],
			[settle, [6,6,3, 8,-14, -.26,1, ...plant]]
		];
		case 'twins': return [
			[wind, [-2,3,-4, 0,high ? -7 : -21, high ? 1.4 : -1.95,.7, ...brace]],
			[hit, [5,3,4, 10,-13, 0,1, ...plant]],
			[end, [4,high ? 0 : 5,5, 8,high ? -20 : -9, high ? -1.1 : .66,.8, ...plant]],
			[settle, [1,3,-1, 4,-13, high ? -.83 : .34,.7, ...brace]]
		];
		case 'scythe': return high ? [
			[wind, [2,5,4, 5,-9, .75,.45, ...brace]],
			[hit, [6,3,2, 11,-13, -.06,1, ...plant]],
			[end, [-3,1,-4, -5,-19, -2.9,.42, ...brace]],
			[settle, [-4,2,-5, -7,-17, -3,.55, ...brace]]
		] : [
			[wind, [-5,2,-5, -8,-17, -3,.55, ...brace]],
			[hit, [6,2,4, 10,-17, -.36,1, ...plant]],
			[end, [5,4,5, 8,-14, .12,.48, ...plant]],
			[settle, [-3,5,-4, -2,-11, .95,.38, ...brace]]
		];
		default: return cuts.forward;
	}
}

// The held pose is also the first frame of the release.
const drawn: Record<WeaponId, Pose> = {
	sword: [-5,1,-4, -6,-24,-2.85,1],
	lance: [-5,5,-5, -9,-12,-.08,1],
	hammer: [-6,0,-5, -7,-26,-2.64,1],
	twins: [-3,4,-4, -5,-18,-2.5,.85],
	scythe: [-6,4,-5, -9,-16,-3.24,.68]
};

// Keep the hand clear of the passing knee. The stride supplies the vertical motion.
const runningDraw: Record<WeaponId, Pose> = {
	sword: [2,0,-2, -4,-23,-2.85,1],
	lance: [3,0,-2, -6,-15,-.08,1],
	hammer: [0,0,-3, -6,-25,-2.64,1],
	twins: [3,0,-1, -3,-17,-2.5,.85],
	scythe: [1,0,-2, -8,-17,-3.24,.68]
};

function releaseKeys(a: Attack, id: WeaponId, held: Pose): Key[] {
	const { start, end, duration } = stroke(a);
	const brace = legs([7,-7,9,-2], [-5,-6,-9,-2]);
	const pull = [...held, ...brace];
	const keys = id === 'sword' && a.kind !== 'up' ? cuts.finish.slice(1) : weaponKeys(a, id);
	const contact = start + (end - start) * .18;
	return [
		[0, pull],
		[start * .76, a.kind === 'up' ? keys[0][1] : pull],
		[contact, keys[1][1]],
		[end, keys[2][1]],
		[end + (duration - end) * .32, keys[3][1]]
	];
}

/** The pose `t` seconds into a stroke, leaving from and returning to whatever the body was doing. */
function strike(a: Attack, keys: Key[], t: number, ready: Pose, hold: boolean): Pose {
	const { start: open, end, duration } = stroke(a), last = keys[keys.length - 1];
	// Reduced motion cuts between three still drawings: wind-up, contact and follow-through.
	if (hold) return t > (end + duration) / 2 ? ready : keys[keys.length - (t < open ? 4 : t <= end ? 3 : 2)]?.[1] ?? keys[0][1];
	// In the air the sword goes home the short way round. Near the floor it always passes overhead.
	const from = (key: Key): Pose => ready.map((v, i) => {
		const to = key[1][5];
		return i === 5 && a.kind === 'air' ? to + Math.atan2(Math.sin(v - to), Math.cos(v - to)) : v;
	});
	const frames: Key[] = [...(keys[0][0] ? [[0, from(keys[0])] as Key] : []), ...keys, [duration, from(last)]];
	let i = 0;
	while (i < frames.length - 2 && t >= frames[i + 1][0]) i++;
	const [t0, start] = frames[i], [t1, to] = frames[i + 1];
	const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
	// Contact accelerates, everything else arrives softly.
	return mix(start, to, to === keys[keys.length - 3][1] ? u : 1 - (1 - u) ** 2);
}

// Peak and return are in animation frames. Pitch is the wrist rotation at peak recoil.
const gunPose = {
	bolter: { peak: 2, return: 10, pitch: .46, pull: 4, brace: 2, dip: 1, twist: 2 },
	scatter: { peak: 3, return: 15, pitch: .58, pull: 4, brace: 3, dip: 3, twist: 4 },
	rail: { peak: 2, return: 16, pitch: .14, pull: 9, brace: 5, dip: 4, twist: 5 },
	wisp: { peak: 5, return: 17, pitch: .62, pull: 2, brace: -2, dip: -3, twist: -3 },
	disc: { peak: 4, return: 13, pitch: -.32, pull: 5, brace: 3, dip: 2, twist: 6 }
};

export const SHOT = 22;

/** Petals of flame on the first frames, then sparks and a curl of smoke. */
function burst(c: Ink, x: number, y: number, age: number, heavy: boolean, id: GunId) {
	const [, deep, light] = gunArt[id].colors;
	const hot = heavy ? steel.y : light, size = heavy ? 1.5 : 1;
	if (age < 4) {
		const long = [17, 20, 13, 7][age] * size * (id === 'rail' ? 1.6 : id === 'wisp' ? .5 : 1);
		const wide = [6, 5, 3, 2][age] * size * (id === 'scatter' ? 1.55 : id === 'rail' ? .45 : 1);
		poly(c, deep, [x - 2, y - wide, x + long * .45, y - wide * .7, x + long, y, x + long * .45, y + wide * .7, x - 2, y + wide]);
		for (const d of [-1, 1]) poly(c, deep, [x - 1, y, x + long * .3, y + d * wide * 2, x + long * .42, y + d * wide * .4]);
		poly(c, hot, [x - 1, y - wide * .6, x + long * .7, y, x - 1, y + wide * .6]);
		for (const d of [-1, 1]) line(c, hot, x + 1, y, x + long * .26, y + d * wide * 1.5);
		if (age < 2) oval(c, steel.w, x + 1, y, 4 * size, 3 * size);
		poly(c, steel.w, [x, y - wide * .3, x + long * .45, y, x, y + wide * .3]);
	}
	if (age > 0 && age < 8) for (let i = 0; i < 5; i++) {
		const a = (i - 2) * .5, d = 5 + age * (2.6 + (i % 2)) * size;
		rect(c, i % 2 ? steel.w : hot, x + Math.cos(a) * d, y + Math.sin(a) * d, age < 4 ? 2 : 1, 1);
	}
	if (age > 3 && age < 15) for (let i = 0; i < 2; i++) {
		const rise = age - 3 + i * 2;
		oval(c, i ? '#8f8bb4' : '#c9cbe8', x + Math.sin(rise * .6 + i) * 2, y - rise * 1.3, Math.max(0, 2.4 - rise * .16), Math.max(0, 2 - rise * .14));
	}
}

export type Motion = {
	stride: number; landing: number; recoil: number;
	/** Frames of the last shot still to play, and whether it was the piercing arc. */
	shot: number; heavy: boolean;
};

export function knightArt(c: Ink, k: Knight, time: number, motion: Motion, immune: boolean, reduced: boolean) {
	c.save();
	c.translate(Math.round(k.x + k.w / 2), Math.round(k.y + k.h));
	c.scale(k.face, 1);
	const dash = k.dash > 0, run = k.ground && Math.abs(k.vx) > 12;
	const a = k.attack;
	const id = k.gear.loadout?.weapon ?? 'sword';
	const artTime = reduced ? 0 : time;
	const gems = id === 'sword' ? k.gear.loadout?.runes.map(r => RUNES[r].color) ?? [] : [];
	const rest = restLength[id];
	const i = Math.floor(motion.stride / 3) % strides.length;
	const breath = reduced ? 0 : Math.round(Math.sin(time * 3) * .7);
	let front: Leg = [4, -6, 4, -2], back: Leg = [-3, -6, -5, -2];
	let lean = 0, dip = breath, twist = 0;
	let fist = 5, lift = 7;
	let hx = 6, hy = -10 + breath, angle = -.91, flat = 1, length = rest;
	if (dash) {
		front = [6, -6, 4, -2];
		back = [-6, -5, -12, -3];
		fist = 10; lift = 6;
		lean = 7;
		dip = 5;
		hx = -5; hy = -7; angle = -2.96;
	} else if (!k.ground) {
		const rising = k.vy < -45, falling = k.vy > 55;
		if (rising) {
			front = [7, -12, 4, -7]; back = [-4, -6, -8, -3];
			lean = 3; dip = -1; fist = 7; lift = 1;
			hx = -6; hy = -9; angle = 2.79;
		} else if (!falling) {
			front = [7, -10, 8, -6]; back = [-3, -8, -9, -10];
			lean = 1; dip = 1; fist = 9; lift = 5;
			hx = -7; hy = -11; angle = -3.02;
		} else if (k.wall && k.gear.grip && k.wall === k.face) {
			front = [1, -11, 4, -7]; back = [-4, -6, 4, -2];
			lean = -2; dip = 1; fist = 6; lift = -3;
			hx = -6; hy = -9; angle = -2.34;
		} else {
			front = [6, -7, 7, -2]; back = [-3, -7, -8, -5];
			lean = -1; dip = -1; fist = 9; lift = 2;
			hx = -7; hy = -13; angle = -2.55;
		}
	} else if (run) {
		front = strides[i];
		back = strides[(i + 5) % strides.length];
		lean = [4, 5, 5, 4, 3][i % 5];
		dip = [1, 2, 2, 1, 0][i % 5];
		const swing = Math.round((front[0] - back[0]) / 3);
		fist = 5 + swing; lift = 6 - swing;
		hx = -4 - swing; hy = -11 + dip - Math.abs(swing); angle = -3.08 + swing * .09;
	}
	if (motion.landing && !dash && k.ground) {
		const sink = Math.ceil(motion.landing / 2);
		dip += sink; lean += sink; hy += sink;
		if (!run) {
			front = [5 + sink, -5, 5, -2]; back = [-4, -5, -7, -2];
			angle += sink * .18;
		}
	}
	const strideDip = dip;
	const held = run ? runningDraw[id] : drawn[id];
	const heavy = a?.combo === 2;
	const draw = dash || k.laden ? 0 : Math.min(1, k.meleeCharge / MOVES[id].charge);
	const winding = draw > .28 && !a?.heavy;
	if (winding) {
		const u = reduced ? 1 : Math.min(1, (draw - .28) / .65);
		const stance = mix([lean, dip, twist, hx, hy, angle, flat], held, u);
		[lean, dip, twist, hx, hy, angle, flat] = stance;
		if (k.ground && !run) {
			front = [7,-7,9,-2];
			back = [-5,-6,-9,-2];
		}
	}
	let billow = 0, edge: ((t: number) => Edge) | null = null;
	if (a?.kind === 'plunge') {
		// Hilt in both hands, body stacked over the point.
		const u = reduced ? 1 : Math.min(1, (a.t + .012) / .05), kickback = reduced ? 0 : Math.sin(a.t * 40);
		lean = Math.round(3 * u); dip = Math.round(-2 * u); twist = 3;
		hx = 2; hy = -9 + 2 * u; angle = Math.PI / 2; length = 8 + 13 * u;
		front = [6, -11, 7, -6 + kickback]; back = [-4, -10, -9, -9 - kickback];
		billow = .4;
	} else if (a) {
		const move = stroke(a), ready: Pose = [lean, dip, twist, hx, hy, angle, flat, ...front, ...back];
		const keys = a.heavy ? releaseKeys(a, id, held) : id === 'sword'
			? cuts[a.kind === 'up' || a.kind === 'air' ? a.kind : a.combo === 2 ? 'finish' : a.combo ? 'rise' : 'forward']
			: weaponKeys(a, id);
		const pose = (t: number) => strike(a, keys, t, ready, false);
		const now = strike(a, keys, a.t, ready, reduced);
		// The sword grows to its full reach for the cut and is back to size once it is home.
		const size = (t: number) => {
			const full = move.reach + k.gear.reach - (a.kind === 'up' ? 7 : id === 'lance' ? 9 : 6);
			const release = keys[keys.length - 1][0];
			const u = t < move.end ? Math.min(1, t / move.start) : 1 - Math.max(0, (t - release) / (move.duration - release));
			return rest + (full - rest) * u;
		};
		edge = (t) => {
			const p = pose(t);
			return { x: p[3], y: p[4], dx: Math.cos(p[5]), dy: Math.sin(p[5]) * p[6], length: size(t) };
		};
		// The cape answers the hips a few frames late.
		billow = reduced ? 0 : Math.max(-.5, Math.min(1.1, (now[0] - pose(Math.max(0, a.t - .05))[0]) * .12));
		lean = Math.round(now[0]); dip = Math.round(now[1]); twist = Math.round(now[2]);
		[hx, hy, angle, flat] = now.slice(3);
		length = size(a.t);
		if (a.kind === 'air' && id !== 'sword') {
			front = [7,-10,8,-6]; back = [-4,-8,-11,-9];
		}
		if (a.kind === 'air' ? !run : k.ground && !run) {
			front = now.slice(7, 11) as Leg;
			back = now.slice(11) as Leg;
		}
		// The free arm swings back against the cut.
		fist = a.kind === 'up' ? 7 : 4 - twist * 2; lift = a.kind === 'up' ? 9 : 7;
	}
	if (motion.recoil && !dash && !a) {
		const jolt = motion.recoil / 6;
		lean = Math.round(-6 * jolt); dip = 2; twist = -2; angle = -.38 + jolt * .5;
		hx = 7; hy = -13; fist = 7; lift = 1;
		if (k.ground) { front = [5, -9, 8, -4]; back = [-5, -5, -8, -2]; }
	}
	const arsenal = k.gear.loadout?.arsenal;
	const gun = arsenal?.gun ?? 'bolter';
	const age = SHOT - motion.shot, shooting = motion.shot > 0, charging = k.charge > .2;
	const armed = !k.laden && !dash && !winding && !a?.heavy && (shooting || charging);
	const power = Math.min(1, k.charge / CHARGE_TIME);
	const stance = gunPose[gun];
	const brace = charging && !reduced ? power * stance.brace : 0;
	const recovery = Math.max(0, Math.min(1, (age - stance.peak) / (stance.return - stance.peak)));
	const recoil = age < stance.peak ? Math.sin(age / stance.peak * Math.PI / 2) : (1 - recovery) ** 2;
	const kick = shooting && !reduced ? gunArt[gun].kick * recoil * (motion.heavy ? 1.18 : 1) : 0;
	const settle = shooting && !reduced ? Math.sin(recovery * Math.PI) : 0;
	const lower = shooting && !charging && !reduced ? Math.max(0, (age - stance.return) / (SHOT - stance.return)) : 0;
	if (armed && !a) {
		// The shot travels up the arm, into the shoulder and down through the back heel.
		const pull = kick * stance.pull + brace - settle;
		lean = Math.round(run ? lean - pull * .3 : lean * .6 - pull);
		twist = Math.round(-stance.twist * (kick + brace * .12 - settle * .25) * (run ? .5 : 1));
		dip += Math.round(stance.dip * (kick + Math.abs(brace) * .2) + settle);
		billow = kick * 1.3;
		if (k.ground && !run) {
			front = [5, -6, 7 + Math.round(brace), -2];
			back = [-5, -5, -8 - Math.round(kick * 3 + Math.abs(brace)), -2];
		}
		if (run) {
			hx = -6; hy = -13 + strideDip; angle = -2.8;
		} else if (hx >= 0) { hx = -6; hy = -8; angle = 2.75; }
	}
	// A planted attack can crouch, but running knees and heels follow the stride.
	if (run && !dash && (winding || a || armed)) dip = strideDip;
	const neck = -18 + dip;
	const sword: Edge = { x: hx, y: hy, dx: Math.cos(angle), dy: Math.sin(angle) * flat, length };
	mantle(c, lean - 3, neck, time, dash ? 1.7 : Math.max(0, (run || a ? .9 : k.ground ? 0 : .5) + billow), !k.ground ? Math.max(-1, Math.min(2.4, k.vy / 105)) : 0);
	if (a?.kind === 'plunge') {
		// Air torn open above the dive, and a shock folded round the point.
		if (!reduced) for (let j = 0; j < 7; j++) {
			const x = j * 4 - 11, slip = (a.t * 5 + j * .37) % 1, top = -24 - slip * 26;
			line(c, j % 2 ? '#1b7fd0' : steel.a, x, top, x, top + 4 + (j % 3) * 4 * (1 - slip));
		}
		const flare = reduced ? 0 : Math.round(Math.sin(a.t * 50));
		for (const d of [-1, 1]) {
			poly(c, '#22c5ee', [2, 15 + flare, 2 + d * 4, 6, 2 + d * 9, -5 - flare, 2 + d * 3, 3]);
			line(c, steel.w, 2, 14 + flare, 2 + d * 5, 4);
		}
	}
	if (edge && a) {
		const { start, end, back: rear, again } = stroke(a), open = start - .006;
		if (a.t >= start && a.t <= end && a.kind !== 'up' && rear > 0) {
			const u = reduced ? .65 : (a.t - start) / (end - start);
			if (id === 'hammer') {
				for (const side of [-1, 1]) {
					const at = side * (side < 0 ? rear + 4 : stroke(a).reach + k.gear.reach);
					poly(c, '#ff783e', [0,0, at,-2, at,-14*(1-u), at*.7,-4, at*.46,-9*(1-u), at*.3,-3]);
					line(c, '#ffe19e',0,0,at,-2);
				}
			} else {
				const tail = rear + 4;
				poly(c, '#9367fa', [-tail,-16, -tail*.65,-10, 10,-6, 14,-10, -tail*.6,-14]);
				line(c, '#e1d4ff',-tail,-16,-tail*.65,-10);
				line(c, '#e1d4ff',-tail*.65,-10,10,-6);
			}
		}
		if (again && a.t >= again && a.t < end) {
			const x = (a.heavy ? 8 : 0) + (reduced ? 20 : 12 + (a.t - again) * 210);
			line(c, '#ff5187', x-10,-5,x+6,-23,3);
			line(c, '#fff7c3', x-10,-5,x+6,-23);
			star(c, '#fffefa',x,-14,4);
		}
		if (a.t > start && a.t < end + .05) {
			if (!reduced) trail(c, edge, Math.max(open, a.t - (heavy ? .075 : .06)), a.t, heavy, id, gems, Math.min(1, 1 - (a.t - end) / .05));
			else if (a.t <= end) trail(c, edge, open, id === 'sword' && !a.heavy ? CONTACT : start + (end - start) * .23, heavy, id, gems);
			if (id === 'lance' && a.t <= end) {
				const { dx, dy } = sword;
				for (const d of [-1, 1]) {
					const x = hx + dx * length, y = hy + dy * length;
					line(c, '#afffe8', x - dx * 23 - dy * d * 5, y - dy * 23 + dx * d * 5, x - dy * d, y + dx * d);
				}
			}
		}
	}
	if (!k.laden && !armed) {
		if (id === 'twins') {
			const u = a ? reduced ? .6 : Math.min(1, a.t / stroke(a).end, (stroke(a).duration - a.t) / .08) : 0;
			const x = lean + 4 + 5 * Math.sin(u * Math.PI), y = neck + 11 - u * 8;
			const turn = a?.combo === 1 ? -.65 + u * 1.45 : (run ? -.28 : .45) - u * 2;
			arm(c, lean + 2, neck + 5, x, y, false);
			weaponArt(c, id, { x, y, dx: Math.cos(turn), dy: Math.sin(turn), length: 13 }, heavy, [], artTime);
		} else if (id !== 'sword' || heavy || a?.kind === 'plunge') arm(c, lean + 3, neck + 5, hx - sword.dx * 3, hy - sword.dy * 3, false);
		else {
			arm(c, lean + 2, neck + 5, lean + fist, neck + lift + 1, false);
			rect(c, steel.a, lean + fist - 1, neck + lift, 1, 1);
		}
	}
	leg(c, -9 + dip, back, false);
	leg(c, -9 + dip, front, true);
	const behind = hx < 0 && !heavy;
	if (!k.laden && behind) weaponArt(c, id, sword, false, gems, artTime);
	if (armed) {
		const gx = 10 - kick * stance.pull - lower * 4 - brace + settle;
		const gy = -10 - kick * 2 + lower * 4 - Math.abs(brace) + settle;
		const aim = stance.pitch * (settle * .2 - kick + brace * .08) + lower * .9;
		arm(c, lean + 2, neck + 5, gx - 1, gy + 1, false);
		const [mx, my] = drawGun(c, gun, arsenal?.mods[gun] ?? [], gx, gy, aim, kick * 3, shooting ? 1 - age / 12 : power, artTime);
		rect(c, steel.o, gx - 3, gy, 5, 5);
		rect(c, steel.l, gx - 2, gy + 1, 3, 3);
		if (shooting) {
			if (!reduced) burst(c, mx, my, age, motion.heavy, gun);
			else if (age < 5) star(c, motion.heavy ? steel.y : steel.a, mx + 2, my, 4);
		}
		if (charging) {
			const full = power === 1, beat = reduced ? 0 : Math.sin(time * 26);
			for (let j = 0; j < 5; j++) {
				const pull = reduced ? .5 : 1 - ((time * 2.4 + j / 5) % 1), spin = j * 1.257 + (reduced ? 0 : time * 3);
				rect(c, j % 2 ? steel.a : steel.w, mx + 3 + Math.cos(spin) * (3 + pull * 11), my + Math.sin(spin) * (3 + pull * 11), 1 + Math.round(1 - pull), 1);
			}
			oval(c, full ? '#ff8f2f' : '#1787e0', mx + 3, my, 2 + power * 3 + beat * .6, 2 + power * 3 + beat * .6);
			oval(c, full ? steel.y : steel.a, mx + 3, my, 1 + power * 2, 1 + power * 2);
			rect(c, steel.w, mx + 2, my - 1, 2, 2);
			if (full) star(c, steel.w, mx + 3, my, 7 + Math.round(beat));
		}
	}
	sprite(c, steel, chest, Math.round(lean / 2 + twist / 3) - 6, neck);
	sprite(c, steel, helm, lean - 8, neck - 10);
	sprite(c, steel, ['.rffffppfr.', 'offrrfffro.', '.orrroooo..'], lean - 7, neck);
	if (!k.laden) {
		const sx = lean - 3 + twist;
		// An overhead wind-up passes behind the helm but in front of the cape.
		arm(c, sx, neck + 4, hx, hy, true);
		sprite(c, steel, shoulder, sx - 4, neck + 1);
		if (!behind) weaponArt(c, id, sword, heavy, gems, artTime);
	}
	if (winding || a?.heavy && a.t <= stroke(a).end) {
		const full = draw === 1 || a?.heavy;
		const [low, mid, high] = glints[id];
		const reach = length * (full ? 1 : draw);
		const x = hx + sword.dx * reach, y = hy + sword.dy * reach;
		if (!reduced && winding) {
			for (let j = 0; j < 6; j++) {
				const radius = 14 * (1 - ((time * 2 + j / 6) % 1));
				const turn = j * 2.4 + time * 3;
				rect(c, j % 2 ? mid : high, x + radius * Math.cos(turn), y + radius * Math.sin(turn), 2, 1);
			}
		}
		star(c, full ? steel.g : low, x, y, full ? 7 : 3);
		star(c, full ? steel.y : high, x, y, full ? 6 : 2);
		star(c, steel.w, x, y, full ? 4 : 1);
		if (full && winding) {
			for (const d of [-1, 1]) {
				line(c, steel.y, x + d * 4, y - 2, x + d * 6, y);
				line(c, steel.y, x + d * 6, y, x + d * 4, y + 2);
			}
		}
	}
	if (immune) {
		rect(c, steel.y, lean - 9, neck - 3, 1, 4);
		rect(c, steel.y, lean + 8, neck - 7, 1, 3);
	}
	c.restore();
}
