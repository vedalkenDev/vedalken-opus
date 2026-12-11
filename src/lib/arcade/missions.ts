/** What a run flies: a campaign from one of its checkpoints, today's signal, or the deep run. */

import { CAMPAIGNS, campaign, type CampaignId } from './campaigns.ts';
import type { ModuleId } from './modules.ts';
import { pick, rand, type Leg } from './world.ts';

export type Twist = 'rush' | 'plated' | 'vengeful' | 'blackout' | 'gale' | 'haunted';

export const TWISTS: Record<Twist, { name: string; note: string }> = {
	rush: { name: 'Rush', note: 'Enemy fire is faster.' },
	plated: { name: 'Plated', note: 'Enemies take more hits.' },
	vengeful: { name: 'Vengeful', note: 'Enemies fire as they die.' },
	blackout: { name: 'Blackout', note: 'You only see what is near you.' },
	gale: { name: 'Gale', note: 'A wind pushes you around.' },
	haunted: { name: 'Haunted', note: 'Two echoes join every wave.' }
};
const TWIST_IDS = Object.keys(TWISTS) as Twist[];

/** Where a campaign can be entered: its start, two checkpoints and the guardian. */
export const CHECKPOINTS = [0, 3, 6, 9] as const;
export type Checkpoint = (typeof CHECKPOINTS)[number];

/** The two twists that make a cleared campaign worth flying again. */
export const OVERDRIVE: Record<CampaignId, readonly Twist[]> = {
	salvage: ['rush', 'gale'], tides: ['vengeful', 'haunted'], foundry: ['plated', 'rush'], dark: ['vengeful', 'rush'], fall: ['haunted', 'plated'],
	array: ['blackout', 'rush'], cathedral: ['gale', 'vengeful'], hive: ['rush', 'plated'], clockwork: ['vengeful', 'blackout'], edge: ['plated', 'haunted']
};

export type Mission =
	| { kind: 'campaign'; campaign: CampaignId; from: Checkpoint; overdrive: boolean }
	/** One wave on its own, to win the medals it still owes. */
	| { kind: 'single'; campaign: CampaignId; wave: Leg['wave'] }
	| { kind: 'daily'; day: string }
	| { kind: 'deep'; seed: number };

export function campaignLegs(id: CampaignId, from: Checkpoint = 0, overdrive = false): Leg[] {
	const twists = overdrive ? OVERDRIVE[id] : [];
	return [...campaign(id).waves.map((_, wave): Leg => ({ campaign: id, wave, twists })), { campaign: id, wave: 'boss', twists } as const].slice(from);
}

const dealer = (seed: number) => ({ dice: seed | 0 });

function shuffled<T>(dice: { dice: number }, list: readonly T[]): T[] {
	const out = [...list];
	for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand(dice) * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
	return out;
}

/** A day's seed is the same for everyone, so a daily score can be compared. */
export const daySeed = (day: string) => [...day].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0;

const SIGNAL = 8;
/** Eight waves from eight different campaigns under one twist, then a guardian. */
export function dailyLegs(day: string): Leg[] {
	const dice = dealer(daySeed(day));
	const tapes = shuffled(dice, CAMPAIGNS);
	const twists = [pick(dice, TWIST_IDS)];
	const waves = tapes.slice(0, SIGNAL).map((c): Leg => ({ campaign: c.id, wave: Math.floor(rand(dice) * c.waves.length), twists }));
	return [...waves.sort((a, b) => Number(a.wave) - Number(b.wave)), { campaign: tapes[SIGNAL].id, wave: 'boss', twists }];
}

export const DEEP_LEGS = 100;
/** Every wave and guardian in the game in a shuffled order. A new twist joins every twenty legs. */
export function deepLegs(seed: number): Leg[] {
	const dice = dealer(seed);
	const waves = shuffled(dice, CAMPAIGNS.flatMap((c, tier) => c.waves.map((_, wave) => ({ campaign: c.id, wave, weight: tier + wave / 9 + rand(dice) * 5 })))).sort((a, b) => a.weight - b.weight);
	const bosses = shuffled(dice, CAMPAIGNS.map((c) => c.id));
	const twists = shuffled(dice, TWIST_IDS);
	const legs: Leg[] = [];
	for (let i = 0; i < DEEP_LEGS; i++) {
		const on = twists.slice(0, Math.floor(i / 20));
		if (i % 10 === 9) legs.push({ campaign: bosses[Math.floor(i / 10)], wave: 'boss', twists: on });
		else { const w = waves[i - Math.floor(i / 10)]; legs.push({ campaign: w.campaign, wave: w.wave, twists: on }); }
	}
	return legs;
}

export function legsOf(m: Mission): Leg[] {
	switch (m.kind) {
		case 'campaign': return campaignLegs(m.campaign, m.from, m.overdrive);
		case 'single': return [{ campaign: m.campaign, wave: m.wave, twists: [] }];
		case 'daily': return dailyLegs(m.day);
		case 'deep': return deepLegs(m.seed);
	}
}

export const missionSeed = (m: Mission): number | null => (m.kind === 'daily' ? daySeed(m.day) : m.kind === 'deep' ? m.seed : null);

/** Whether a module is offered once this leg is won: every second wave, or every fourth in the deep run. */
export function offerAfter(m: Mission, leg: number): boolean {
	switch (m.kind) {
		case 'campaign': return (m.from + leg) % 2 === 1 && m.from + leg < 9;
		case 'single': return false;
		case 'daily': return leg % 2 === 1;
		case 'deep': return leg % 4 === 3;
	}
}

/** A late start is owed the modules it skipped. */
export const offersOwed = (m: Mission): number => (m.kind === 'campaign' ? Math.floor(m.from / 2) : 0);

/** What a single wave is flown with: about what a run would have by then. */
const KIT: readonly ModuleId[] = ['rapidcache', 'twin', 'shield', 'spreadcache'];
export const kitFor = (m: Mission): readonly ModuleId[] => (m.kind === 'single' ? KIT.slice(0, Math.floor((m.wave === 'boss' ? 9 : m.wave) / 2)) : []);
