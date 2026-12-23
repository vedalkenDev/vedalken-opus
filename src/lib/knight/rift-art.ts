import { foeArt, line, poly, rect, star, type Ink } from './art.ts';
import { knightArt } from './hero.ts';
import { newKnight } from './physics.ts';
import { equipment } from './progress.ts';
import { enter, type Run } from './rift.ts';
import type { WeaponId } from './armory.ts';

// The same knight and encounter sprites as the playable rooms, at native resolution.
export function drawCrossing(canvas: HTMLCanvasElement, weapon: WeaponId) {
	canvas.width = 240;
	canvas.height = 192;
	const c = canvas.getContext('2d')!;
	const light = ['#150f37','#31215d','#493085','#6643bc','#9572ef','#a8afff','#9bffff','#fff9ee'];
	for (let y = -74; y <= 74; y++) {
		for (let x = -74; x <= 74; x++) {
			const r = Math.hypot(x,y);
			const a = Math.atan2(y,x);
			const curl = a * 3 + r * .19;
			const band = Math.sin(curl) + .42 * Math.cos(curl * 3 + r * .4);
			const edge = r + band * 4;
			if (edge > 67) continue;
			const value = Math.floor(2 + band * 1.4 + r / 30);
			const ink = edge > 65 ? 6 : edge > 63 ? 4 : r < 21 ? 0 : value;
			rect(c, light[Math.max(0,ink)], 146+x, 78+y, 1, 1);
		}
	}
	for (const [x,y,r] of [[146,78,11],[103,45,2],[174,32,1],[195,92,3],[111,116,2],[126,73,1]]) {
		star(c, light[6], x,y,r);
	}
	star(c, light[7],146,78,6);
	// Broken masonry lifted off the far end of the causeway.
	for (const [x,y,w] of [[110,134,17],[133,126,13],[156,112,9],[177,88,5],[85,115,4],[178,77,3]]) {
		rock(c,x,y,w);
	}
	poly(c,'#100e20',[0,147,98,147,85,159,76,159,63,176,47,181,40,192,33,178,16,172]);
	poly(c,'#2c2049',[23,165,47,165,40,187,35,174,29,175]);
	for (const [x,y,w] of [[18,162,20],[39,161,22],[58,158,15],[4,149,23],[28,149,24],[53,149,26],[80,149,20]]) rock(c,x,y,w);
	line(c,'#ffe4b3',2,148,99,148);
	for (const [x,y] of [[23,181],[59,178],[78,168],[109,150],[114,144]]) {
		rect(c,'#322648',x,y,3,4);
		rect(c,'#a69bc6',x,y,3,1);
	}
	const gear = equipment({stage:0,upgrades:[]});
	gear.loadout = {weapon,runes:[]};
	const hero = newKnight(57,126,gear);
	hero.ground = true;
	knightArt(c,hero,0,{stride:0,landing:0,recoil:0,shot:0,heavy:false},false,true);
}

function rock(c: Ink,x:number,y:number,w:number) {
	const h = Math.ceil(w*.55);
	rect(c,'#14112d',x,y,w,h);
	rect(c,'#403362',x,y,w-2,h*.6);
	rect(c,'#6d5c95',x,y,w,2);
	rect(c,'#b2afff',x+w*.4,y,w*.6,1);
	rect(c,'#25203e',x+w*.65,y+2,2,h*.45);
}

export function drawPatrol(canvas: HTMLCanvasElement, run: Run) {
	const world = enter(run);
	const c = canvas.getContext('2d')!;
	const foes = world.foes.slice(0,3);
	for (const [i,foe] of foes.entries()) {
		const x = 60 + (i - (foes.length-1)/2) * 34;
		foeArt(c, {...foe, x:x-foe.w/2, y:64-foe.h, face:i===0?1:-1}, 0);
	}
}
