/**
 * The mission tapes: ten campaigns of nine waves and a guardian. A campaign is data. Everything it
 * names (a goal, a sector, a formation, a foe) is a rule that lives in its own module.
 */

import type { BossId } from './bosses.ts';
import type { GoalSpec } from './goals.ts';
import type { Ramp } from './pixel.ts';
import type { EnvSpec } from './terrain.ts';
import type { Squad, Stream } from './world.ts';
import { salvage } from './tapes/salvage.ts';
import { tides } from './tapes/tides.ts';
import { foundry } from './tapes/foundry.ts';
import { dark } from './tapes/dark.ts';
import { fall } from './tapes/fall.ts';
import { array } from './tapes/array.ts';
import { cathedral } from './tapes/cathedral.ts';
import { hive } from './tapes/hive.ts';
import { clockwork } from './tapes/clockwork.ts';
import { edge } from './tapes/edge.ts';

export type Wave = {
	name: string;
	/** What to know before it starts, in one line. */
	brief: string;
	goal: GoalSpec;
	env?: readonly EnvSpec[];
	squads?: readonly Squad[];
	streams?: readonly Stream[];
	/** Seconds between dives. Zero keeps every foe in formation. */
	tempo?: number;
	/** Seconds a good run takes. Beating it earns the third medal on most goals. */
	par: number;
};

export type CampaignId = 'salvage' | 'tides' | 'foundry' | 'dark' | 'fall' | 'array' | 'cathedral' | 'hive' | 'clockwork' | 'edge';

export type Campaign = {
	id: CampaignId;
	name: string;
	/** What kind of place it is. */
	place: string;
	/** The rule this sector adds. */
	rule: string;
	hue: Ramp;
	waves: readonly Wave[];
	boss: BossId;
	lair: Wave;
};

export const CAMPAIGNS: readonly Campaign[] = [salvage, tides, foundry, dark, fall, array, cathedral, hive, clockwork, edge];
export const CAMPAIGN_IDS: readonly CampaignId[] = CAMPAIGNS.map((c) => c.id);
export const WAVE_COUNT = CAMPAIGNS.reduce((sum, c) => sum + c.waves.length, 0);
export const campaign = (id: CampaignId): Campaign => CAMPAIGNS[CAMPAIGN_IDS.indexOf(id)];
export const tierOf = (id: CampaignId): number => CAMPAIGN_IDS.indexOf(id);
export const isCampaign = (id: unknown): id is CampaignId => CAMPAIGN_IDS.includes(id as CampaignId);
