// Crisp inline SVG vector iconography for Soul Ember — The Last Light (strictly zero emojis).
const svg=(body,cls='ui-svg')=>`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const UI_ICONS={
 play:svg('<polygon points="6 4 20 12 6 20 6 4"/>'),
 heroes:svg('<path d="M12 2l7 4v6c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-4z"/><path d="M12 8v8"/><path d="M8 12h8"/>'),
 armory:svg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.7-3.7a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.7 3.7z"/>'),
 settings:svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.5 1z"/>'),
 tutorial:svg('<path d="M2 6s3-2 10-2 10 2 10 2v13s-3-2-10-2-10 2-10 2V6z"/><path d="M12 4v13"/>'),
 chronicle:svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'),
 lock:svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
 touch:svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>'),
};

export const HERO_ICONS={
 cinder:svg('<path d="M12 2c2 4 6 6.5 6 11a6 6 0 1 1-12 0c0-3 1.5-5.5 3-7 0 2 1.2 3 2 3 0-3 1-5 1-7z"/><path d="M12 18a2 2 0 0 0 2-2c0-1.3-2-3-2-3s-2 1.7-2 3a2 2 0 0 0 2 2z"/>','crest-svg'),
 grave:svg('<path d="M14.5 4.5l5 5L8 21H3v-5L14.5 4.5z"/><path d="M12 7l5 5"/><path d="M5 14l5 5"/>','crest-svg'),
 thorn:svg('<path d="M4 20L20 4"/><path d="M14 4h6v6"/><path d="M7 17c-2-4-1-9 3-13 4 4 5 9 3 13"/>','crest-svg'),
 frost:svg('<path d="M12 2v20"/><path d="M4.9 6l14.2 12"/><path d="M19.1 6L4.9 18"/><path d="M9 4l3 3 3-3"/><path d="M9 20l3-3 3 3"/>','crest-svg'),
 bone:svg('<circle cx="12" cy="9" r="5"/><path d="M9 14v4a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-4"/><circle cx="10" cy="9" r="1"/><circle cx="14" cy="9" r="1"/>','crest-svg'),
 storm:svg('<polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/>','crest-svg'),
 plague:svg('<path d="M9 3h6"/><path d="M10 3v5l-5 9a3 3 0 0 0 2.6 4h8.8A3 3 0 0 0 19 17l-5-9V3"/><path d="M8 15h8"/>','crest-svg'),
 bell:svg('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/><circle cx="12" cy="2" r="1"/>','crest-svg'),
};

export const ARMORY_ICONS={
 vitality:svg('<path d="M12 21s-7-4.5-9-9.5C1.5 7.5 4.5 4 8 4c2 0 3.4 1 4 2.3C12.6 5 14 4 16 4c3.5 0 6.5 3.5 5 7.5-2 5-9 9.5-9 9.5z"/>','card-svg'),
 footwork:svg('<path d="M4 18h10l3-5-4-2V5l-5 4-2 5-2 4z"/><path d="M16 18h4"/>','card-svg'),
 magnetism:svg('<path d="M6 4v7a6 6 0 0 0 12 0V4"/><path d="M6 8h3"/><path d="M15 8h3"/><path d="M12 2v3"/>','card-svg'),
 focus:svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M2 12h2"/><path d="M20 12h2"/>','card-svg'),
 fortune:svg('<polygon points="12 2 15 8.5 22 9.3 17 14 18.2 21 12 17.5 5.8 21 7 14 2 9.3 9 8.5 12 2"/>','card-svg'),
};

export const CARD_ICONS={
 weapon:svg('<path d="M14.5 4.5l5 5L8 21H3v-5L14.5 4.5z"/><path d="M12 7l5 5"/>','card-svg'),
 armor:svg('<path d="M12 2l8 4v6c0 5.2-3.5 8.8-8 10-4.5-1.2-8-4.8-8-10V6l8-4z"/>','card-svg'),
 arcane:svg('<path d="M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5L12 2z"/>','card-svg'),
 relic:svg('<polygon points="12 2 19 8 16 20 8 20 5 8 12 2"/><path d="M12 2v18"/>','card-svg'),
 rite:svg('<circle cx="12" cy="12" r="9"/><polygon points="12 5 17 16 7 16 12 5"/>','card-svg'),
 heal:svg('<path d="M12 5v14"/><path d="M5 12h14"/><circle cx="12" cy="12" r="9"/>','card-svg'),
 free:svg('<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>','card-svg'),
};

export function cardIconFor(tagOrKind){
 const k=String(tagOrKind||'').toLowerCase();
 if(k.includes('weapon')||k.includes('blade'))return CARD_ICONS.weapon;
 if(k.includes('armor')||k.includes('ward')||k.includes('vessel'))return CARD_ICONS.armor;
 if(k.includes('arcane')||k.includes('skill'))return CARD_ICONS.arcane;
 if(k.includes('rite'))return CARD_ICONS.rite;
 if(k.includes('heal')||k.includes('mend')||k.includes('tribute'))return CARD_ICONS.heal;
 if(k.includes('free')||k.includes('continue')||k.includes('advance'))return CARD_ICONS.free;
 return CARD_ICONS.relic;
}

export function medalIcon(index,unlocked){
 const glyphs=[
  '<path d="M12 3l3 6 6 1-4.5 4.2 1 6.3L12 17.5 6.5 20.5l1-6.3L3 10l6-1 3-6z"/>',
  '<path d="M14.5 4.5l5 5L8 21H3v-5L14.5 4.5z"/>',
  '<circle cx="12" cy="10" r="5"/><path d="M9 15v5l3-2 3 2v-5"/>',
  '<path d="M12 2l7 4v6c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-4z"/>',
  '<path d="M4 20h16"/><path d="M6 16l6-12 6 12z"/>',
  '<polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9"/>',
  '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  '<path d="M12 2c2 4 6 6 6 11a6 6 0 1 1-12 0c0-3 2-6 3-7 0 2 1.2 3 2 3 0-3 1-5 1-7z"/>',
  '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16"/>',
  '<polygon points="13 2 4 14 11 14 10 22 20 10 13 10"/>',
  '<path d="M2 6s3-2 10-2 10 2 10 2v13s-3-2-10-2-10 2-10 2V6z"/>',
  '<polygon points="12 2 19 8 16 20 8 20 5 8 12 2"/>',
 ];
 return svg(glyphs[index%glyphs.length],`medal-svg ${unlocked?'lit':''}`);
}

export function rankPips(rank,max=5){
 return `<div class="rank-pips" aria-label="Rank ${rank} of ${max}">${Array.from({length:max},(_,i)=>`<span class="${i<rank?'lit':''}"></span>`).join('')}</div>`;
}

export function formatStatDeltas(text){
 return String(text||'').replace(/([+-]?\d+(?:\.\d+)?(?:%|x|s)?\b)/g,'<b class="stat-delta">$1</b>');
}
