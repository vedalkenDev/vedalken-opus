import { line, oval, poly, rect, type Ink } from './art.ts';
import type { Level, Theme } from './atlas.ts';
import { T, TILE } from './physics.ts';

const dark = '#0c0c20', shadow = '#16142c';
const stone: Record<Theme, [string, string, string]> = {
	ramparts: ['#38324a', '#796076', '#ff9b51'],
	catacombs: ['#1c2b38', '#3e6364', '#5bd2b3'],
	foundry: ['#442337', '#ae5945', '#ff993b'],
	gardens: ['#173035', '#47704a', '#a8df7e'],
	citadel: ['#222341', '#626398', '#8dd6fc'],
	throne: ['#321c47', '#865076', '#ffc272']
};

function vault(c: Ink, theme: Theme, x: number, width: number, h: number) {
	const [base, bevel, light] = stone[theme];
	const r = Math.floor(width / 2) - 4;
	const shoulder = Math.min(h - 4, Math.floor(r * .9));
	c.save();
	c.translate(x, 0);
	for (const side of [1, -1]) {
		c.save();
		c.scale(side,1);
		poly(c, dark, [0,1, r*.74,shoulder*.55, r,shoulder, r,h, 0,h]);
		poly(c, shadow, [0,6, r*.6,shoulder*.7, r-4,shoulder+1, r-4,h, 0,h]);
		line(c, base, 0,2, r*.72,shoulder*.55,2);
		line(c, bevel, 0,1, r*.72,shoulder*.55);
		line(c, base,r*.72,shoulder*.55,r,shoulder,2);
		rect(c,base,r,shoulder,4,h-shoulder);
		rect(c,bevel,r,shoulder,1,h-shoulder);
		rect(c,dark,r-2,shoulder,7,4);
		rect(c,bevel,r-2,shoulder,7,1);
		if (theme === 'ramparts') {
			for (let j=4; j<r-3; j+=5) {
				const y = Math.floor(j*.42)+6;
				rect(c,dark,j,y,2,h-y);
				rect(c,'#393047',j,y,1,h-y);
			}
		} else if (theme === 'catacombs') {
			for (let j=3; j<r-6; j+=7) {
				const y = h-8;
				oval(c,bevel,j,y,3,3);
				rect(c,base,j-2,y+2,4,3);
				rect(c,dark,j-2,y,2,1);
				rect(c,dark,j+1,y,2,1);
			}
		} else {
			const reach = Math.min(r-4,9);
			line(c,bevel,0,6,reach,shoulder+2);
			line(c,bevel,reach,shoulder+2,0,h-1);
			line(c,base,reach,shoulder+2,r-2,shoulder+2);
		}
		c.restore();
	}
	if ((x*13 % 7) < 3) {
		c.restore();
		return;
	}
	const center = Math.floor(h*.55);
	rect(c,base,-2,0,5,center);
	rect(c,bevel,-1,0,1,center);
	oval(c,light+'26',0,center,8,8);
	poly(c,light,[0,center-5,3,center,0,center+5,-3,center]);
	rect(c,'#fff8c8',-1,center-2,2,3);
	c.restore();
}

function undergrowth(c: Ink, width: number, h: number, seed: number) {
	for (let x=0; x<width; x+=2) {
		const depth = 4+Math.sin(x*.19+seed)*3+Math.cos(x*.33)*2;
		rect(c,'#12262d',x,0,2,depth+2);
		rect(c,'#294b3b',x,0,2,depth);
	}
	for (let x=5;x<width-4;x+=9+(x%11)) {
		const length = 8 + (seed+x*17)%(h-7);
		for (let j=0;j<length;j++) {
			const at = x + Math.round(Math.sin(j*.26+seed)*3);
			rect(c,'#152135',at-1,j,4,2);
			rect(c,'#56804b',at,j,1,2);
			if (j%4===1) {
				const d = j%8===1 ? 1 : -1;
				poly(c,j%3 ? '#40663f' : '#81a457',[at,j,at+4*d,j-2,at+3*d,j+1,at,j+2]);
			}
		}
	}
}

function conduit(c: Ink, width: number, h: number) {
	for (const y of [2,h-10]) {
		rect(c,dark,0,y,width,10);
		rect(c,'#743b40',0,y+1,width,6);
		rect(c,'#cc7150',0,y+2,width,1);
		for (let x=6;x<width-6;x+=23) {
			rect(c,shadow,x,y,5,10);
			rect(c,'#ad614b',x+1,y,2,8);
			rect(c,'#ffd78d',x+1,y+2,2,1);
		}
	}
	for (let x=18;x<width-12;x+=46) {
		const y=Math.floor(h/2);
		oval(c,dark,x,y,12,12);
		oval(c,'#98503b',x,y,10,10);
		oval(c,'#531a28',x,y,8,8);
		oval(c,'#ff6a2c',x,y,7,7);
		oval(c,'#ffcf58',x,y+2,5,4);
		for(let j=-6;j<=6;j+=4) rect(c,shadow,x+j-1,y-7,2,15);
	}
}

// Build one frieze per unbroken wall. The top eight pixels and every mutable tile stay exposed.
export function foundations(level: Level) {
	const spans: { x: number; y: number; art: HTMLCanvasElement }[] = [];
	const { w, h, tiles, theme } = level;
	const depth = (i: number) => {
		if (tiles[i-w] === T.SOLID || tiles[i] !== T.SOLID || tiles[i+w] !== T.SOLID) return 0;
		return tiles[i+w*2] === T.SOLID ? 3 : 2;
	};
	for (let row=0;row<h-1;row++) {
		for (let col=0;col<w;) {
			const start=col, layers=depth(row*w+col++);
			if (!layers) continue;
			while (col<w && depth(row*w+col)===layers) col++;
			if (col-start<3) continue;
			const art=document.createElement('canvas');
			const width=art.width=(col-start)*TILE-6, height=art.height=layers*TILE-10;
			const c=art.getContext('2d')!;
			if (theme==='gardens') undergrowth(c,width,height,row+start);
			else if (theme==='foundry') conduit(c,width,height);
			else {
				const count=Math.max(1,Math.round(width/(theme==='catacombs'?40:56)));
				const span=width/count;
				for(let j=0;j<count;j++) vault(c,theme,Math.round((j+.5)*span),span,height);
			}
			spans.push({x:start*TILE+3,y:row*TILE+8,art});
		}
	}
	return (c: Ink, x: number, y: number, width: number, height: number) => {
		for (const span of spans) {
			if (span.x+span.art.width<x || span.x>x+width || span.y+span.art.height<y || span.y>y+height) continue;
			c.drawImage(span.art,span.x,span.y);
		}
	};
}
