import { Clay, tone } from './pixel.ts';

// The open blast doors frame the sector sky. All coordinates are native sprite pixels.
export function dock() {
	const c = new Clay(360, 132);
	const black = tone('slate', 1), shadow = tone('slate', 2), steel = tone('slate', 3);
	const edge = tone('slate', 4), glint = tone('slate', 5);
	const lamp = tone('blue', 4), white = tone('blue', 5), amber = tone('amber', 4);

	// Deck plating and converging runway seams.
	c.rect(0, 86, 180, 46, shadow);
	for (let x = 0; x < 180; x += 24) c.line(x, 86, x * 2 - 180, 132, black, 2);
	for (const y of [86, 90, 98, 112, 130]) c.rect(0,y,180,1,black).rect(0,y+1,180,1,steel);
	c.line(115,87,22,131,amber,2).line(123,87,45,131,edge);
	for (let i = 0; i < 8; i++) c.rect(i*22,84,12,1,lamp);

	// Three receding trusses, with paired lamps, ducts and hazard paint.
	for (const [x,y,w] of [[86,0,10],[48,0,18],[0,0,34]]) {
		const foot = 85 + Math.floor(w*.6);
		c.rect(x,y,w,foot,black).rect(x+2,0,w-4,foot-3,steel);
		c.rect(x+w-4,0,2,foot-3,edge).rect(x+w-1,0,1,foot-2,glint);
		c.line(x+w-3,33,x+w+30,0,black,8).line(x+w-3,32,x+w+30,0,edge,3);
		c.line(x+w,35,x+w+34,1,glint);
		for (let j=0;j<3;j++) {
			const h = 8+j*25;
			c.rect(x+1,h,w-3,14,shadow).rect(x+w-4,h+1,2,10,lamp).rect(x+w-3,h+2,1,7,white);
			c.rect(x,h+14,w,3,black).rect(x,h+14,w,1,edge);
		}
		c.rect(x-3,foot-15,w+6,15,black).rect(x-2,foot-14,w+4,4,steel);
		for (let j=0;j<w;j+=6) c.line(x+j,foot-5,x+j+3,foot-9,amber,2);
	}
	c.rect(0,0,180,7,black).rect(0,7,180,2,edge).rect(0,9,180,2,shadow);
	for (let x=0;x<180;x+=30) c.rect(x,2,22,3,steel).rect(x+2,3,17,1,glint);
	c.rect(116,8,33,5,black).rect(118,9,28,2,lamp).rect(120,10,24,1,white);
	c.rect(0,118,80,14,black).line(80,118,94,132,black,3);
	for (let i=0;i<7;i++) c.line(i*12,129,i*12+8,121,edge,4);
	c.mirror();

	// Landing turntable.
	for (const [y,rx,ry,color] of [[111,88,14,black],[108,86,14,edge],[106,85,14,shadow],[104,82,13,lamp],[104,79,12,steel],[104,60,9,shadow],[104,49,7,black]]) {
		for (let j=-ry;j<=ry;j++) {
			const half = Math.round(rx*Math.sqrt(1-j*j/(ry*ry)));
			c.rect(180-half,y+j,half*2,1,color);
		}
	}
	for (const x of [119,144,169,184,209,234]) c.rect(x,118,7,2,white);

	// Hoist and hanging power cables.
	for (const [a,b,slack] of [[24,84,27],[35,91,37],[267,311,20],[272,330,34]]) {
		for (let x=a;x<b;x++) c.rect(x,8+Math.round(slack*Math.sin(Math.PI*(x-a)/(b-a))),2,3,black);
	}
	c.rect(251,8,13,8,black).rect(253,10,9,3,amber).rect(256,16,2,27,shadow);
	c.rect(253,42,8,5,amber).rect(256,47,2,5,edge).rect(252,51,5,2,edge).rect(252,49,2,2,edge);
	for (const [x,y] of [[40,91],[61,91],[49,73],[291,91]]) {
		c.rect(x,y,20,19,black).rect(x+1,y+1,18,16,tone('amber',2)).rect(x+2,y+2,16,2,amber);
		c.line(x+3,y+5,x+16,y+15,shadow,2).line(x+3,y+15,x+16,y+5,shadow,2);
	}
	// Ground crew give the hull a scale reference.
	for (const [x,y] of [[86,106],[266,111],[280,104]]) {
		c.rect(x-3,y-10,7,9,black).rect(x-2,y-12,5,5,amber).rect(x-1,y-11,4,2,shadow);
		c.rect(x-2,y-6,5,4,tone('coral',3)).rect(x-2,y-5,5,1,white);
		c.rect(x-2,y-2,2,3,black).rect(x+1,y-2,2,3,black);
	}
	return c.pix;
}
