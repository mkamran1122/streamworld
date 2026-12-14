import type { GameSlug } from '../types';

export interface GameHubFaqItem {
  question: string;
  answer: string;
}

export interface GameHubEditorialContent {
  intro: string;
  overview: string;
  discoverNote: string;
  faqs: readonly GameHubFaqItem[];
}

/**
 * Unique, factual editorial content for all 40 StreamWorld game hub pages.
 * Shared identically by runtime rendering (src/pages/CatalogPages.tsx) and
 * Vite prerendered HTML (vite.config.ts).
 *
 * Guidelines:
 * - Strictly verifiable gameplay facts; no invented release dates, player counts,
 *   rankings, sales figures, or unverified events.
 * - Describes only real StreamWorld features (live streams, videos/replays,
 *   country video filter, favorites, player reviews, community discussions,
 *   and related game hubs).
 */
export const GAME_HUB_CONTENT: Record<GameSlug, GameHubEditorialContent> = {
  'gta-6': {
    intro:
      'Rockstar Games returns to the neon coastline of Vice City and the broader state of Leonida in Grand Theft Auto VI. Follow trailer analyses, map studies, and community discussions gathered in one place on StreamWorld.',
    overview:
      'Grand Theft Auto VI shifts the long-running open-world action series back to a modern-day take on Vice City and surrounding regions of Leonida. Official previews highlight dense urban districts, coastal highways, varied wildlife areas, and character-driven crime storytelling.',
    discoverNote:
      'Use this hub to check live coverage as it goes up, watch breakdown videos and theory discussions filtered by country, save Grand Theft Auto VI to your favorites, share player reviews, or join topic threads in the StreamWorld community.',
    faqs: [
      {
        question: 'Where does Grand Theft Auto VI take place?',
        answer:
          'Official Rockstar Games previews set Grand Theft Auto VI in the fictional state of Leonida, centered around Vice City and surrounding coastal and rural regions.',
      },
      {
        question: 'How is the GTA 6 hub separated from GTA 5 on StreamWorld?',
        answer:
          'StreamWorld keeps dedicated pages for Grand Theft Auto VI and Grand Theft Auto V so trailer breakdowns, news videos, and discussions stay organized under the right title.',
      },
    ],
  },
  'gta-5': {
    intro:
      'Grand Theft Auto V combines a sprawling single-player crime story with the evolving sandbox of GTA Online. On StreamWorld, explore roleplay broadcasts, heist runs, stunt races, and creator storytelling set across Los Santos and Blaine County.',
    overview:
      'Developed by Rockstar Games, Grand Theft Auto V lets players switch across three protagonists in its story campaign while offering cooperative heists, custom races, businesses, and community-run roleplay servers in GTA Online. That mix of structured missions and free-roam improvisation keeps broadcasts varied across playstyles.',
    discoverNote:
      'Browse currently active streams above, filter recorded Los Santos videos by country, read or post community reviews, bookmark the hub for quick access, and discuss servers or heist strategies with other players.',
    faqs: [
      {
        question: 'What kinds of Grand Theft Auto V streams appear here?',
        answer:
          'Creators commonly stream custom roleplay servers, cooperative heist setups, stunt circuits, challenge runs, and GTA Online free-roam sessions matched specifically to GTA 5.',
      },
      {
        question: 'Can I filter GTA 5 videos by country on StreamWorld?',
        answer:
          'Yes. Use the country selector in the game header to narrow recorded Grand Theft Auto V videos and replays to a specific regional scene.',
      },
    ],
  },
  minecraft: {
    intro:
      'Minecraft turns simple voxel blocks into an open creative and survival canvas where every world unfolds differently. Discover megabuild broadcasts, hardcore survival series, SMP storytelling, and redstone engineering on StreamWorld.',
    overview:
      'Published by Mojang Studios, Minecraft supports creative building, resource-driven survival, cooperative multiplayer servers, and intricate automation using redstone mechanics. Between Java and Bedrock editions, community mods, and custom minigames, no two creator worlds follow the same script.',
    discoverNote:
      'Check live crafting and building sessions, catch up on long-form survival replays filtered by country, leave a player review, or head to the community board to talk seeds, mods, and build ideas.',
    faqs: [
      {
        question: 'Does this Minecraft hub cover both Java and Bedrock content?',
        answer:
          'Yes. Videos and live streams tagged as Minecraft, Minecraft Java, or Minecraft Bedrock are matched to this shared hub so builders and survival fans can browse them together.',
      },
      {
        question: 'What types of Minecraft projects are popular to watch?',
        answer:
          'Viewers often follow large-scale architectural builds, hardcore survival challenges, collaborative SMP roleplay, technical redstone farms, and custom adventure maps.',
      },
    ],
  },
  roblox: {
    intro:
      'Roblox brings together millions of player-made experiences spanning obstacle courses, tycoons, roleplay towns, and competitive arenas. Explore live showcase sessions, creator walkthroughs, and community game nights here.',
    overview:
      'Rather than focusing on a single campaign, Roblox operates as an online platform where independent creators publish interactive worlds and experiences across genres. Players move effortlessly between social hangouts, simulation builders, horror co-op maps, and fast-paced arcade challenges.',
    discoverNote:
      'Use this page to find live Roblox broadcasts when available, watch recorded showcases filtered by region, save Roblox to your favorites, and share impressions through reviews or community discussions.',
    faqs: [
      {
        question: 'What makes Roblox different from a traditional single-title game?',
        answer:
          'Roblox hosts a vast library of user-created experiences across genres like tycoons, obbies, roleplay, and strategy, so streams vary widely depending on the experience a creator selects.',
      },
      {
        question: 'How can I keep track of Roblox updates and discussions on StreamWorld?',
        answer:
          'Bookmark Roblox as a favorite game and open the Discuss button to browse or start threads in the StreamWorld community filtered for Roblox.',
      },
    ],
  },
  fortnite: {
    intro:
      'Fortnite blends vibrant battle royale matches with creative island building and rotating seasonal themes from Epic Games. Track Zero Build ranked climbs, custom UEFN showcases, and competitive cup coverage on StreamWorld.',
    overview:
      'Players drop onto an evolving island where survival combines looting, storm positioning, and quick gunplay—with classic building mechanics alongside the streamlined Zero Build format. Beyond battle royale, Fortnite supports creator-made islands, cooperative experiences, and live in-game seasonal transitions.',
    discoverNote:
      'Browse active Fortnite streams, review recorded highlights and guides by country, rate the game with a player review, or compare loadouts and map changes in the community section.',
    faqs: [
      {
        question: 'Are both Build and Zero Build streams included on this Fortnite page?',
        answer:
          'Yes. Fortnite broadcasts covering classic building modes, Zero Build lobbies, competitive events, and custom UEFN islands are all grouped inside this hub.',
      },
      {
        question: 'Can I find related battle royale hubs from here?',
        answer:
          'Scroll to the Related Games section on this page to jump directly to similar battle royale and action titles in the StreamWorld catalog.',
      },
    ],
  },
  'pubg-battlegrounds': {
    intro:
      'PUBG Battlegrounds helped define realistic squad battle royale play with deliberate gunplay, vehicle rotations, and large tactical maps. Follow PC squad matches, sniper highlights, and competitive scrim coverage on StreamWorld.',
    overview:
      'Published by KRAFTON, PUBG Battlegrounds rewards patience, terrain reading, and coordinated squad utility across expansive battlegrounds. Players scavenge weapons and armor, manage shrinking blue zones, and decide when to hold compounds or rotate across open ground for late-circle positioning.',
    discoverNote:
      'Use this PC-focused hub to spot live broadcasts, watch recorded replays filtered by country, save PUBG Battlegrounds to your favorites, and share tactical feedback through player reviews or community threads.',
    faqs: [
      {
        question: 'Is PUBG Battlegrounds kept separate from PUBG Mobile on StreamWorld?',
        answer:
          'Yes. PC and console PUBG Battlegrounds content maps to this hub, while mobile tournament and scrim coverage has its own dedicated PUBG Mobile page.',
      },
      {
        question: 'What skills stand out most in PUBG Battlegrounds broadcasts?',
        answer:
          'Viewers often look for recoil control, long-range sniping, smoke and grenade timing, early rotation calls, and disciplined late-circle cover usage.',
      },
    ],
  },
  'pubg-mobile': {
    intro:
      'PUBG Mobile brings tactical squad battle royale combat to handheld screens with fast match pacing and active regional scenes. Explore mobile scrims, qualifier broadcasts, and clutch endgame highlights on StreamWorld.',
    overview:
      'Published by Level Infinite and KRAFTON, PUBG Mobile adapts classic battle royale maps and gunplay for touch controls, gyroscope aiming, and shorter mobile sessions. Its structured tournament ecosystems and custom room scrimmages make it a staple across South Asia, Southeast Asia, the Middle East, and beyond.',
    discoverNote:
      'Browse active PUBG Mobile streams when creators are live, filter videos and replays by country—including regional hubs like India, Indonesia, and Pakistan—save favorites, and join community discussions.',
    faqs: [
      {
        question: 'Which aliases map to this PUBG Mobile hub?',
        answer:
          'StreamWorld matches listings tagged as PUBG Mobile or PUBGM to this page so mobile gameplay stays separated from the PC PUBG Battlegrounds catalog entry.',
      },
      {
        question: 'How can I narrow PUBG Mobile videos to a specific region?',
        answer:
          'Select a country from the video filter menu in the game header to focus on recorded PUBG Mobile replays and highlights tagged with that country.',
      },
    ],
  },
  'free-fire': {
    intro:
      'Free Fire delivers brisk mobile battle royale action built around quick drops, distinct character abilities, and approachable matches. Watch survival rounds, Clash Squad customs, and regional tournament streams on StreamWorld.',
    overview:
      'Created by Garena, Free Fire prioritizes rapid pacing and smooth performance across a wide range of mobile devices. Alongside classic survival matches, its 4v4 Clash Squad mode emphasizes round-based economy, aggressive close-range duels, and tight teamwork.',
    discoverNote:
      'Discover live Free Fire sessions, sort recorded videos and custom-room highlights by country, leave a player review, or connect with squad mates in the StreamWorld community.',
    faqs: [
      {
        question: 'Does this Free Fire hub include Free Fire MAX broadcasts?',
        answer:
          'Yes. Entries labeled Free Fire, Garena Free Fire, or Free Fire MAX are routed together to this hub so mobile fans can browse them in one place.',
      },
      {
        question: 'What is the difference between Free Fire battle royale and Clash Squad?',
        answer:
          'Battle royale pits players to be the last survivor on a shrinking map, whereas Clash Squad is a fast-paced 4v4 round-based mode with weapon purchasing between rounds.',
      },
    ],
  },
  'call-of-duty-warzone': {
    intro:
      'Call of Duty Warzone pairs fast, responsive first-person gunplay with high-tempo battle royale and Resurgence lobbies. Explore squad drops, Ranked Play climbs, and weapon loadout guides on StreamWorld.',
    overview:
      'Published by Activision, Warzone blends custom loadout drops, contract objectives, cash-driven buy stations, and Gulag second chances into large-scale skirmishes. Smaller Resurgence maps accelerate respawns and engagements, while standard Battle Royale puts greater emphasis on positioning and endgame planning.',
    discoverNote:
      'Check live Warzone broadcasts, filter VODs and loadout breakdowns by country, add the game to your favorites, and discuss weapon tuning or rotation strategy in the community.',
    faqs: [
      {
        question: 'Are Warzone and Call of Duty Mobile combined or separate here?',
        answer:
          'They have separate hubs on StreamWorld. PC and console Warzone matches appear on this page, while handheld gameplay lives on the Call of Duty Mobile hub.',
      },
      {
        question: 'What type of content is most useful on the Warzone hub?',
        answer:
          'Players commonly browse Ranked Play replays, Resurgence squad drops, custom loadout guides, movement breakdowns, and tournament watchalongs.',
      },
    ],
  },
  'call-of-duty-mobile': {
    intro:
      'Call of Duty Mobile packs classic multiplayer maps, Search & Destroy lobbies, and mobile battle royale into one handheld package. Follow ranked grinds, seasonal events, and tournament coverage on StreamWorld.',
    overview:
      'Published by Activision, Call of Duty Mobile combines crisp touch and controller-friendly FPS mechanics with recognizable scorestreaks, Gunsmith weapon customization, and rotating playlists. Players compete across tight 5v5 modes as well as larger squad battle royale matches.',
    discoverNote:
      'Browse active mobile FPS streams, filter recorded matches and Gunsmith guides by country, write a player review, or discuss seasonal metas with other community members.',
    faqs: [
      {
        question: 'Which abbreviations automatically route to Call of Duty Mobile?',
        answer:
          'StreamWorld maps Call of Duty Mobile, COD Mobile, CODM, and Call of Duty: Mobile to this hub while keeping Warzone content separate.',
      },
      {
        question: 'Does Call of Duty Mobile feature both multiplayer and battle royale?',
        answer:
          'Yes. It offers classic 5v5 modes such as Search & Destroy and Hardpoint alongside a standalone mobile battle royale mode.',
      },
    ],
  },
  'counter-strike-2': {
    intro:
      'Counter-Strike 2 refines the precision 5v5 tactical shooter formula on Valve’s Source 2 engine with responsive sub-tick gameplay and dynamic smokes. Follow Premier queues, Major qualifiers, and utility lineups on StreamWorld.',
    overview:
      'Valve’s competitive flagship pits attacking Terrorists against defending Counter-Terrorists over bomb-defusal rounds driven by strict economic management. Every duel hinges on crosshair placement, sound cues, coordinated flashes, and crisp team communication across timeless competitive maps.',
    discoverNote:
      'Check live CS2 broadcasts, browse recorded FACEIT matches and smoke tutorials by country, save Counter-Strike 2 to your favorites, and share thoughts in reviews or community threads.',
    faqs: [
      {
        question: 'What do players look for in Counter-Strike 2 videos and guides?',
        answer:
          'Common topics include map-specific smoke and pop-flash lineups, economy management, CT and T side executes, demo reviews, and competitive tournament highlights.',
      },
      {
        question: 'Are listings tagged CS2 included in this hub?',
        answer:
          'Yes. Streams and videos tagged as Counter-Strike 2, CS2, or Counter Strike 2 are matched directly to this page.',
      },
    ],
  },
  valorant: {
    intro:
      'VALORANT merges pinpoint tactical shooting with distinct agent abilities in high-stakes 5v5 attack-and-defense matches. Explore Radiant ranked streams, VCT watch parties, and agent utility guides on StreamWorld.',
    overview:
      'Created by Riot Games, VALORANT builds round-by-round tension around Spike plants, crisp gunplay, and synergy across Duelist, Initiator, Controller, and Sentinel roles. Learning how flashes, smokes, and recon tools open sites is just as vital as winning aim duels.',
    discoverNote:
      'Browse active VALORANT broadcasts, filter recorded guides and match replays by country, rate the game in Player Reviews, or discuss agent compositions on the community page.',
    faqs: [
      {
        question: 'How does VALORANT blend abilities with tactical gunplay?',
        answer:
          'Each agent brings signature utility—such as smokes, recon darts, flashes, or defensive traps—that sets up map control, while eliminations still rely on precise low-time-to-kill gunplay.',
      },
      {
        question: 'Where can I discuss VALORANT agents and patch changes on StreamWorld?',
        answer:
          'Click the Discuss button near the top of this page to jump straight to VALORANT-related community conversations or start a new post.',
      },
    ],
  },
  'league-of-legends': {
    intro:
      'League of Legends is a strategic 5v5 MOBA built around deep champion mastery, lane matchups, and objective-driven teamfights. Track solo queue climbs, LCK and LEC broadcasts, and macro analysis on StreamWorld.',
    overview:
      'Developed by Riot Games, League of Legends challenges two teams to control lanes, farm gold, secure neutral objectives like dragons and Baron, and ultimately destroy the opposing Nexus. Patch updates continually shift champion drafts, item paths, and regional pro strategies.',
    discoverNote:
      'Use this hub to find live LoL broadcasts, filter recorded coaching essays and pro highlights by country, bookmark the game, or talk drafts and role matchups with other players.',
    faqs: [
      {
        question: 'Do listings tagged LoL appear under League of Legends?',
        answer:
          'Yes. StreamWorld maps League of Legends and LoL entries directly to this hub so streams, guides, and replays stay consolidated.',
      },
      {
        question: 'What concepts help newer viewers follow League of Legends broadcasts?',
        answer:
          'Focus on the five lane roles, gold and experience leads, vision around major objectives, and how teams coordinate ultimates during decisive river or base fights.',
      },
    ],
  },
  'dota-2': {
    intro:
      'Dota 2 stands out as a deeply layered 5v5 MOBA defined by draft flexibility, active items, and high-stakes macro decisions. Explore Immortal bracket streams, qualifier coverage, and strategy coaching on StreamWorld.',
    overview:
      'Published by Valve, Dota 2 gives players access to a vast roster of heroes with unique synergies, terrain-altering mechanics, and impactful active items that reshape every match. From lane equilibrium and stacking camps to dramatic buyback defenses, every phase rewards careful planning.',
    discoverNote:
      'Browse active Dota 2 streams when live, watch recorded drafting analyses filtered by country, post a player review, or visit the community hub to discuss hero patches and lane builds.',
    faqs: [
      {
        question: 'What sets Dota 2 apart from other MOBAs?',
        answer:
          'Dota 2 emphasizes hero flexibility across positions, powerful active items, terrain interactions like high ground and destructible trees, and strategic mechanics such as creep denying and buybacks.',
      },
      {
        question: 'How can I browse other MOBA games on StreamWorld?',
        answer:
          'Click the MOBA category link above or explore the Related Games section below to navigate between Dota 2, League of Legends, and mobile MOBA hubs.',
      },
    ],
  },
  'mobile-legends-bang-bang': {
    intro:
      'Mobile Legends: Bang Bang brings quick, team-oriented 5v5 MOBA battles tailored for touch controls and short sessions. Discover Mythic ranked climbs, regional league broadcasts, and hero tutorials on StreamWorld.',
    overview:
      'Published by MOONTON Games, Mobile Legends: Bang Bang compresses classic three-lane arena strategy into energetic mobile clashes. Coordinated jungle rotations, emblem setups, Turtle and Lord contests, and crisp teamfight timing decide matches rapidly.',
    discoverNote:
      'Check live MLBB broadcasts, filter recorded replays and hero guides by country, save the game to your favorites, and share tips or ratings with the StreamWorld community.',
    faqs: [
      {
        question: 'Does the MLBB hub include mobile replays and guides?',
        answer:
          'Yes. Videos and streams matched to Mobile Legends: Bang Bang, Mobile Legends, or MLBB appear here whenever available, and you can filter videos by country.',
      },
      {
        question: 'How fast-paced are Mobile Legends: Bang Bang matches?',
        answer:
          'It is designed around mobile play, with quicker laning phases, early skirmishes, and objective fights around the Turtle and Lord compared to traditional PC MOBAs.',
      },
    ],
  },
  'honor-of-kings': {
    intro:
      'Honor of Kings delivers crisp 5v5 mobile MOBA action built around distinctive heroes, brisk lane skirmishes, and synchronized teamfights. Follow Grandmaster ranked streams and international event coverage on StreamWorld.',
    overview:
      'Developed by TiMi Studio Group and published by Level Infinite, Honor of Kings pairs accessible touch controls with meaningful macro depth across five specialized roles. Timely ganks, objective pacing, and balanced team compositions drive exciting comebacks.',
    discoverNote:
      'Find live Honor of Kings sessions, browse recorded guides filtered by region, add the hub to your favorites, and join community threads covering builds and lane tips.',
    faqs: [
      {
        question: 'Are listings tagged HOK routed to Honor of Kings?',
        answer:
          'Yes. StreamWorld maps Honor of Kings and HOK tags to this hub so tournament coverage and ranked videos stay grouped cleanly.',
      },
      {
        question: 'How can I explore similar mobile arena titles here?',
        answer:
          'Use the Mobile Gaming and MOBA category links near the top of the page or browse the Related Games cards further down.',
      },
    ],
  },
  'apex-legends': {
    intro:
      'Apex Legends fuses hero-shooter abilities with fast movement mechanics and tactical trio battle royale combat. Track Predator ranked pushes, movement tutorials, and ALGS scrims on StreamWorld.',
    overview:
      'Published by Electronic Arts, Apex Legends stands out for fluid sliding, ziplines, Legend synergy, and an intuitive ping communication system. Teams fight through escalating rings while managing armor upgrades, weapon attachments, and high-ground rotations.',
    discoverNote:
      'Browse active Apex broadcasts, filter movement breakdowns and ranked replays by country, leave a player review, or discuss Legend compositions in the community.',
    faqs: [
      {
        question: 'What makes Apex Legends broadcasts distinct from slower battle royales?',
        answer:
          'Longer gunfight time-to-kill, expressive movement techniques, Legend abilities, and constant third-party risks make positioning and trio coordination especially exciting to watch.',
      },
      {
        question: 'Can I filter Apex Legends videos by region?',
        answer:
          'Yes. Use the country dropdown in the hero header to narrow recorded Apex Legends videos and guides to a specific country scene.',
      },
    ],
  },
  'overwatch-2': {
    intro:
      'Overwatch 2 centers on energetic objective-based hero shooter battles built around Tank, Damage, and Support synergy. Watch Grandmaster ranked queues, OWCS broadcasts, and hero mastery guides on StreamWorld.',
    overview:
      'Published by Blizzard Entertainment, Overwatch 2 pits teams across Payload, Control, Push, and Flashpoint maps where timing ultimate abilities together swings fights dramatically. Counter-picking heroes and maintaining team tempo keep matches dynamic from opening skirmish to overtime.',
    discoverNote:
      'Check live Overwatch 2 streams, explore recorded VODs filtered by country, share your rating in Player Reviews, and join community chats around balance updates and team comps.',
    faqs: [
      {
        question: 'Are entries tagged OW2 or Overwatch matched here?',
        answer:
          'Yes. StreamWorld maps Overwatch 2, OW2, and Overwatch listings to this single hero shooter hub.',
      },
      {
        question: 'What roles form a standard Overwatch 2 team?',
        answer:
          'Teams organize around Tank, Damage, and Support heroes, combining frontline space creation, focused eliminations, healing, and utility to secure map objectives.',
      },
    ],
  },
  'rainbow-six-siege': {
    intro:
      'Rainbow Six Siege turns close-quarters tactical shooters into a chess match of destructible environments, drones, and operator gadgets. Follow Champion ranked stacks, site setups, and operator breakdowns on StreamWorld.',
    overview:
      'Developed by Ubisoft, Siege rewards map knowledge and information gathering as attackers breach reinforced walls and defenders reshape rooms with cameras, traps, and vertical angles. Every round evolves quickly once reconnaissance turns into a coordinated execute.',
    discoverNote:
      'Discover live Siege streams, filter setup tutorials and match replays by country, bookmark the hub, and discuss defender holds or attacking strategies with other players.',
    faqs: [
      {
        question: 'Why are cameras and drones so important in Rainbow Six Siege?',
        answer:
          'Information often decides rounds in Siege—spotting defender setups, clearing traps, and pinging anchors lets attackers plan breaches before risking a gunfight.',
      },
      {
        question: 'Does R6S or R6 Siege map to this hub?',
        answer:
          'Yes. StreamWorld groups Rainbow Six Siege, R6 Siege, R6S, and Tom Clancy’s Rainbow Six Siege under this single page.',
      },
    ],
  },
  'rocket-league': {
    intro:
      'Rocket League combines arcade-style football with rocket-powered cars, soaring aerials, and split-second team saves. Browse RLCS tournament coverage, high-rank 3v3 replays, and mechanic tutorials on StreamWorld.',
    overview:
      'Published by Psyonix, Rocket League is effortless to understand within seconds yet demands remarkable mechanical precision at higher ranks. Boost management, rotating back on defense, and passing plays in mid-air give competitive matches constant momentum.',
    discoverNote:
      'Check live Rocket League broadcasts, filter highlight videos and mechanic guides by country, leave a player review, or talk training packs and team play in the community.',
    faqs: [
      {
        question: 'What makes Rocket League easy to watch even for new viewers?',
        answer:
          'Its rules mirror indoor football with two goals, one ball, and a clear timer, making aerial goals, last-second saves, and overtime plays immediately readable.',
      },
      {
        question: 'How can I browse other sports and racing hubs on StreamWorld?',
        answer:
          'Click the Sports & Racing category tag above or explore the Related Games section below for football and competitive vehicle titles.',
      },
    ],
  },
  'ea-sports-fc-26': {
    intro:
      'EA Sports FC 26 brings club football simulation, custom tactical formations, and competitive online divisions together. Watch Weekend League runs, Pro Clubs matches, and formation breakdowns on StreamWorld.',
    overview:
      'Published by EA Sports, the FC series focuses on authentic pitch movement, squad building, career storylines, and head-to-head online competitions. Tactical instructions, player roles, and composure in the final third shape every close fixture.',
    discoverNote:
      'Browse active FC 26 streams, filter match replays and tactics guides by country, save the game to your favorites, and share opinions in Player Reviews or community threads.',
    faqs: [
      {
        question: 'Which EA Sports FC labels map to this hub?',
        answer:
          'StreamWorld routes EA Sports FC 26, EA Sports FC, EA FC 26, and FC 26 listings—along with recognized recent FC tags—into this dedicated hub.',
      },
      {
        question: 'What types of EA Sports FC 26 videos are helpful for players?',
        answer:
          'Viewers often seek tactical formation guides, Weekend League recaps, Career Mode rebuilds, defending tutorials, and Pro Clubs team highlights.',
      },
    ],
  },
  efootball: {
    intro:
      'eFootball delivers cross-platform football simulation spanning console, PC, and mobile competition. Track Dream Team division climbs, squad building tips, and Championship match coverage on StreamWorld.',
    overview:
      'Developed by KONAMI, eFootball focuses on responsive one-on-one duels, manual passing tempo, and building balanced squads across Dream Team events. Because it runs across platforms including mobile, it attracts an international community of tactical football fans.',
    discoverNote:
      'Find live eFootball broadcasts, narrow recorded replays and formation guides by country, bookmark the hub, and discuss player progressions with fellow fans.',
    faqs: [
      {
        question: 'Does the eFootball hub also match PES references?',
        answer:
          'Yes. Listings tagged as eFootball, eFootball 2026, or PES are directed to this hub so football simulation videos remain easy to discover.',
      },
      {
        question: 'Is eFootball categorized under both Sports and Mobile Gaming?',
        answer:
          'Yes. Because of its cross-platform and mobile presence, StreamWorld lists eFootball under both Sports & Racing and Mobile Gaming.',
      },
    ],
  },
  'genshin-impact': {
    intro:
      'Genshin Impact invites players across the sprawling fantasy world of Teyvat with elemental combat, story quests, and exploration. Discover Abyss clears, version update streams, and character build guides on StreamWorld.',
    overview:
      'Created by HoYoverse, Genshin Impact blends open-world discovery—gliding, climbing, puzzles, and regional stories—with four-character party combat driven by elemental reactions. Rotating events and newly introduced nations continually give creators fresh regions and team setups to showcase.',
    discoverNote:
      'Check live Genshin streams, watch recorded Spiral Abyss runs and exploration guides filtered by country, rate the game in Player Reviews, and join community threads on team compositions.',
    faqs: [
      {
        question: 'What is elemental reaction combat in Genshin Impact?',
        answer:
          'Swapping between party members to combine elements such as Hydro, Pyro, Electro, Cryo, Dendro, Anemo, and Geo triggers amplified damage, crowd control, or utility effects.',
      },
      {
        question: 'Can I filter Genshin Impact videos by country or language region?',
        answer:
          'Use the country filter in the hero bar to browse recorded Genshin Impact videos and guides tagged with a specific country.',
      },
    ],
  },
  'honkai-star-rail': {
    intro:
      'Honkai: Star Rail pairs space-fantasy storytelling aboard the Astral Express with crisp turn-based tactical combat. Follow Memory of Chaos clears, story playthroughs, and team build guides on StreamWorld.',
    overview:
      'Published by HoYoverse, Honkai: Star Rail swaps real-time action for strategic turn order, weakness breaking, skill-point management, and relic optimization. Challenging endgame modes invite creative team synergies across diverse character Paths and elements.',
    discoverNote:
      'Browse active Honkai: Star Rail streams, filter recorded boss clears and guides by country, save the hub as a favorite, and discuss character builds with other Trailblazers.',
    faqs: [
      {
        question: 'Are entries tagged HSR routed to Honkai: Star Rail?',
        answer:
          'Yes. StreamWorld maps Honkai: Star Rail, Honkai Star Rail, and HSR listings directly to this hub.',
      },
      {
        question: 'How does combat in Honkai: Star Rail differ from Genshin Impact?',
        answer:
          'Honkai: Star Rail uses turn-based combat focused on speed tuning, skill-point economy, and breaking enemy toughness bars rather than real-time movement and dodging.',
      },
    ],
  },
  'wuthering-waves': {
    intro:
      'Wuthering Waves blends open-world action exploration with fluid parries, dodges, and fast Resonator swaps. Watch Tower of Adversity runs, boss showcases, and build tutorials on StreamWorld.',
    overview:
      'Developed by Kuro Games, Wuthering Waves emphasizes responsive combat timing—rewarding perfect dodges, parries, and Echo abilities collected from defeated enemies. Players traverse varied post-apocalyptic landscapes while chaining Intro and Outro skills across three-character squads.',
    discoverNote:
      'Explore live Wuthering Waves sessions, catch up on recorded boss fights and Echo guides filtered by country, post a review, or talk team rotations in the community.',
    faqs: [
      {
        question: 'What are Echoes in Wuthering Waves?',
        answer:
          'Echoes are absorbable enemy abilities that grant stat bonuses and active combat skills, letting players tailor each Resonator’s build and playstyle.',
      },
      {
        question: 'Does WuWa map to the Wuthering Waves page?',
        answer:
          'Yes. StreamWorld matches both Wuthering Waves and its common abbreviation WuWa to this game hub.',
      },
    ],
  },
  'world-of-warcraft': {
    intro:
      'World of Warcraft anchors the MMORPG genre with sprawling continents, cooperative dungeon runs, and ambitious raid encounters. Track Mythic raid progression, high-key Mythic+ pushes, and arena streams on StreamWorld.',
    overview:
      'Published by Blizzard Entertainment, World of Warcraft offers decades of fantasy zones, structured guild raiding, timed Mythic+ dungeons, player-versus-player arenas, and classic progression realms. Teamwork, encounter preparation, and class mastery sit at the heart of endgame play.',
    discoverNote:
      'Check live WoW broadcasts, filter recorded raid guides and dungeon runs by country, bookmark the game, and share thoughts through reviews or community discussions.',
    faqs: [
      {
        question: 'Does this hub cover both retail World of Warcraft and Classic?',
        answer:
          'Yes. Listings tagged World of Warcraft, WoW, or World of Warcraft Classic are collected inside this single MMORPG hub.',
      },
      {
        question: 'What endgame activities do viewers watch most in WoW?',
        answer:
          'Popular broadcast formats include coordinated Mythic raiding, timed Mythic+ dungeon pushes, PvP arena matches, transmog runs, and expansion leveling.',
      },
    ],
  },
  'final-fantasy-xiv': {
    intro:
      'Final Fantasy XIV weaves an acclaimed story-driven MMORPG together with tightly choreographed raid fights and vibrant social hubs. Explore Savage and Ultimate progression, story streams, and housing tours on StreamWorld.',
    overview:
      'Published by Square Enix, Final Fantasy XIV lets a single character unlock and switch between every combat job, crafting discipline, and gathering role. Its cooperative trials and multi-phase raids demand clean positioning, visual telegraph reading, and steady party coordination.',
    discoverNote:
      'Browse active FFXIV broadcasts, watch recorded raid clears and housing showcases filtered by country, leave a player review, or discuss job changes in the community.',
    faqs: [
      {
        question: 'Are FFXIV and FF14 streams grouped together here?',
        answer:
          'Yes. StreamWorld matches Final Fantasy XIV, FFXIV, FF14, Final Fantasy 14, and FINAL FANTASY XIV Online to this hub.',
      },
      {
        question: 'Do players need multiple characters to try different classes in FFXIV?',
        answer:
          'No. Final Fantasy XIV’s Armoury System lets one character unlock and swap between combat, crafting, and gathering jobs freely.',
      },
    ],
  },
  rust: {
    intro:
      'Rust drops players onto harsh island servers where scavenging, base design, alliances, and high-stakes raids shape every wipe cycle. Follow wipe-day stories, base builds, and raid defense marathons on StreamWorld.',
    overview:
      'Developed by Facepunch Studios, Rust mixes survival gathering with unforgiving open-world PvP and player-run social dynamics. Whether fortifying a compact starter base or defending an elaborate compound across multiple days, tension rises with every resource run.',
    discoverNote:
      'Find live Rust broadcasts, browse recorded wipe movies and building guides filtered by country, bookmark the hub, and share your survival stories in reviews or community threads.',
    faqs: [
      {
        question: 'What is a wipe in Rust?',
        answer:
          'A wipe resets map structures, inventories, and sometimes blueprints on a scheduled cycle, giving every player and group a fresh start on the server.',
      },
      {
        question: 'What makes Rust stories popular to watch as replays?',
        answer:
          'Because alliances, rivalries, base raids, and unexpected recoveries play out organically over hours, edited wipe documentaries and long streams feel like unscripted dramas.',
      },
    ],
  },
  'ark-survival-ascended': {
    intro:
      'ARK: Survival Ascended reimagines prehistoric survival with upgraded visuals, base building, dinosaur taming, and expansive tribe cooperation. Discover taming guides, boss prep, and PvP/PvE server broadcasts on StreamWorld.',
    overview:
      'Published by Studio Wildcard, ARK tasks players with enduring harsh biomes while taming, breeding, and riding creatures ranging from small scouts to massive apex beasts. Cooperative tribes coordinate resource networks, cave runs, and multi-stage boss arena battles.',
    discoverNote:
      'Browse active ARK streams, filter recorded base builds and taming videos by country, leave a player review, or trade server tips with community members.',
    faqs: [
      {
        question: 'Does ASA map to ARK: Survival Ascended here?',
        answer:
          'Yes. StreamWorld groups ARK: Survival Ascended, ARK Survival Ascended, and ASA under this dedicated hub.',
      },
      {
        question: 'What is the core progression loop in ARK?',
        answer:
          'Players gather resources, construct shelter, tame and breed creatures to aid exploration and combat, unlock stronger gear tiers, and challenge world bosses.',
      },
    ],
  },
  palworld: {
    intro:
      'Palworld combines open-world survival crafting with creature collecting, automated base building, and cooperative boss battles. Watch base optimization setups, breeding experiments, and tower expeditions on StreamWorld.',
    overview:
      'Developed by Pocketpair, Palworld lets players befriend diverse creatures called Pals that assist both in exploration and back at camp—farming, crafting, smelting, and defending bases. Solo worlds and co-op servers encourage creative layouts and streamlined production chains.',
    discoverNote:
      'Check live Palworld streams, filter recorded base guides and breeding tutorials by country, favorite this page, and connect with fellow builders in the community.',
    faqs: [
      {
        question: 'How do Pals fit into survival progression?',
        answer:
          'Each Pal offers unique partner skills and work suitabilities, meaning they help gather materials, power crafting stations, traverse terrain, and fight alongside players.',
      },
      {
        question: 'Can I compare Palworld with other survival sandboxes on StreamWorld?',
        answer:
          'Yes. Open the Survival & Sandbox category link or scroll to Related Games to move smoothly between Palworld, ARK, Rust, Minecraft, and Terraria.',
      },
    ],
  },
  'marvel-rivals': {
    intro:
      'Marvel Rivals brings fast 6v6 team hero shooter action filled with iconic superheroes, villains, destructible maps, and Team-Up abilities. Follow competitive ranked climbs and tournament scrims on StreamWorld.',
    overview:
      'Published by NetEase Games, Marvel Rivals organizes rosters around Vanguard, Duelist, and Strategist roles whose pairings unlock special Team-Up attacks and buffs. Dynamic arena destruction alters sightlines mid-match, keeping fights lively and adaptive.',
    discoverNote:
      'Browse active Marvel Rivals streams, filter recorded ranked matches and hero guides by country, share a player review, and talk Team-Up combos in the community hub.',
    faqs: [
      {
        question: 'How do Team-Up abilities work in Marvel Rivals?',
        answer:
          'Pairing specific heroes together on the same 6v6 roster unlocks bonus cooperative skills or passives that reward thoughtful team composition.',
      },
      {
        question: 'Where can I find other tactical hero shooters on StreamWorld?',
        answer:
          'Use the FPS & Tactical Shooter category link above or browse the Related Games cards to jump to titles such as Overwatch 2 and VALORANT.',
      },
    ],
  },
  'dead-by-daylight': {
    intro:
      'Dead by Daylight creates tense asymmetric 4v1 matches where four survivors work to repair generators and escape a relentless killer. Explore chase highlights, perk build guides, and custom games on StreamWorld.',
    overview:
      'Developed by Behaviour Interactive, Dead by Daylight blends stealth, mind games, pallet looping, and cooperative rescues inside compact horror-inspired maps. Mix-and-match perks let both survivors and killers tailor unique strategies around tracking, healing, or generator pressure.',
    discoverNote:
      'Check live Dead by Daylight broadcasts, filter recorded guides and tournament sets by country, save the game as a favorite, and discuss perk builds in the community.',
    faqs: [
      {
        question: 'How does an asymmetric 4v1 match play out in Dead by Daylight?',
        answer:
          'Four survivors collaborate to repair five generators and power exit gates while one killer hunts them down using distinct powers, tracking tools, and perks.',
      },
      {
        question: 'Are DBD streams routed to this hub?',
        answer:
          'Yes. Listings tagged Dead by Daylight or DBD match automatically to this dedicated game page.',
      },
    ],
  },
  'brawl-stars': {
    intro:
      'Brawl Stars packs brisk 3v3 and solo arena battles into colorful, easy-to-read mobile matches. Discover ranked Gem Grab and Brawl Ball pushes, World Finals qualifiers, and Brawler guides on StreamWorld.',
    overview:
      'Developed by Supercell, Brawl Stars mixes objective-based modes—such as Gem Grab, Brawl Ball, Heist, and Knockout—with distinctive Brawlers unlocked with Gadgets, Star Powers, and Hypercharges. Short rounds reward smart lane positioning and coordinated pushes.',
    discoverNote:
      'Browse active Brawl Stars streams, filter recorded guides and competitive sets by country, post a review, or discuss drafting picks with other players.',
    faqs: [
      {
        question: 'Which modes appear most often in competitive Brawl Stars play?',
        answer:
          'Objective 3v3 modes like Gem Grab, Brawl Ball, Bounty, Heist, Hot Zone, and Knockout form the backbone of ranked drafts and esports sets.',
      },
      {
        question: 'Can I discover other Supercell mobile games from here?',
        answer:
          'Yes. Explore the Mobile Gaming category tag or check the Related Games links to navigate to Clash Royale, Clash of Clans, and other mobile hubs.',
      },
    ],
  },
  'clash-royale': {
    intro:
      'Clash Royale blends real-time card deployment, elixir management, and lane defense into intense mobile duels. Track ladder pushes, meta deck showcases, and CRL competitive matches on StreamWorld.',
    overview:
      'Created by Supercell, Clash Royale challenges players to outplay opponents in real time by building balanced eight-card decks, defending bridge pressure, and converting counter-pushes into tower damage. Counting opponent card cycles and timing spells carefully often decide overtime finishes.',
    discoverNote:
      'Check live Clash Royale broadcasts, filter recorded deck guides and replays by country, bookmark the game, and share deck ideas in the community.',
    faqs: [
      {
        question: 'Why does elixir counting matter in Clash Royale?',
        answer:
          'Every card costs elixir to deploy, so tracking when an opponent spends heavily lets you punish weak defenses on the opposite lane or defend efficiently.',
      },
      {
        question: 'How does StreamWorld organize Clash Royale videos by region?',
        answer:
          'Use the country selector in the game header to narrow recorded Clash Royale replays and deck tutorials to a selected country.',
      },
    ],
  },
  'clash-of-clans': {
    intro:
      'Clash of Clans centers on long-term base design, army composition planning, and coordinated clan wars on mobile. Watch Clan War League attacks, base layouts, and strategy walkthroughs on StreamWorld.',
    overview:
      'Published by Supercell, Clash of Clans pairs village upgrading and resource planning with tactical real-time raids. Funneling troops, timing spells, deploying Hero equipment, and adapting to opponent base compartments remain central to earning three-star attacks.',
    discoverNote:
      'Browse active Clash of Clans broadcasts, filter recorded war attacks and layout guides by country, leave a player review, or connect with clan players in the community.',
    faqs: [
      {
        question: 'Are entries tagged COC included in Clash of Clans?',
        answer:
          'Yes. StreamWorld maps Clash of Clans and COC references to this hub so strategy videos and war broadcasts stay organized together.',
      },
      {
        question: 'What concepts help improve Clash of Clans attacks?',
        answer:
          'Focus on creating a reliable funnel for main troops, analyzing compartment layouts and key defenses before deploying, and pacing spell drops around high-damage zones.',
      },
    ],
  },
  'stumble-guys': {
    intro:
      'Stumble Guys delivers lighthearted party knockout races where dozens of players dash, jump, and tumble across colorful obstacle courses. Explore custom viewer lobbies, Block Dash clutches, and community events on StreamWorld.',
    overview:
      'Published by Scopely, Stumble Guys turns chaotic physics-driven rounds into brisk, accessible multiplayer sessions across mobile and other platforms. Knowing map shortcuts, timing dives carefully, and staying calm in crowded elimination rounds separate finalists from early knockouts.',
    discoverNote:
      'Check live Stumble Guys sessions, filter recorded obstacle runs and viewer tournaments by country, favorite this hub, and join casual discussions with other fans.',
    faqs: [
      {
        question: 'Why is Block Dash a favorite mode among Stumble Guys streamers?',
        answer:
          'Its repeating laser blocks and moving walls reward crisp jumps, quick recovery, and competitive mind games during elimination finales.',
      },
      {
        question: 'Is Stumble Guys listed under both Action & Adventure and Mobile Gaming?',
        answer:
          'Yes. Those two categories link Stumble Guys with other approachable party and mobile hubs across StreamWorld.',
      },
    ],
  },
  'among-us': {
    intro:
      'Among Us turns simple spaceship chores into gripping social deduction debates full of bluffs, alibis, and sudden votes. Watch modded crewmate lobbies, detective plays, and creator group sessions on StreamWorld.',
    overview:
      'Created by Innersloth, Among Us assigns players secretly as Crewmates completing tasks or Impostors sabotaging systems and eliminating witnesses. Emergency meetings shift the pace from stealthy movement into lively voice debates built around timing, movement paths, and trust.',
    discoverNote:
      'Browse active Among Us broadcasts, filter recorded lobby highlights by country, post a player review, or share custom rules and role ideas in the community.',
    faqs: [
      {
        question: 'What makes modded Among Us lobbies popular on streams?',
        answer:
          'Community mods introduce extra crewmate, impostor, and neutral roles that create fresh deduction puzzles and unpredictable meetings for recurring creator groups.',
      },
      {
        question: 'How are Among Us matches typically won?',
        answer:
          'Crewmates win by finishing all tasks or voting out every Impostor, while Impostors win by triggering critical sabotages or matching the remaining Crewmate count.',
      },
    ],
  },
  terraria: {
    intro:
      'Terraria blends 2D sandbox building with deep cavern exploration, crafting progression, and escalating boss fights. Discover Master Mode challenges, modded Calamity adventures, and intricate pixel builds on StreamWorld.',
    overview:
      'Developed by Re-Logic, Terraria starts with humble wood tools before expanding into magic, ranged, melee, and summoner builds across floating islands, corrupted biomes, and underground temples. Boss arenas, housing layouts, and community mods give every playthrough a distinct rhythm.',
    discoverNote:
      'Find live Terraria streams, filter recorded boss runs and build showcases by country, bookmark the game, and talk loadout progression or mods on the community page.',
    faqs: [
      {
        question: 'What are the main combat classes players build in Terraria?',
        answer:
          'Armor and accessory bonuses naturally encourage four playstyles: melee, ranged, magic, and summoner—though players can freely mix gear whenever they like.',
      },
      {
        question: 'How does StreamWorld connect Terraria with similar sandbox games?',
        answer:
          'Use the Survival & Sandbox category link or the Related Games section below to move between Terraria, Minecraft, Rust, ARK, and Palworld.',
      },
    ],
  },
  'elden-ring': {
    intro:
      'Elden Ring opens up a vast dark-fantasy world packed with towering bosses, hidden dungeons, and expressive build variety. Explore challenge runs, Shadow of the Erdtree coverage, PvP duels, and lore essays on StreamWorld.',
    overview:
      'Created by FromSoftware and published with Bandai Namco, Elden Ring pairs methodical stamina-based combat with the freedom to roam the Lands Between at your own pace. Exploring freely lets players gather weapons, incantations, sorceries, and spirit ashes to overcome formidable encounters.',
    discoverNote:
      'Browse active Elden Ring broadcasts, filter recorded boss guides and lore videos by country, leave a player review, or discuss build stats and boss strategies in the community.',
    faqs: [
      {
        question: 'What makes Elden Ring builds so varied to watch?',
        answer:
          'Dozens of weapon classes, Ashes of War, sorceries, incantations, and talismans support everything from nimble bleed setups and colossal greatswords to caster-focused runs.',
      },
      {
        question: 'Does this hub include Shadow of the Erdtree content?',
        answer:
          'Yes. Exploration videos, boss guides, and challenge streams covering both the base game and Shadow of the Erdtree expansion appear under Elden Ring.',
      },
    ],
  },
  'red-dead-redemption-2': {
    intro:
      'Red Dead Redemption 2 crafts an atmospheric frontier journey through richly detailed towns, plains, and wilderness camps. Follow cinematic story playthroughs, open-world exploration, and Red Dead Online sessions on StreamWorld.',
    overview:
      'Developed by Rockstar Games, Red Dead Redemption 2 balances deliberate gunfights and horseback exploration with quiet camp interactions, wildlife tracking, and evolving world details. Its measured pacing lends itself naturally to narrative streams and scenic deep dives.',
    discoverNote:
      'Check live RDR2 streams, filter recorded story highlights and free-roam videos by country, save the game to your favorites, and share impressions via player reviews or discussions.',
    faqs: [
      {
        question: 'Are listings tagged RDR2 or RDR 2 mapped to Red Dead Redemption 2?',
        answer:
          'Yes. StreamWorld maps Red Dead Redemption 2, RDR2, and RDR 2 listings directly to this hub.',
      },
      {
        question: 'What types of Red Dead Redemption 2 videos are featured on this hub?',
        answer:
          'When available, players browse story playthroughs, horseback exploration, wildlife and secret discovery guides, cinematic captures, and Red Dead Online posse sessions.',
      },
    ],
  },
};

export function getGameHubContent(slug: GameSlug): GameHubEditorialContent {
  return GAME_HUB_CONTENT[slug];
}
