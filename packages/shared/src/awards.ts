/** Loons Christmas Awards: categories for a software development team, grouped in four tracks. */

export type AwardTrackId = 'code' | 'ship' | 'craft' | 'culture';

export interface AwardTrack { id: AwardTrackId; title: string; tagline: string; color: string }

export const AWARD_TRACKS: readonly AwardTrack[] = [
  { id: 'code', title: 'Code', tagline: 'The people behind the cleanest commits', color: '#5FB6D9' },
  { id: 'ship', title: 'Ship', tagline: 'Releases, uptime and quality', color: '#5FC48A' },
  { id: 'craft', title: 'Craft', tagline: 'Infrastructure, design and mentoring', color: '#B48CE8' },
  { id: 'culture', title: 'Culture', tagline: 'The heart of the team', color: '#E8B85F' },
];

export interface AwardDefinition { slug: string; title: string; description: string; icon: string; track: AwardTrackId }

/** Order here is the order on the page. Icons are lucide icon names. */
export const AWARD_CATEGORIES: readonly AwardDefinition[] = [
  { slug: 'bug-slayer', title: 'Bug Slayer', description: 'Hunted down the bug nobody else could even reproduce.', icon: 'bug', track: 'code' },
  { slug: 'clean-code', title: 'Clean Code Craftsman', description: 'Writes code so readable it practically reviews itself.', icon: 'code', track: 'code' },
  { slug: 'code-review', title: 'Code Review Champion', description: 'Thoughtful, kind reviews that made every pull request better.', icon: 'git-pull-request', track: 'code' },
  { slug: 'ship-it', title: 'Ship It Hero', description: 'Delivered the big releases on time, with zero drama.', icon: 'rocket', track: 'ship' },
  { slug: 'on-call', title: 'On-Call Firefighter', description: 'Saved production at 2 a.m. and still smiled at stand-up.', icon: 'flame', track: 'ship' },
  { slug: 'qa-guardian', title: 'QA Guardian', description: 'Caught it long before our users ever could.', icon: 'shield-check', track: 'ship' },
  { slug: 'devops-wizard', title: 'DevOps Wizard', description: 'Pipelines green, servers happy, deploys gloriously boring.', icon: 'server-cog', track: 'craft' },
  { slug: 'pixel-perfect', title: 'Pixel Perfect', description: 'Designs that made users (and developers) smile.', icon: 'palette', track: 'craft' },
  { slug: 'mentor', title: 'Mentor of the Year', description: 'Always has time to pair, explain and level people up.', icon: 'graduation-cap', track: 'craft' },
  { slug: 'rising-star', title: 'Rising Star', description: 'New to the team and already shipping like a pro.', icon: 'star', track: 'culture' },
  { slug: 'team-player', title: 'Team Player', description: 'First to help, last to take the credit.', icon: 'handshake', track: 'culture' },
  { slug: 'festive-spirit', title: 'Most Festive Spirit', description: 'Brings the Christmas cheer to every sprint.', icon: 'sparkles', track: 'culture' },
];

export const awardTrackOf = (slug: string): AwardTrack =>
  AWARD_TRACKS.find((t) => t.id === AWARD_CATEGORIES.find((c) => c.slug === slug)?.track) ?? AWARD_TRACKS[3];
