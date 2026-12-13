import { line, oval, poly, rect, star, type Ink } from './art.ts';
import type { Ride } from './physics.ts';

const ink = '#100e23', iron = '#403858', silver = '#9a98ba', brass = '#b66c48', gold = '#ffd484', white = '#fff6db';

function jewel(c: Ink, x: number, y: number, r: number, color: string) {
	poly(c, ink, [x,y-r-2, x+r+1,y, x,y+r+2, x-r-1,y]);
	poly(c, color, [x,y-r-1, x+r,y, x,y+r+1, x-r,y]);
	poly(c, white, [x,y-r, x,y, x-r+1,y]);
	rect(c, '#28153c88', x, y, 1, r);
}

export function beacon(c: Ink, x: number, y: number, lit: boolean, t: number) {
	const glow = lit ? '#76ffe9' : gold;
	oval(c, glow + '24', x, y - 26, 12, 13);
	for (const side of [-1, 1]) {
		const at = x + side * 5;
		line(c, ink, at, y-1, x, y-12, 3);
		line(c, brass, at, y-1, x, y-12);
		line(c, gold, x, y-17, x + side*7, y-23);
		line(c, brass, x + side*7, y-23, x + side*7, y-27);
	}
	rect(c, ink, x-8,y-4,16,4);
	rect(c, silver, x-7,y-4,14,1);
	rect(c, ink, x-2,y-24,5,21);
	rect(c, brass, x-1,y-23,3,19);
	rect(c, gold, x-1,y-23,1,19);
	for (const dy of [4,8,16,20]) rect(c, gold,x-3,y-dy,7,1);
	for (let i=0; i<15; i++) {
		const wave = Math.round(Math.sin(t*4-i*.45)*i*.14);
		const h = 12 - Math.abs(7-i)*.65;
		rect(c, lit ? '#116073' : '#872349', x+3+i,y-20+wave,1,h);
		rect(c, lit ? '#2bc6b2' : '#df4558', x+3+i,y-20+wave,1,h-3);
		rect(c, gold, x+3+i,y-20+wave,1,1);
	}
	star(c, white, x+10,y-15,3);
	jewel(c,x,y-26,5,glow);
	if (lit) star(c, white,x,y-27,3+Math.round(Math.sin(t*4)));
}

export function portal(c: Ink, x: number, y: number, open: boolean, t: number, edge: string) {
	const glow = open ? '#7affe5' : '#d2915b';
	c.save();
	c.translate(x,y);
	poly(c, ink, [-16,0, -16,-25, -11,-34, 0,-44, 11,-34, 16,-25, 16,0]);
	for (let i=0;i<3;i++) {
		const d = 13-i*2;
		poly(c, open ? ['#155268','#187584','#36b7af'][i] : ['#51425b','#342842','#24192f'][i],
			[-d,0, -d,-24, -d+4,-31+i, 0,-38+i*2, d-4,-31+i, d,-24, d,0]);
	}
	if (open) {
		for (let j=0;j<9;j++) {
			const rise = (j*11+t*16)%27;
			rect(c,'#ddfff6',j*7%15-7,-rise-1,1,3);
		}
		rect(c,glow,-8,-3,16,3);
	} else {
		for (let j=-8;j<=8;j+=4) {
			const top = -34+Math.abs(j);
			rect(c,iron,j-1,top,3,-top);
			rect(c,silver,j-1,top,1,-top);
		}
		for (const dy of [-21,-11]) rect(c,brass,-11,dy,22,2);
	}
	for (const side of [-1,1]) {
		c.save();
		c.scale(side,1);
		poly(c,iron,[10,-22,10,-27,0,-39,0,-45,14,-33,18,-22]);
		line(c,edge,0,-44,13,-32);
		line(c,brass,0,-39,10,-28);
		for (let i=1;i<=3;i++) line(c,ink,3*i,-39+3*i,4*i,-44+4*i);
		poly(c,ink,[10,0,10,-26,15,-39,20,-26,20,0]);
		rect(c,iron,11,-26,7,26);
		rect(c,edge,12,-27,1,24);
		rect(c,brass,15,-25,1,21);
		for (const dy of [-27,-24,-6,-3]) {
			rect(c,iron,10,dy,10,3);
			rect(c,edge,10,dy,10,1);
		}
		jewel(c,15,-29,3,glow);
		c.restore();
	}
	jewel(c,0,-41,5,glow);
	if (open) {
		line(c,ink,-5,-16,6,-16,2);
		line(c,ink,1,-21,6,-16,2);
		line(c,ink,1,-11,6,-16,2);
	} else jewel(c,0,-15,5,glow);
	c.restore();
}

