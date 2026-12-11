/** How sorties are drawn: sections of glyphs, left to right, set on a shared floor. */
import type { EnemyKind, Feat, Goal, Legend, Theme } from '../atlas.ts';

export type Sortie = {
	id: string;
	name: string;
	/** Two short sentences: the situation, then the order. */
	brief: string;
	goal: Goal;
	feat: Feat;
	/** Sections split by blank lines. Short rows fill with air. */
	map: string;
	/** Closes the top with two rows of rock. */
	roof?: boolean;
};
export type Sector = { theme: Theme; legend: Legend; sorties: readonly Sortie[] };

const MIN_ROWS = 13;
/** Rock below the drawn floor, so ground looks deep and pits fall clear of it. */
const FOOTING = 2;
const BEDS = '#^~<>';

/**
 * Joins sections side by side. Each stands on the bottom row. Masonry in a section's top row
 * continues up to the sky, which is how a tower or a bulkhead wall is drawn.
 */
export function sketch({ map, roof }: Pick<Sortie, 'map' | 'roof'>): string[] {
	const sections = map.split(/\n\s*\n/).map((part) => part.split('\n').map((r) => r.trim()).filter(Boolean));
	const height = Math.max(MIN_ROWS - FOOTING, ...sections.map((s) => s.length + (roof ? 2 : 0)));
	const rows = Array.from({ length: height + FOOTING }, () => '');
	for (const section of sections) {
		const width = Math.max(...section.map((r) => r.length));
		const full = section.map((r) => r.padEnd(width, '.'));
		const above = [...full[0]].map((c) => (c === '#' ? '#' : '.')).join('');
		const below = [...full[full.length - 1]].map((c) => (BEDS.includes(c) ? '#' : '.')).join('');
		const sky = height - full.length;
		for (let y = 0; y < height + FOOTING; y++) {
			if (y < sky) rows[y] += roof && y < 2 ? '#'.repeat(width) : above;
			else rows[y] += full[y - sky] ?? below;
		}
	}
	return rows;
}

export const repeat = (times: number, company: EnemyKind[]): EnemyKind[][] => Array.from({ length: times }, () => company);