export function lift(c: Ink, ride: Ride, t: number) {
	const x = Math.round(ride.x), y = Math.round(ride.y), w = ride.w;
	poly(c, ink, [x,y, x+w,y, x+w,y+5, x+w-8,y+10, x+8,y+10, x,y+5]);
	rect(c,iron,x+2,y+2,w-4,4);
	rect(c,'#65fff2',x,y,w,2);
	rect(c,white,x+2,y,w-4,1);
	for (let i=5;i<w-3;i+=6) line(c,silver,x+i,y+3,x+i-2,y+5);
	for (const xx of [x+7,x+w-7]) {
		rect(c,brass,xx-4,y+3,8,5);
		rect(c,gold,xx-3,y+4,6,1);
		rect(c,'#4ddcee',xx-3,y+8,6,2);
		poly(c,'#74abff99',[xx-3,y+10, xx+3,y+10, xx,y+15+Math.sin(t*16)*2]);
	}
	jewel(c,x+w/2,y+6,4,'#65fff2');
}

export function spikes(c: Ink, x: number, y: number) {
	rect(c,ink,x,y+12,16,4);
	for (let j=0;j<2;j++) {
		const at = x+j*8, tip = y+3+((x/8+j*3)%4);
		poly(c,ink,[at,y+15,at+4,tip-1,at+8,y+15]);
		poly(c,'#bd4768',[at+1,y+14,at+4,tip,at+7,y+14]);
		poly(c,'#ffb8b2',[at+1,y+13,at+4,tip,at+4,y+11]);
		line(c,white,at+4,tip,at+3,tip+3);
		rect(c,'#722c4a',at+1,y+14,6,2);
		rect(c,'#ff785c',at+2,y+14,3,1);
	}
}

export function magma(c: Ink, x: number, y: number, t: number) {
	rect(c,'#88213c',x,y+5,16,11);
	for (let i=x;i<x+16;i+=2) {
		const wave = Math.sin(i*.17+t*3) + Math.sin(i*.38-t*4)*.6;
		const crest = y+4+Math.round(wave);
		rect(c,'#ff592b',i,crest,2,5+Math.sin(i*.23+t)*3);
		rect(c,'#ffa035',i,crest,2,3);
		rect(c,'#fff099',i,crest,2,1);
		if (Math.sin(i*.5+t*2)>.45) rect(c,'#ff7932',i,y+12+wave,2,1);
	}
	const rise = (x*.43+t*12)%17;
	if (rise<10) rect(c,'#ffbc4a',x+7+Math.sin(x+t)*4,y+3-rise,1,2);
}

export function belt(c: Ink, x: number, y: number, d: number, t: number) {
	rect(c,ink,x,y,16,16);
	rect(c,'#ab593c',x,y+3,16,1);
	rect(c,'#6d3533',x,y+13,16,2);
	for (let i=0;i<16;i++) {
		const tooth = (i+16-d*Math.floor(t*30)%8)%8;
		rect(c,tooth===0?iron:tooth===1?white:gold,x+i,y,1,2);
	}
	oval(c,brass,x+8,y+8,5,5);
	oval(c,ink,x+8,y+8,4,4);
	for (const a of [0,Math.PI]) rect(c,silver,x+8+Math.cos(t*5+a)*4,y+8+Math.sin(t*5+a)*4,1,1);
	for (const s of [-1,1]) line(c,gold,x+7-2*d,y+8+s*3,x+7+2*d,y+8,2);
}

export function eclipse(c: Ink, x: number, y: number, sun: boolean, solid: boolean) {
	const color = sun ? '#ffd27b' : '#9ad9ff';
	if (solid) {
		rect(c,ink,x,y,16,16);
		poly(c,sun ? '#7d4940' : '#33417a',[x,y+1,x+16,y+1,x+16,y+10,x+11,y+16,x+5,y+16,x,y+10]);
		rect(c,color,x,y,16,2);
		rect(c,white,x+2,y,12,1);
		for (const dx of [1,14]) rect(c,brass,x+dx,y+3,1,6);
	} else {
		for(let i=0;i<16;i+=4) rect(c,color+'a8',x+i,y,2,1);
	}
	const glow = solid ? color : color+'88';
	if (sun) {
		oval(c,glow,x+8,y+8,3,3);
		for (let i=0;i<8;i++) rect(c,glow,x+8+Math.cos(i*Math.PI/4)*5,y+8+Math.sin(i*Math.PI/4)*5,1,1);
	} else {
		for (let j=-4;j<=4;j++) {
			const r = Math.round(Math.sqrt(16-j*j));
			rect(c,glow,x+8-r,y+8+j,Math.min(3,1+r),1);
		}
		rect(c,glow,x+11,y+6,1,1);
	}
}

export function bloom(c: Ink, x: number, y: number, pod: boolean, t: number) {
	const top = y+(pod ? 1 : 6), glow = pod ? '#d6ff71' : '#83fff4';
	for (const d of [-1,1]) {
		poly(c,'#163137',[x,y+16,x+d*7,y+13,x+d*8,top+2,x,y+10]);
		line(c,'#529659',x,y+15,x+d*7,top+4);
	}
	oval(c,'#194240',x,top+5,7,5);
	oval(c,pod?'#729e49':'#2e938f',x,top+4,7,4);
	oval(c,glow,x,top+2,6,2);
	rect(c,white,x-3,top+1,5,1);
	for (let i=-1;i<=1;i++) rect(c,glow,x+i*4,top+5,1,2+Math.sin(t*4+i));
}
