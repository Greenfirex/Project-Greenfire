// Zvuky hry — načte je jednou při startu a přehrává náhodné varianty bez vrstvení přes sebe.
// Zvlášť k tomu drží zvuk lesa (den, noc, jeskyně), vodu a praskání ohně (táborák, pochodeň) podle vzdálenosti
// a občasné hlasy zvířat v pozadí.
// Venkovní zvuky jdou přes společný filtr, který je v úkrytu (stavba) ztiší a ztlumí jako přes zeď.
// V džungli les vystřídají dvě smyčky džungle najednou; jejich poměr se pomalu přelévá, aby opakování nebylo slyšet.
// Místo (přístav, hospoda) přepne hudbu na vlastní skladbu; přístav vystřídá les vlastní smyčkou, hospoda přidá
// svou kulisu a občasné zvuky.
// Počasí přidá déšť (slabý a silný, ve stavbě bubnování na střechu), vítr a hromy po blescích; v dešti zvířata spíš mlčí.
import { randomIn } from '../../utils/rng.js';
import { ASSET_DIRS } from '../../data/catalogs/assetPaths.js';

const CLIPS = {
  chop: ['gather/chop_1', 'gather/chop_3'],
  mine: ['gather/mine_1', 'gather/mine_2', 'gather/mine_4', 'gather/mine_5'],
  bare: ['gather/chop_2', 'gather/mine_3'],
  miss: ['combat/miss_1.ogg', 'combat/miss_2.ogg', 'combat/miss_3.ogg', 'combat/miss_4.ogg', 'combat/miss_5.ogg', 'combat/miss_6.ogg'],
  hurt: ['combat/hurt_1.ogg', 'combat/hurt_2.ogg', 'combat/hurt_3.ogg'],
  hurtCrit: ['combat/hurt_crit_1.ogg', 'combat/hurt_crit_2.ogg'],
  fall: ['gather/treefall_1.ogg', 'gather/treefall_2.ogg', 'gather/treefall_3.ogg'],
  hitPunch: ['combat/punch_1.ogg', 'combat/punch_2.ogg', 'combat/punch_3.ogg', 'combat/punch_4.ogg'],
  hitClub: ['combat/club_1.ogg', 'combat/club_2.ogg', 'combat/club_3.ogg', 'combat/club_4.ogg'],
  hitBlade: ['combat/blade_edge_1.ogg', 'combat/blade_edge_2.ogg', 'combat/blade_edge_3.ogg', 'combat/blade_edge_4.ogg'],
  fleshCut: ['combat/flesh_cut_1.ogg', 'combat/flesh_cut_2.ogg'],
  hitCrit: ['combat/hit_crit_1.ogg', 'combat/hit_crit_2.ogg', 'combat/hit_crit_3.ogg'],
  hitSpear: ['combat/hit_spear_1.ogg', 'combat/hit_spear_2.ogg', 'combat/hit_spear_3.ogg'],
  bowRelease: ['combat/bow_release_1.ogg', 'combat/bow_release_2.ogg', 'combat/bow_release_3.ogg', 'combat/bow_release_4.ogg'],
  hitArrow: ['combat/arrow_hit_1.ogg', 'combat/arrow_hit_2.ogg', 'combat/arrow_hit_3.ogg', 'combat/arrow_hit_4.ogg'],
  arrowGround: ['combat/arrow_ground_1.ogg'],
  shieldBlock: ['combat/shield_block.ogg'],
  weaponDraw: ['combat/weapon_draw_1.ogg', 'combat/weapon_draw_2.ogg'],
  weaponSheathe: ['combat/weapon_sheathe_1.ogg', 'combat/weapon_sheathe_2.ogg'],
  dodgeRoll: ['player/dodge_roll_1.ogg', 'player/dodge_roll_2.ogg', 'player/dodge_roll_3.ogg'],
  grunt: ['player/grunt_1.ogg', 'player/grunt_2.ogg', 'player/grunt_3.ogg', 'player/grunt_4.ogg'],
  playerHurt: ['player/player_hurt_1.ogg', 'player/player_hurt_2.ogg', 'player/player_hurt_3.ogg', 'player/player_hurt_4.ogg'],
  playerDeath: ['player/player_death_1.ogg', 'player/player_death_2.ogg'],
  deathSting: ['player/death_sting_1.ogg'],
  outOfBreath: ['player/out_of_breath_1.ogg', 'player/out_of_breath_2.ogg'],
  stomachGrowl: ['player/stomach_1.ogg', 'player/stomach_2.ogg', 'player/stomach_3.ogg', 'player/stomach_4.ogg'],
  heartbeat: ['player/heartbeat.ogg'],
  wakeUp: ['player/wake_up_1.ogg'],
  stepGrass: ['steps/dirtstep_1', 'steps/dirtstep_2', 'steps/dirtstep_3'],
  stepWood: ['steps/woodstep_1', 'steps/woodstep_2', 'steps/woodstep_3'],
  stepStone: ['steps/stonestep_1', 'steps/stonestep_2', 'steps/stonestep_3'],
  stepSand: ['steps/sandstep_1.ogg', 'steps/sandstep_2.ogg', 'steps/sandstep_3.ogg', 'steps/sandstep_4.ogg'],
  stepWater: ['steps/waterstep_1', 'steps/waterstep_2', 'steps/waterstep_3', 'steps/waterstep_4', 'steps/waterstep_5'],
  waterEnter: ['steps/water_enter_1.ogg', 'steps/water_enter_2.ogg'],
  ignite: ['fire/ignite_1', 'fire/ignite_2'],
  turtleAlert: ['creatures/turtle/turtle_alert_1.ogg', 'creatures/turtle/turtle_alert_2.ogg'],
  turtleCharge: ['creatures/turtle/turtle_charge_1.ogg', 'creatures/turtle/turtle_charge_2.ogg'],
  turtleBite: ['creatures/turtle/turtle_bite_1.ogg', 'creatures/turtle/turtle_bite_2.ogg', 'creatures/turtle/turtle_bite_3.ogg'],
  turtleSnapHiss: ['creatures/turtle/turtle_snap_hiss_1.ogg', 'creatures/turtle/turtle_snap_hiss_2.ogg', 'creatures/turtle/turtle_snap_hiss_3.ogg'],
  turtleHit: ['creatures/turtle/turtle_hit_1.ogg', 'creatures/turtle/turtle_hit_2.ogg', 'creatures/turtle/turtle_hit_3.ogg'],
  turtlePain: ['creatures/turtle/turtle_pain_1.ogg', 'creatures/turtle/turtle_pain_2.ogg', 'creatures/turtle/turtle_pain_3.ogg'],
  turtleDeath: ['creatures/turtle/turtle_death_1.ogg', 'creatures/turtle/turtle_death_2.ogg'],
  turtleIdle: ['creatures/turtle/turtle_idle_1.ogg', 'creatures/turtle/turtle_idle_2.ogg', 'creatures/turtle/turtle_idle_3.ogg', 'creatures/turtle/turtle_idle_4.ogg'],
  devilDig: ['creatures/devil/devil_dig_1.ogg', 'creatures/devil/devil_dig_2.ogg', 'creatures/devil/devil_dig_3.ogg'],
  devilBite: ['creatures/devil/devil_bite_1.ogg', 'creatures/devil/devil_bite_2.ogg', 'creatures/devil/devil_bite_3.ogg'],
  devilHit: ['creatures/devil/devil_hit_1.ogg', 'creatures/devil/devil_hit_2.ogg'],
  devilDeath: ['creatures/devil/devil_death_1.ogg'],
  devilGrowl: ['creatures/devil/devil_growl_1.ogg'],
  koaAlert: ['creatures/koa/koa_alert_1.ogg', 'creatures/koa/koa_alert_2.ogg'],
  koaGrowl: ['creatures/koa/koa_growl_1.ogg', 'creatures/koa/koa_growl_2.ogg'],
  koaBeak: ['creatures/koa/koa_bite_1.ogg', 'creatures/koa/koa_bite_2.ogg', 'creatures/koa/koa_bite_3.ogg'],
  koaClaws: ['creatures/koa/koa_claws_1.ogg', 'creatures/koa/koa_claws_2.ogg', 'creatures/koa/koa_claws_3.ogg', 'creatures/koa/koa_claws_4.ogg'],
  koaHit: ['creatures/koa/koa_hit_1.ogg', 'creatures/koa/koa_hit_2.ogg'],
  koaDeath: ['creatures/koa/koa_death_1.ogg', 'creatures/koa/koa_death_2.ogg'],
  koaChirp: ['creatures/koa/koa_chirp_1.ogg', 'creatures/koa/koa_chirp_2.ogg', 'creatures/koa/koa_chirp_3.ogg'],
  koaPeck: ['creatures/koa/koa_peck_1.ogg', 'creatures/koa/koa_peck_2.ogg'],
  koaSnap: ['creatures/koa/koa_bite_1.ogg', 'creatures/koa/koa_bite_2.ogg', 'creatures/koa/koa_bite_3.ogg'],
  ratAlert: ['creatures/rat/rat_alert_1.ogg', 'creatures/rat/rat_alert_2.ogg'],
  ratCharge: ['creatures/rat/rat_charge_1.ogg', 'creatures/rat/rat_charge_2.ogg'],
  ratBite: ['creatures/rat/rat_bite_1.ogg', 'creatures/rat/rat_bite_2.ogg', 'creatures/rat/rat_bite_3.ogg'],
  ratHit: ['creatures/rat/rat_hit_1.ogg', 'creatures/rat/rat_hit_2.ogg'],
  ratDeath: ['creatures/rat/rat_death_1.ogg', 'creatures/rat/rat_death_2.ogg'],
  ratIdle: ['creatures/rat/rat_idle_1.ogg', 'creatures/rat/rat_idle_2.ogg', 'creatures/rat/rat_idle_3.ogg'],
  boarAlert: ['creatures/boar/boar_alert_1.ogg', 'creatures/boar/boar_alert_2.ogg', 'creatures/boar/boar_alert_3.ogg'],
  boarCharge: ['creatures/boar/boar_charge_1.ogg', 'creatures/boar/boar_charge_2.ogg', 'creatures/boar/boar_charge_3.ogg'],
  boarBite: ['creatures/boar/boar_bite_1.ogg', 'creatures/boar/boar_bite_2.ogg', 'creatures/boar/boar_bite_3.ogg', 'creatures/boar/boar_bite_4.ogg'],
  boarHit: ['creatures/boar/boar_hit_1.ogg', 'creatures/boar/boar_hit_2.ogg', 'creatures/boar/boar_hit_3.ogg', 'creatures/boar/boar_hit_4.ogg'],
  boarDeath: ['creatures/boar/boar_death_1.ogg', 'creatures/boar/boar_death_2.ogg'],
  boarIdle: ['creatures/boar/boar_idle_1.ogg', 'creatures/boar/boar_idle_2.ogg', 'creatures/boar/boar_idle_3.ogg', 'creatures/boar/boar_idle_4.ogg'],
  boarSearch: ['creatures/boar/boar_search_1.ogg', 'creatures/boar/boar_search_2.ogg', 'creatures/boar/boar_search_3.ogg'],
  boarGiveup: ['creatures/boar/boar_giveup_1.ogg', 'creatures/boar/boar_giveup_2.ogg', 'creatures/boar/boar_giveup_3.ogg'],
  boarRush: ['creatures/boar/boar_rush_1.ogg', 'creatures/boar/boar_rush_2.ogg', 'creatures/boar/boar_rush_3.ogg'],
  boarRam: ['creatures/boar/boar_ram_1.ogg', 'creatures/boar/boar_ram_2.ogg', 'creatures/boar/boar_ram_3.ogg'],
  boarPaw: ['creatures/boar/boar_paw_1.ogg', 'creatures/boar/boar_paw_2.ogg', 'creatures/boar/boar_paw_3.ogg'],
  boarSnore: ['creatures/boar/boar_snore_1.ogg', 'creatures/boar/boar_snore_2.ogg', 'creatures/boar/boar_snore_3.ogg'],
  boarWake: ['creatures/boar/boar_wake_1.ogg', 'creatures/boar/boar_wake_2.ogg', 'creatures/boar/boar_wake_3.ogg'],
  boarBodyfall: ['creatures/boar/boar_bodyfall_1.ogg', 'creatures/boar/boar_bodyfall_2.ogg', 'creatures/boar/boar_bodyfall_3.ogg'],
  toadAlert: ['creatures/toad/toad_alert_1.ogg', 'creatures/toad/toad_alert_2.ogg'],
  toadShoot: ['creatures/toad/toad_shoot_1.ogg', 'creatures/toad/toad_shoot_2.ogg', 'creatures/toad/toad_shoot_3.ogg'],
  toadShotHit: ['creatures/toad/toad_shothit_1.ogg', 'creatures/toad/toad_shothit_2.ogg', 'creatures/toad/toad_shothit_3.ogg'],
  toadHit: ['creatures/toad/toad_hit_1.ogg', 'creatures/toad/toad_hit_2.ogg'],
  toadIdle: ['creatures/toad/toad_idle_1.ogg', 'creatures/toad/toad_idle_2.ogg'],
  toadSearch: ['creatures/toad/toad_search_1.ogg', 'creatures/toad/toad_search_2.ogg'],
  toadGiveup: ['creatures/toad/toad_giveup_1.ogg'],
  toadCharge: ['creatures/toad/toad_charge_1.ogg', 'creatures/toad/toad_charge_2.ogg'],
  toadDeath: ['creatures/toad/toad_death_1.ogg', 'creatures/toad/toad_death_2.ogg'],
  toadBodyfall: ['creatures/toad/toad_bodyfall_1.ogg', 'creatures/toad/toad_bodyfall_2.ogg', 'creatures/toad/toad_bodyfall_3.ogg'],
  toadHop: ['creatures/toad/toad_hop_1.ogg', 'creatures/toad/toad_hop_2.ogg', 'creatures/toad/toad_hop_3.ogg'],
  goblinWarriorAlert: ['creatures/goblin/goblin_warrior_alert_1.ogg', 'creatures/goblin/goblin_warrior_alert_2.ogg'],
  goblinWarriorCharge: ['creatures/goblin/goblin_warrior_charge_1.ogg', 'creatures/goblin/goblin_warrior_charge_2.ogg'],
  goblinWarriorStrike: ['creatures/goblin/goblin_warrior_strike_1.ogg', 'creatures/goblin/goblin_warrior_strike_2.ogg', 'creatures/goblin/goblin_warrior_strike_3.ogg'],
  goblinWarriorLeap: ['creatures/goblin/goblin_warrior_leap_1.ogg', 'creatures/goblin/goblin_warrior_leap_2.ogg'],
  goblinWarriorHit: ['creatures/goblin/goblin_warrior_hit_1.ogg', 'creatures/goblin/goblin_warrior_hit_2.ogg', 'creatures/goblin/goblin_warrior_hit_3.ogg'],
  goblinWarriorKnock: ['creatures/goblin/goblin_warrior_knock_1.ogg', 'creatures/goblin/goblin_warrior_knock_2.ogg'],
  goblinWarriorDeath: ['creatures/goblin/goblin_warrior_death_1.ogg', 'creatures/goblin/goblin_warrior_death_2.ogg'],
  goblinWarriorIdle: ['creatures/goblin/goblin_warrior_idle_1.ogg', 'creatures/goblin/goblin_warrior_idle_2.ogg', 'creatures/goblin/goblin_warrior_idle_3.ogg', 'creatures/goblin/goblin_warrior_idle_4.ogg'],
  goblinWarriorSearch: ['creatures/goblin/goblin_warrior_search_1.ogg', 'creatures/goblin/goblin_warrior_search_2.ogg', 'creatures/goblin/goblin_warrior_search_3.ogg'],
  goblinWarriorGiveup: ['creatures/goblin/goblin_warrior_giveup_1.ogg', 'creatures/goblin/goblin_warrior_giveup_2.ogg'],
  goblinWarriorWake: ['creatures/goblin/goblin_warrior_wake_1.ogg', 'creatures/goblin/goblin_warrior_wake_2.ogg'],
  goblinWarriorSnore: ['creatures/goblin/goblin_warrior_snore_1.ogg', 'creatures/goblin/goblin_warrior_snore_2.ogg', 'creatures/goblin/goblin_warrior_snore_3.ogg', 'creatures/goblin/goblin_warrior_snore_4.ogg'],
  goblinWarriorEat: ['creatures/goblin/goblin_warrior_eat_1.ogg', 'creatures/goblin/goblin_warrior_eat_2.ogg', 'creatures/goblin/goblin_warrior_eat_3.ogg'],
  goblinHuntressAlert: ['creatures/goblin/goblin_huntress_alert_1.ogg', 'creatures/goblin/goblin_huntress_alert_2.ogg', 'creatures/goblin/goblin_huntress_alert_3.ogg'],
  goblinHuntressCharge: ['creatures/goblin/goblin_huntress_charge_1.ogg', 'creatures/goblin/goblin_huntress_charge_2.ogg'],
  goblinHuntressStrike: ['creatures/goblin/goblin_huntress_strike_1.ogg', 'creatures/goblin/goblin_huntress_strike_2.ogg'],
  goblinHuntressShoot: ['creatures/goblin/goblin_huntress_shoot_1.ogg', 'creatures/goblin/goblin_huntress_shoot_2.ogg', 'creatures/goblin/goblin_huntress_shoot_3.ogg'],
  goblinHuntressDartHit: ['creatures/goblin/goblin_huntress_dart_hit_1.ogg', 'creatures/goblin/goblin_huntress_dart_hit_2.ogg', 'creatures/goblin/goblin_huntress_dart_hit_3.ogg'],
  goblinHuntressHit: ['creatures/goblin/goblin_huntress_hit_1.ogg', 'creatures/goblin/goblin_huntress_hit_2.ogg', 'creatures/goblin/goblin_huntress_hit_3.ogg'],
  goblinHuntressKnock: ['creatures/goblin/goblin_huntress_knock_1.ogg', 'creatures/goblin/goblin_huntress_knock_2.ogg'],
  goblinHuntressDeath: ['creatures/goblin/goblin_huntress_death_1.ogg', 'creatures/goblin/goblin_huntress_death_2.ogg', 'creatures/goblin/goblin_huntress_death_3.ogg'],
  goblinHuntressIdle: ['creatures/goblin/goblin_huntress_idle_1.ogg', 'creatures/goblin/goblin_huntress_idle_2.ogg', 'creatures/goblin/goblin_huntress_idle_3.ogg'],
  goblinHuntressSearch: ['creatures/goblin/goblin_huntress_search_1.ogg', 'creatures/goblin/goblin_huntress_search_2.ogg', 'creatures/goblin/goblin_huntress_search_3.ogg'],
  goblinHuntressGiveup: ['creatures/goblin/goblin_huntress_giveup_1.ogg', 'creatures/goblin/goblin_huntress_giveup_2.ogg'],
  goblinHuntressWake: ['creatures/goblin/goblin_huntress_wake_1.ogg', 'creatures/goblin/goblin_huntress_wake_2.ogg'],
  goblinHuntressSnore: ['creatures/goblin/goblin_huntress_snore_1.ogg', 'creatures/goblin/goblin_huntress_snore_2.ogg', 'creatures/goblin/goblin_huntress_snore_3.ogg'],
  goblinHuntressEat: ['creatures/goblin/goblin_huntress_eat_1.ogg', 'creatures/goblin/goblin_huntress_eat_2.ogg', 'creatures/goblin/goblin_huntress_eat_3.ogg'],
  goblinShamanAlert: ['creatures/goblin/goblin_shaman_alert_1.ogg', 'creatures/goblin/goblin_shaman_alert_2.ogg', 'creatures/goblin/goblin_shaman_alert_3.ogg'],
  goblinShamanWake: ['creatures/goblin/goblin_shaman_wake_1.ogg', 'creatures/goblin/goblin_shaman_wake_2.ogg'],
  goblinShamanCharge: ['creatures/goblin/goblin_shaman_charge_1.ogg', 'creatures/goblin/goblin_shaman_charge_2.ogg'],
  goblinShamanStrike: ['creatures/goblin/goblin_shaman_strike_1.ogg', 'creatures/goblin/goblin_shaman_strike_2.ogg', 'creatures/goblin/goblin_shaman_strike_3.ogg'],
  goblinShamanShoot: ['creatures/goblin/goblin_shaman_shoot_1.ogg', 'creatures/goblin/goblin_shaman_shoot_2.ogg', 'creatures/goblin/goblin_shaman_shoot_3.ogg'],
  goblinShamanLaunch: ['creatures/goblin/goblin_shaman_fire_launch_1.ogg', 'creatures/goblin/goblin_shaman_fire_launch_2.ogg', 'creatures/goblin/goblin_shaman_fire_launch_3.ogg'],
  goblinShamanFireHit: ['creatures/goblin/goblin_shaman_fire_hit_1.ogg', 'creatures/goblin/goblin_shaman_fire_hit_2.ogg', 'creatures/goblin/goblin_shaman_fire_hit_3.ogg'],
  goblinShamanHit: ['creatures/goblin/goblin_shaman_hit_1.ogg', 'creatures/goblin/goblin_shaman_hit_2.ogg', 'creatures/goblin/goblin_shaman_hit_3.ogg'],
  goblinShamanKnock: ['creatures/goblin/goblin_shaman_knock_1.ogg', 'creatures/goblin/goblin_shaman_knock_2.ogg'],
  goblinShamanDeath: ['creatures/goblin/goblin_shaman_death_1.ogg', 'creatures/goblin/goblin_shaman_death_2.ogg'],
  goblinShamanIdle: ['creatures/goblin/goblin_shaman_idle_1.ogg', 'creatures/goblin/goblin_shaman_idle_2.ogg', 'creatures/goblin/goblin_shaman_idle_3.ogg'],
  goblinShamanSearch: ['creatures/goblin/goblin_shaman_search_1.ogg', 'creatures/goblin/goblin_shaman_search_2.ogg', 'creatures/goblin/goblin_shaman_search_3.ogg'],
  goblinShamanGiveup: ['creatures/goblin/goblin_shaman_giveup_1.ogg', 'creatures/goblin/goblin_shaman_giveup_2.ogg'],
  goblinShamanSnore: ['creatures/goblin/goblin_shaman_snore_1.ogg', 'creatures/goblin/goblin_shaman_snore_2.ogg', 'creatures/goblin/goblin_shaman_snore_3.ogg'],
  goblinShamanEat: ['creatures/goblin/goblin_shaman_eat_1.ogg', 'creatures/goblin/goblin_shaman_eat_2.ogg', 'creatures/goblin/goblin_shaman_eat_3.ogg'],
  goblinShamanWardCast: ['creatures/goblin/goblin_shaman_ward_cast_1.ogg', 'creatures/goblin/goblin_shaman_ward_cast_2.ogg'],
  magicArmorUp: ['spells/magic_armor_up_1.ogg', 'spells/magic_armor_up_2.ogg'],
  magicArmorHit: ['spells/magic_armor_hit_1.ogg', 'spells/magic_armor_hit_2.ogg', 'spells/magic_armor_hit_3.ogg'],
  magicArmorFade: ['spells/magic_armor_fade_1.ogg', 'spells/magic_armor_fade_2.ogg'],
  fireSummon: ['spells/fire_summon_1.ogg'],
  fireThrow: ['spells/fire_throw_1.ogg'],
  fireImpact: ['spells/fire_impact_1.ogg'],
  fireFizzle: ['spells/fire_fizzle_1.ogg'],
  magicLightUp: ['spells/magic_light_up_1.ogg', 'spells/magic_light_up_2.ogg'],
  magicLightFade: ['spells/magic_light_fade_1.ogg', 'spells/magic_light_fade_2.ogg'],
  sixthSenseUp: ['spells/sixth_sense_up_1.ogg'],
  sixthSenseFade: ['spells/sixth_sense_fade_1.ogg'],
  scrollRead: ['spells/scroll_read_1.ogg', 'spells/scroll_read_2.ogg', 'spells/scroll_read_3.ogg'],
  goblinBodyfall: ['creatures/goblin/goblin_bodyfall_1.ogg', 'creatures/goblin/goblin_bodyfall_2.ogg', 'creatures/goblin/goblin_bodyfall_3.ogg'],
  pirateCookGreet: ['creatures/pirate/pirate_cook_greet_1.ogg', 'creatures/pirate/pirate_cook_greet_2.ogg', 'creatures/pirate/pirate_cook_greet_3.ogg'],
  pirateCookLaugh: ['creatures/pirate/pirate_cook_laugh_1.ogg', 'creatures/pirate/pirate_cook_laugh_2.ogg'],
  pirateCookBye: ['creatures/pirate/pirate_cook_bye_1.ogg', 'creatures/pirate/pirate_cook_bye_2.ogg'],
  pirateCookHum: ['creatures/pirate/pirate_cook_hum_1.ogg', 'creatures/pirate/pirate_cook_hum_2.ogg'],
  pirateCookCough: ['creatures/pirate/pirate_cook_cough_1.ogg', 'creatures/pirate/pirate_cook_cough_2.ogg'],
  pirateCookSnore: ['creatures/pirate/pirate_cook_snore_1.ogg', 'creatures/pirate/pirate_cook_snore_2.ogg'],
  pirateDeckhandGreet: ['creatures/pirate/pirate_deckhand_greet_1.ogg', 'creatures/pirate/pirate_deckhand_greet_2.ogg', 'creatures/pirate/pirate_deckhand_greet_3.ogg'],
  pirateDeckhandLaugh: ['creatures/pirate/pirate_deckhand_laugh_1.ogg', 'creatures/pirate/pirate_deckhand_laugh_2.ogg', 'creatures/pirate/pirate_deckhand_laugh_3.ogg'],
  pirateDeckhandBye: ['creatures/pirate/pirate_deckhand_bye_1.ogg', 'creatures/pirate/pirate_deckhand_bye_2.ogg'],
  pirateDeckhandWhistle: ['creatures/pirate/pirate_deckhand_whistle_1.ogg', 'creatures/pirate/pirate_deckhand_whistle_2.ogg'],
  pirateDeckhandSnore: ['creatures/pirate/pirate_deckhand_snore_1.ogg', 'creatures/pirate/pirate_deckhand_snore_2.ogg'],
  kaimoGreet: ['creatures/kaimo/kaimo_greet_1.ogg', 'creatures/kaimo/kaimo_greet_2.ogg'],
  kaimoBye: ['creatures/kaimo/kaimo_bye_1.ogg', 'creatures/kaimo/kaimo_bye_2.ogg'],
  kaimoLaugh: ['creatures/kaimo/kaimo_laugh_1.ogg', 'creatures/kaimo/kaimo_laugh_2.ogg'],
  kaimoIdle: ['creatures/kaimo/kaimo_idle_1.ogg', 'creatures/kaimo/kaimo_idle_2.ogg'],
  kaimoSnore: ['creatures/kaimo/kaimo_snore_1.ogg', 'creatures/kaimo/kaimo_snore_2.ogg'],
  kaimoHit: ['creatures/kaimo/kaimo_hit_1.ogg', 'creatures/kaimo/kaimo_hit_2.ogg', 'creatures/kaimo/kaimo_hit_3.ogg'],
  kaimoThrust: ['creatures/kaimo/kaimo_thrust_1.ogg', 'creatures/kaimo/kaimo_thrust_2.ogg', 'creatures/kaimo/kaimo_thrust_3.ogg'],
  kaimoSpin: ['creatures/kaimo/kaimo_spin_1.ogg', 'creatures/kaimo/kaimo_spin_2.ogg'],
  kaimoDraw: ['creatures/kaimo/kaimo_draw_1.ogg', 'creatures/kaimo/kaimo_draw_2.ogg'],
  grassRip: ['gather/grassrip_1.ogg', 'gather/grassrip_2.ogg'],
  pickShell: ['gather/pickup_shell_1.ogg', 'gather/pickup_shell_2.ogg'],
  pickCoconut: ['gather/pickup_coconut_1.ogg', 'gather/pickup_coconut_2.ogg'],
  chestOpen: ['loot/chest_open_1.ogg', 'loot/chest_open_2.ogg'],
  chestClose: ['loot/chest_close_1.ogg', 'loot/chest_close_2.ogg'],
  basketOpen: ['loot/basket_open_1.ogg', 'loot/basket_open_2.ogg'],
  basketClose: ['loot/basket_close_1.ogg', 'loot/basket_close_2.ogg'],
  rummage: ['loot/rummage_1.ogg', 'loot/rummage_2.ogg', 'loot/rummage_3.ogg'],
  boneRattle: ['loot/skeleton_rattle_1.ogg'],
  corpseSearch: ['loot/corpse_search_1.ogg', 'loot/corpse_search_2.ogg'],
  bundleDrop: ['loot/bundle_drop_1.ogg', 'loot/bundle_drop_2.ogg'],
  bundleSearch: ['loot/bundle_search_1.ogg', 'loot/bundle_search_2.ogg'],
  pickStick: ['gather/pickup_stick_1.ogg', 'gather/pickup_stick_2.ogg', 'gather/pickup_stick_3.ogg'],
  pickStone: ['gather/pickup_stone_1.ogg', 'gather/pickup_stone_2.ogg'],
  eatMushroom: ['food/eat_mushroom_1.ogg', 'food/eat_mushroom_2.ogg'],
  eatCoconut: ['food/eat_coconut_1.ogg', 'food/eat_coconut_2.ogg'],
  eatMeat: ['food/eat_meat_1.ogg', 'food/eat_meat_2.ogg'],
  eatEgg: ['food/eat_egg_1.ogg', 'food/eat_egg_2.ogg'],
  cookSizzle: ['food/cook_sizzle_1.ogg', 'food/cook_sizzle_2.ogg'],
  fireHiss: ['fire/fire_hiss_1.ogg', 'fire/fire_hiss_2.ogg'],
  drinkGulp: ['player/drink_gulp_1.ogg', 'player/drink_gulp_2.ogg'],
  corkPop: ['player/cork_pop_1.ogg', 'player/cork_pop_2.ogg'],
  windowOpen: ['ui/window_open.ogg'],
  windowClose: ['ui/window_close.ogg'],
  itemGrab: ['ui/item_grab_1.ogg', 'ui/item_grab_2.ogg', 'ui/item_grab_3.ogg'],
  itemDrop: ['ui/item_drop_1.ogg', 'ui/item_drop_2.ogg', 'ui/item_drop_3.ogg'],
  tabSwitch: ['ui/tab_switch_1.ogg', 'ui/tab_switch_2.ogg', 'ui/tab_switch_3.ogg'],
  confirm: ['ui/confirm.ogg'],
  tradeCoins: ['ui/trade_coins_1.ogg', 'ui/trade_coins_2.ogg', 'ui/trade_coins_3.ogg'],
  equipCloth: ['ui/equip_cloth_1.ogg', 'ui/equip_cloth_2.ogg'],
  craft: ['ui/craft_1.ogg', 'ui/craft_2.ogg'],
  handCraft: ['ui/hand_craft_1.ogg', 'ui/hand_craft_2.ogg'],
  questStart: ['ui/quest_start.ogg'],
  questComplete: ['ui/quest_complete_1.ogg', 'ui/quest_complete_2.ogg'],
  notice: ['ui/window_open.ogg'],
  denied: ['ui/denied.ogg'],
  levelUp: ['ui/level_up.ogg'],
  chapterStart: ['ui/chapter_start.ogg'],
  recipeLearn: ['ui/recipe_learn_1.ogg', 'ui/recipe_learn_2.ogg', 'ui/recipe_learn_3.ogg'],
  areaDiscover: ['ui/area_discover_1.ogg', 'ui/area_discover_2.ogg'],
  birdDay: ['ambient/life/bird_day_1.ogg', 'ambient/life/bird_day_2.ogg', 'ambient/life/bird_day_3.ogg', 'ambient/life/bird_day_4.ogg', 'ambient/life/bird_day_5.ogg'],
  cicadaDay: ['ambient/life/cicada_day_1.ogg', 'ambient/life/cicada_day_2.ogg'],
  cricketNight: ['ambient/life/cricket_night_2.ogg'],
  frogNight: ['ambient/life/frog_1.ogg', 'ambient/life/frog_2.ogg', 'ambient/life/frog_3.ogg'],
  caveDrip: ['ambient/life/cave_drip_1.ogg', 'ambient/life/cave_drip_2.ogg', 'ambient/life/cave_drip_3.ogg'],
  cavePebble: ['ambient/life/cave_pebble_1.ogg', 'ambient/life/cave_pebble_2.ogg'],
  toucan: ['ambient/life/toucan_1.ogg', 'ambient/life/toucan_2.ogg'],
  insectFlyby: ['ambient/life/insect_flyby_1.ogg', 'ambient/life/insect_flyby_2.ogg'],
  palmRustle: ['ambient/life/palm_rustle_1.ogg', 'ambient/life/palm_rustle_2.ogg', 'ambient/life/palm_rustle_3.ogg'],
  owlNight: ['ambient/life/owl_night_1.ogg', 'ambient/life/owl_night_2.ogg'],
  nightBird: ['ambient/life/nightbird_1.ogg', 'ambient/life/nightbird_2.ogg'],
  treeFrog: ['ambient/life/treefrog_night_1.ogg', 'ambient/life/treefrog_night_2.ogg'],
  surfRocks: ['ambient/life/surf_rocks_1.ogg', 'ambient/life/surf_rocks_2.ogg'],
  jungleBird: ['ambient/life/jungle_bird_1.ogg', 'ambient/life/jungle_bird_2.ogg'],
  parrot: ['ambient/life/parrot_1.ogg', 'ambient/life/parrot_2.ogg', 'ambient/life/parrot_3.ogg'],
  gull: ['ambient/life/gull_1.ogg', 'ambient/life/gull_2.ogg', 'ambient/life/gull_3.ogg', 'ambient/life/gull_4.ogg'],
  parrotWings: ['ambient/life/parrot_wings_1.ogg', 'ambient/life/parrot_wings_2.ogg'],
  branchCrack: ['ambient/life/branch_crack_1.ogg', 'ambient/life/branch_crack_2.ogg'],
  jungleNightBird: ['ambient/life/jungle_nightbird_1.ogg', 'ambient/life/jungle_nightbird_2.ogg'],
  undergrowth: ['ambient/life/undergrowth_1.ogg', 'ambient/life/undergrowth_2.ogg'],
  tavernTankard: ['ambient/life/tavern_tankard_1.ogg', 'ambient/life/tavern_tankard_2.ogg'],
  tavernDice: ['ambient/life/tavern_dice_1.ogg', 'ambient/life/tavern_dice_2.ogg'],
  tavernCoins: ['ambient/life/tavern_coins_1.ogg', 'ambient/life/tavern_coins_2.ogg'],
  tavernLaugh: ['ambient/life/tavern_laugh_1.ogg', 'ambient/life/tavern_laugh_2.ogg', 'ambient/life/tavern_laugh_3.ogg'],
  doorOpen: ['building/door_open_1.ogg', 'building/door_open_2.ogg'],
  doorClose: ['building/door_close_1.ogg', 'building/door_close_2.ogg', 'building/door_close_3.ogg'],
  plankCreak: ['building/plank_creak_1.ogg', 'building/plank_creak_2.ogg', 'building/plank_creak_3.ogg'],
  timberCreak: ['building/timber_creak_1.ogg', 'building/timber_creak_2.ogg', 'building/timber_creak_3.ogg'],
  thunderFar: ['weather/thunder_far_1.ogg', 'weather/thunder_far_2.ogg', 'weather/thunder_far_3.ogg'],
  thunderNear: ['weather/thunder_near_1.ogg', 'weather/thunder_near_2.ogg', 'weather/thunder_near_3.ogg'],
};

const VOICES = {
  chop: { volume: 0.39, voices: 3, pitch: 0.06 },
  mine: { volume: 0.53, voices: 3, pitch: 0.05 },
  bare: { volume: 0.53, voices: 2, pitch: 0.08 },
  miss: { volume: 0.47, voices: 6, pitch: 0.08 },
  hurt: { volume: 0.57, voices: 3, pitch: 0.06 },
  hurtCrit: { volume: 0.58, voices: 2, pitch: 0.05 },
  fall: { volume: 0.5, voices: 2, pitch: 0.04 },
  hitPunch: { volume: 0.31, voices: 3, pitch: 0.07 },
  hitClub: { volume: 0.42, voices: 3, pitch: 0.07 },
  hitBlade: { volume: 0.56, voices: 3, pitch: 0.06, with: 'fleshCut' },
  fleshCut: { volume: 0.45, voices: 3, pitch: 0.08 },
  hitCrit: { volume: 0.48, voices: 2, pitch: 0.06 },
  hitSpear: { volume: 0.55, voices: 3, pitch: 0.07 },
  bowRelease: { volume: 0.71, voices: 2, pitch: 0.06 },
  hitArrow: { volume: 0.98, voices: 3, pitch: 0.07 },
  arrowGround: { volume: 1, voices: 3, pitch: 0.12, hearing: 24 },
  shieldBlock: { volume: 0.65, voices: 2, pitch: 0.06 },
  weaponDraw: { volume: 0.35, voices: 1, pitch: 0.06 },
  weaponSheathe: { volume: 0.31, voices: 1, pitch: 0.06 },
  dodgeRoll: { volume: 0.46, voices: 2, pitch: 0.07 },
  grunt: { volume: 0.36, voices: 1, pitch: 0.05 },
  playerHurt: { volume: 0.47, voices: 1, pitch: 0.04 },
  playerDeath: { volume: 0.5, voices: 1, pitch: 0.02 },
  deathSting: { volume: 0.3, voices: 1, pitch: 0 },
  outOfBreath: { volume: 0.34, voices: 1, pitch: 0.03 },
  stomachGrowl: { volume: 0.075, voices: 1, pitch: 0.04 },
  heartbeat: { volume: 0.22, voices: 1, pitch: 0.02 },
  wakeUp: { volume: 0.24, voices: 1, pitch: 0.02 },
  stepGrass: { volume: 0.15, voices: 3, pitch: 0.08 },
  stepWood: { volume: 0.08, voices: 3, pitch: 0.08, with: 'plankCreak' },
  stepStone: { volume: 0.08, voices: 3, pitch: 0.08 },
  stepSand: { volume: 0.01, voices: 3, pitch: 0.08 },
  stepWater: { volume: 0.11, voices: 5, pitch: 0.08 },
  waterEnter: { volume: 0.08, voices: 2, pitch: 0.08 },
  ignite: { volume: 0.33, voices: 2, pitch: 0.05 },
  turtleAlert: { volume: 0.62, voices: 2, pitch: 0.05, hearing: 18 },
  turtleCharge: { volume: 0.43, voices: 2, pitch: 0.05, hearing: 18 },
  turtleBite: { volume: 1, voices: 3, pitch: 0.06, hearing: 14, with: 'turtleSnapHiss' },
  turtleSnapHiss: { volume: 0.4, voices: 3, pitch: 0.06, hearing: 14 },
  turtleHit: { volume: 0.96, voices: 3, pitch: 0.06, hearing: 16, with: 'turtlePain' },
  turtlePain: { volume: 0.72, voices: 3, pitch: 0.06, hearing: 16 },
  turtleDeath: { volume: 0.5, voices: 2, pitch: 0.03, hearing: 18 },
  turtleIdle: { volume: 0.27, voices: 2, pitch: 0.08, hearing: 8 },
  devilDig: { volume: 0.97, voices: 3, pitch: 0.07 },
  devilBite: { volume: 0.96, voices: 3, pitch: 0.06 },
  devilHit: { volume: 0.69, voices: 2, pitch: 0.08 },
  devilDeath: { volume: 1, voices: 1, pitch: 0.03 },
  devilGrowl: { volume: 1, voices: 1, pitch: 0.05 },
  koaAlert: { volume: 0.4, voices: 2, pitch: 0.06, hearing: 20 },
  koaGrowl: { volume: 0.44, voices: 2, pitch: 0.05, hearing: 20 },
  koaBeak: { volume: 1, voices: 3, pitch: 0.06, hearing: 14 },
  koaClaws: { volume: 0.55, voices: 4, pitch: 0.08, hearing: 12 },
  koaHit: { volume: 0.5, voices: 2, pitch: 0.08, hearing: 16 },
  koaDeath: { volume: 0.36, voices: 2, pitch: 0.03, hearing: 18 },
  koaChirp: { volume: 0.4, voices: 3, pitch: 0.1, hearing: 16 },
  koaPeck: { volume: 1, voices: 2, pitch: 0.1, hearing: 7 },
  koaSnap: { volume: 0.45, voices: 1, pitch: 0.1, hearing: 10 },
  ratAlert: { volume: 0.46, voices: 2, pitch: 0.06, hearing: 20 },
  ratCharge: { volume: 0.46, voices: 2, pitch: 0.06, hearing: 18 },
  ratBite: { volume: 0.38, voices: 3, pitch: 0.08, hearing: 12 },
  ratHit: { volume: 0.77, voices: 2, pitch: 0.08, hearing: 16 },
  ratDeath: { volume: 0.43, voices: 2, pitch: 0.04, hearing: 18 },
  ratIdle: { volume: 0.5, voices: 2, pitch: 0.1, hearing: 9 },
  boarAlert: { volume: 0.33, voices: 2, pitch: 0.05, hearing: 20 },
  boarCharge: { volume: 0.34, voices: 2, pitch: 0.05, hearing: 18 },
  boarBite: { volume: 0.24, voices: 3, pitch: 0.07, hearing: 12 },
  boarHit: { volume: 0.37, voices: 3, pitch: 0.07, hearing: 16 },
  boarDeath: { volume: 0.32, voices: 2, pitch: 0.03, hearing: 18 },
  boarIdle: { volume: 0.3, voices: 2, pitch: 0.08, hearing: 9 },
  boarSearch: { volume: 0.22, voices: 2, pitch: 0.06, hearing: 14 },
  boarGiveup: { volume: 0.22, voices: 2, pitch: 0.06, hearing: 12 },
  boarRush: { volume: 0.5, voices: 2, pitch: 0.05, hearing: 22 },
  boarRam: { volume: 0.45, voices: 2, pitch: 0.06, hearing: 14 },
  boarPaw: { volume: 0.32, voices: 2, pitch: 0.08, hearing: 12 },
  boarSnore: { volume: 0.22, voices: 2, pitch: 0.06, hearing: 10 },
  boarWake: { volume: 0.32, voices: 2, pitch: 0.05, hearing: 14 },
  boarBodyfall: { volume: 0.34, voices: 2, pitch: 0.06, hearing: 14 },
  toadAlert: { volume: 0.37, voices: 2, pitch: 0.05, hearing: 20 },
  toadShoot: { volume: 0.29, voices: 2, pitch: 0.06, hearing: 16 },
  toadShotHit: { volume: 0.37, voices: 2, pitch: 0.08, hearing: 60 },
  toadHit: { volume: 0.39, voices: 3, pitch: 0.07, hearing: 16 },
  toadIdle: { volume: 0.24, voices: 2, pitch: 0.08, hearing: 9 },
  toadSearch: { volume: 0.36, voices: 2, pitch: 0.06, hearing: 14 },
  toadGiveup: { volume: 0.16, voices: 2, pitch: 0.06, hearing: 12 },
  toadCharge: { volume: 0.22, voices: 2, pitch: 0.05, hearing: 18 },
  toadDeath: { volume: 0.17, voices: 2, pitch: 0.03, hearing: 18 },
  toadBodyfall: { volume: 0.47, voices: 2, pitch: 0.06, hearing: 14 },
  toadHop: { volume: 0.3, voices: 3, pitch: 0.1, hearing: 10 },
  goblinWarriorAlert: { volume: 0.44, voices: 2, pitch: 0.05, hearing: 20 },
  goblinWarriorCharge: { volume: 0.39, voices: 2, pitch: 0.05, hearing: 18 },
  goblinWarriorStrike: { volume: 0.33, voices: 3, pitch: 0.06, hearing: 12 },
  goblinWarriorLeap: { volume: 0.23, voices: 2, pitch: 0.05, hearing: 14 },
  goblinWarriorHit: { volume: 0.4, voices: 3, pitch: 0.07, hearing: 16 },
  goblinWarriorKnock: { volume: 0.42, voices: 2, pitch: 0.05, hearing: 16 },
  goblinWarriorDeath: { volume: 0.32, voices: 2, pitch: 0.03, hearing: 18 },
  goblinWarriorIdle: { volume: 0.28, voices: 2, pitch: 0.08, hearing: 9 },
  goblinWarriorSearch: { volume: 0.28, voices: 2, pitch: 0.06, hearing: 14 },
  goblinWarriorGiveup: { volume: 0.32, voices: 2, pitch: 0.06, hearing: 12 },
  goblinWarriorWake: { volume: 0.38, voices: 2, pitch: 0.05, hearing: 14 },
  goblinWarriorSnore: { volume: 0.2, voices: 2, pitch: 0.06, hearing: 10 },
  goblinWarriorEat: { volume: 0.33, voices: 2, pitch: 0.08, hearing: 6 },
  goblinHuntressAlert: { volume: 0.47, voices: 2, pitch: 0.05, hearing: 20 },
  goblinHuntressCharge: { volume: 0.4, voices: 2, pitch: 0.05, hearing: 18 },
  goblinHuntressStrike: { volume: 0.34, voices: 3, pitch: 0.06, hearing: 12 },
  goblinHuntressShoot: { volume: 0.42, voices: 3, pitch: 0.08, hearing: 14 },
  goblinHuntressDartHit: { volume: 0.3, voices: 2, pitch: 0.08, hearing: 60 },
  goblinHuntressHit: { volume: 0.46, voices: 3, pitch: 0.07, hearing: 16 },
  goblinHuntressKnock: { volume: 0.42, voices: 2, pitch: 0.05, hearing: 16 },
  goblinHuntressDeath: { volume: 0.37, voices: 2, pitch: 0.03, hearing: 18 },
  goblinHuntressIdle: { volume: 0.4, voices: 2, pitch: 0.08, hearing: 9 },
  goblinHuntressSearch: { volume: 0.16, voices: 2, pitch: 0.06, hearing: 14 },
  goblinHuntressGiveup: { volume: 0.19, voices: 2, pitch: 0.06, hearing: 12 },
  goblinHuntressWake: { volume: 0.39, voices: 2, pitch: 0.05, hearing: 14 },
  goblinHuntressSnore: { volume: 0.3, voices: 2, pitch: 0.06, hearing: 10 },
  goblinHuntressEat: { volume: 1, voices: 2, pitch: 0.08, hearing: 6 },
  goblinShamanAlert: { volume: 0.52, voices: 3, pitch: 0.06, hearing: 20 },
  goblinShamanWake: { volume: 0.35, voices: 2, pitch: 0.06, hearing: 14 },
  goblinShamanCharge: { volume: 0.41, voices: 2, pitch: 0.06, hearing: 18 },
  goblinShamanStrike: { volume: 0.4, voices: 3, pitch: 0.06, hearing: 12 },
  goblinShamanShoot: { volume: 0.22, voices: 3, pitch: 0.06, hearing: 14 },
  goblinShamanLaunch: { volume: 0.25, voices: 3, pitch: 0.06, hearing: 16 },
  goblinShamanFireHit: { volume: 0.28, voices: 3, pitch: 0.06, hearing: 60 },
  goblinShamanHit: { volume: 0.43, voices: 3, pitch: 0.06, hearing: 16 },
  goblinShamanKnock: { volume: 0.39, voices: 2, pitch: 0.06, hearing: 16 },
  goblinShamanDeath: { volume: 0.32, voices: 2, pitch: 0.06, hearing: 18 },
  goblinShamanIdle: { volume: 0.2, voices: 3, pitch: 0.06, hearing: 9 },
  goblinShamanSearch: { volume: 0.17, voices: 3, pitch: 0.06, hearing: 14 },
  goblinShamanGiveup: { volume: 0.27, voices: 2, pitch: 0.06, hearing: 12 },
  goblinShamanSnore: { volume: 0.25, voices: 3, pitch: 0.06, hearing: 10 },
  goblinShamanEat: { volume: 0.32, voices: 3, pitch: 0.06, hearing: 6 },
  goblinShamanWardCast: { volume: 0.5, voices: 2, pitch: 0.06, hearing: 18 },
  magicArmorUp: { volume: 0.55, voices: 2, pitch: 0.04, hearing: 22 },
  magicArmorHit: { volume: 0.4, voices: 3, pitch: 0.06, hearing: 16 },
  magicArmorFade: { volume: 0.35, voices: 2, pitch: 0.04, hearing: 14 },
  fireSummon: { volume: 0.55, voices: 2, pitch: 0.04, hearing: 18 },
  fireThrow: { volume: 0.47, voices: 2, pitch: 0.06, hearing: 18 },
  fireImpact: { volume: 0.95, voices: 3, pitch: 0.06, hearing: 40 },
  fireFizzle: { volume: 0.3, voices: 2, pitch: 0.06, hearing: 12 },
  magicLightUp: { volume: 0.48, voices: 2, pitch: 0.04, hearing: 18 },
  magicLightFade: { volume: 0.29, voices: 2, pitch: 0.04, hearing: 14 },
  sixthSenseUp: { volume: 0.25, voices: 2, pitch: 0.03, hearing: 18 },
  sixthSenseFade: { volume: 0.22, voices: 2, pitch: 0.03, hearing: 14 },
  scrollRead: { volume: 0.25, voices: 2, pitch: 0.04, hearing: 14 },
  goblinBodyfall: { volume: 0.37, voices: 2, pitch: 0.06, hearing: 14 },
  pirateCookGreet: { volume: 0.34, voices: 1, pitch: 0.04, hearing: 10 },
  pirateCookLaugh: { volume: 0.46, voices: 1, pitch: 0.04, hearing: 14 },
  pirateCookBye: { volume: 0.43, voices: 1, pitch: 0.04, hearing: 10 },
  pirateCookHum: { volume: 0.35, voices: 1, pitch: 0.02, hearing: 12 },
  pirateCookCough: { volume: 0.33, voices: 1, pitch: 0.05, hearing: 10 },
  pirateCookSnore: { volume: 0.24, voices: 1, pitch: 0.05, hearing: 10 },
  pirateDeckhandGreet: { volume: 0.32, voices: 1, pitch: 0.04, hearing: 10 },
  pirateDeckhandLaugh: { volume: 0.46, voices: 1, pitch: 0.04, hearing: 14 },
  pirateDeckhandBye: { volume: 0.30, voices: 1, pitch: 0.04, hearing: 10 },
  pirateDeckhandWhistle: { volume: 0.21, voices: 1, pitch: 0.02, hearing: 14 },
  pirateDeckhandSnore: { volume: 0.37, voices: 1, pitch: 0.05, hearing: 10 },
  kaimoGreet: { volume: 0.68, voices: 1, pitch: 0.04, hearing: 10 },
  kaimoBye: { volume: 0.36, voices: 1, pitch: 0.04, hearing: 10 },
  kaimoLaugh: { volume: 0.52, voices: 1, pitch: 0.04, hearing: 14 },
  kaimoIdle: { volume: 0.22, voices: 1, pitch: 0.03, hearing: 12 },
  kaimoSnore: { volume: 0.36, voices: 1, pitch: 0.05, hearing: 10 },
  kaimoHit: { volume: 0.57, voices: 3, pitch: 0.07, hearing: 16 },
  kaimoThrust: { volume: 0.37, voices: 2, pitch: 0.06, hearing: 12 },
  kaimoSpin: { volume: 0.37, voices: 1, pitch: 0.05, hearing: 14 },
  kaimoDraw: { volume: 0.3, voices: 1, pitch: 0.05, hearing: 10 },
  grassRip: { volume: 0.9, voices: 2, pitch: 0.08 },
  pickShell: { volume: 0.41, voices: 2, pitch: 0.08 },
  pickCoconut: { volume: 0.84, voices: 2, pitch: 0.06 },
  chestOpen: { volume: 0.3, voices: 2, pitch: 0.04 },
  chestClose: { volume: 0.35, voices: 2, pitch: 0.04 },
  basketOpen: { volume: 0.47, voices: 2, pitch: 0.05 },
  basketClose: { volume: 0.61, voices: 2, pitch: 0.05 },
  rummage: { volume: 0.24, voices: 3, pitch: 0.06 },
  boneRattle: { volume: 1, voices: 1, pitch: 0.08 },
  corpseSearch: { volume: 0.35, voices: 2, pitch: 0.06 },
  bundleDrop: { volume: 0.5, voices: 2, pitch: 0.06 },
  bundleSearch: { volume: 0.4, voices: 2, pitch: 0.06 },
  pickStick: { volume: 0.39, voices: 2, pitch: 0.08 },
  pickStone: { volume: 0.23, voices: 2, pitch: 0.08 },
  eatMushroom: { volume: 0.73, voices: 1, pitch: 0.06 },
  eatCoconut: { volume: 0.26, voices: 1, pitch: 0.05 },
  eatMeat: { volume: 0.58, voices: 1, pitch: 0.05 },
  eatEgg: { volume: 0.74, voices: 1, pitch: 0.06 },
  cookSizzle: { volume: 0.3, voices: 1, pitch: 0.05 },
  fireHiss: { volume: 0.19, voices: 2, pitch: 0.15, hearing: 12 },
  drinkGulp: { volume: 0.29, voices: 1, pitch: 0.05 },
  corkPop: { volume: 0.17, voices: 1, pitch: 0.05 },
  windowOpen: { volume: 0.11, voices: 1, pitch: 0.03 },
  windowClose: { volume: 0.15, voices: 1, pitch: 0.03 },
  itemGrab: { volume: 0.06, voices: 2, pitch: 0.06 },
  itemDrop: { volume: 0.1, voices: 2, pitch: 0.06 },
  tabSwitch: { volume: 0.12, voices: 1, pitch: 0.04 },
  confirm: { volume: 0.11, voices: 1, pitch: 0.03 },
  tradeCoins: { volume: 0.26, voices: 2, pitch: 0.06 },
  equipCloth: { volume: 0.12, voices: 2, pitch: 0.05 },
  craft: { volume: 0.29, voices: 2, pitch: 0.05 },
  handCraft: { volume: 0.29, voices: 2, pitch: 0.03 },
  questStart: { volume: 0.36, voices: 1, pitch: 0 },
  questComplete: { volume: 0.15, voices: 1, pitch: 0 },
  notice: { volume: 0.19, voices: 1, pitch: 0.02 },
  denied: { volume: 0.16, voices: 1, pitch: 0.03 },
  levelUp: { volume: 0.15, voices: 1, pitch: 0 },
  chapterStart: { volume: 0.3, voices: 1, pitch: 0 },
  recipeLearn: { volume: 0.13, voices: 1, pitch: 0.04 },
  areaDiscover: { volume: 0.2, voices: 1, pitch: 0 },
  birdDay: { volume: 0.12, voices: 5, pitch: 0.08 },
  cicadaDay: { volume: 0.18, voices: 2, pitch: 0.06 },
  cricketNight: { volume: 0.18, voices: 2, pitch: 0.08 },
  frogNight: { volume: 0.09, voices: 3, pitch: 0.08, hearing: 30 },
  caveDrip: { volume: 0.18, voices: 3, pitch: 0.12 },
  cavePebble: { volume: 0.54, voices: 2, pitch: 0.1 },
  toucan: { volume: 0.11, voices: 2, pitch: 0.06 },
  insectFlyby: { volume: 0.1, voices: 2, pitch: 0.1 },
  palmRustle: { volume: 0.14, voices: 3, pitch: 0.06 },
  owlNight: { volume: 0.06, voices: 2, pitch: 0.05 },
  nightBird: { volume: 0.11, voices: 2, pitch: 0.06 },
  treeFrog: { volume: 0.15, voices: 2, pitch: 0.08 },
  surfRocks: { volume: 0.13, voices: 2, pitch: 0.05 },
  jungleBird: { volume: 0.15, voices: 2, pitch: 0.08 },
  parrot: { volume: 0.1, voices: 3, pitch: 0.1, hearing: 34 },
  gull: { volume: 0.1, voices: 4, pitch: 0.05, hearing: 40 },
  parrotWings: { volume: 0.29, voices: 2, pitch: 0.1, hearing: 26 },
  branchCrack: { volume: 0.21, voices: 2, pitch: 0.08 },
  jungleNightBird: { volume: 0.12, voices: 2, pitch: 0.05 },
  undergrowth: { volume: 0.58, voices: 2, pitch: 0.08 },
  tavernTankard: { volume: 0.13, voices: 2, pitch: 0.06 },
  tavernDice: { volume: 0.28, voices: 2, pitch: 0.06 },
  tavernCoins: { volume: 0.28, voices: 2, pitch: 0.06 },
  tavernLaugh: { volume: 0.15, voices: 3, pitch: 0.05 },
  doorOpen: { volume: 0.6, voices: 2, pitch: 0.05 },
  doorClose: { volume: 0.28, voices: 2, pitch: 0.05 },
  plankCreak: { volume: 0.04, voices: 3, pitch: 0.1, chance: 0.16 },
  timberCreak: { volume: 0.21, voices: 3, pitch: 0.06 },
  thunderFar: { volume: 1.6, voices: 2, pitch: 0.08 },
  thunderNear: { volume: 1.2, voices: 2, pitch: 0.05 },
};

const DEFAULT_HEARING = 22;
const SILENT_GAIN = 0.02;

const AMBIENT_LAYERS = ['forest_day', 'forest_night', 'cave', 'tavern', 'harbor_day', 'harbor_night', 'jungle_day_a', 'jungle_day_b', 'jungle_night_a', 'jungle_night_b'];
const AMBIENT_FOLDER = 'ambient/';
const AMBIENT_FADE_SECONDS = 2;
const AMBIENT_LEVEL = 0.25;
const OUTDOOR_LAYERS = new Set(['forest_day', 'forest_night', 'harbor_day', 'harbor_night', 'jungle_day_a', 'jungle_day_b', 'jungle_night_a', 'jungle_night_b']);
const LAYER_START_SHIFT = { jungle_day_b: 0.5, jungle_night_b: 0.5 };
const JUNGLE_LAYERS = ['jungle_day_a', 'jungle_day_b', 'jungle_night_a', 'jungle_night_b'];
const LAYER_BOOST = Object.fromEntries(JUNGLE_LAYERS.map((key) => [key, 1.3]));
const LAYER_WATER_DUCK = Object.fromEntries([...JUNGLE_LAYERS, 'harbor_day', 'harbor_night'].map((key) => [key, 0.25]));
const PLACE_SURROUNDINGS = { tavern: 'harbor' };
const TWIN_DRIFT_SECONDS = [47, 83];
const OPEN_CUTOFF = 20000;
const SHELTER_CUTOFF = 1600;
const SHELTER_LEVEL = 0.75;
const CAVE_OUTDOOR_LEVEL = 0.08;
const CAVE_IMPACTS = new Set([
  'mine', 'chop', 'fall', 'hitPunch', 'hitClub', 'hitBlade', 'hitCrit', 'hitSpear', 'hitArrow',
  'arrowGround', 'shieldBlock', 'fireImpact', 'magicArmorHit', 'goblinBodyfall', 'boarBodyfall', 'toadBodyfall', 'toadHop',
]);
const CAVE_SOUNDS = new Set([
  'stepGrass', 'stepWood', 'stepStone', 'stepSand', 'stepWater', 'waterEnter', 'plankCreak',
  'caveDrip', 'cavePebble', 'boneRattle', 'doorOpen', 'doorClose', 'bare', 'miss', 'hurt',
  'hurtCrit', 'fleshCut', 'bowRelease', 'weaponDraw', 'weaponSheathe', 'dodgeRoll', 'grunt',
  'playerHurt', 'playerDeath', 'fireSummon', 'fireThrow',
]);
const SHELTER_SMOOTHING = 0.25;

const FIRE_LOOPS = {
  campfire: { file: 'fire/campfire_loop', hearing: 12, levels: [0.3, 0.2, 0.12, 0.05] },
  torch: { file: 'fire/torch_loop', hearing: 8, levels: [0.2, 0.13, 0.07, 0.03], cutoff: true },
  spellBall: { file: 'spells/fire_hold_loop', hearing: 8, levels: [0.1] },
};
const FIRE_FADE_SECONDS = 0.5;

const WATER_LOOPS = {
  sea: { file: 'ambient/sea', level: 0.35, near: 3, far: 26 },
  river: { file: 'ambient/river', level: 0.3, near: 1.5, far: 14 },
  waterfall: { file: 'ambient/waterfall', level: 0.45, near: 2, far: 24 },
  lake: { file: 'ambient/lake', level: 0.25, near: 1, far: 10 },
};
const WATER_FADE_SECONDS = 0.6;

const WEATHER_LOOPS = {
  rainLight: { files: ['weather/rain_light_1', 'weather/rain_light_2'], level: 0.5 },
  rainHeavy: { files: ['weather/rain_heavy_1', 'weather/rain_heavy_2'], level: 0.8 },
  rainRoof: { files: ['weather/rain_roof_1', 'weather/rain_roof_2'], level: 0.8, inside: true },
  windLight: { files: ['weather/wind_light_1', 'weather/wind_light_2'], level: 0.22 },
  windStrong: { files: ['weather/wind_strong_1', 'weather/wind_strong_2'], level: 0.5 },
};
const WEATHER_FADE_SECONDS = 2;
const RAIN_FULL = 0.3;
const RAIN_HEAVY_FROM = 0.4;
const WIND_FROM = 1;
const WIND_STRONG = [2, 3.5];
const RAIN_DUCK = 0.5;
const RAIN_HUSH = 0.8;
const FOREST_DUCK = 0.7;

const LIFE_CALLS = [
  { key: 'birdDay', when: 'day', every: [4.5, 12] },
  { key: 'cicadaDay', when: 'day', every: [20, 45] },
  { key: 'cricketNight', when: 'night', every: [8, 20] },
  { key: 'frogNight', when: 'night', every: [5, 14], freshWater: 0.15 },
  { key: 'caveDrip', when: 'cave', every: [3, 9] },
  { key: 'cavePebble', when: 'cave', every: [14, 35] },
  { key: 'toucan', when: 'day', every: [19, 45] },
  { key: 'insectFlyby', when: 'day', every: [30, 75] },
  { key: 'palmRustle', when: ['day', 'night'], every: [15, 40] },
  { key: 'owlNight', when: 'night', every: [14, 34] },
  { key: 'nightBird', when: 'night', every: [19, 45] },
  { key: 'treeFrog', when: 'night', every: [10, 25] },
  { key: 'surfRocks', when: ['day', 'night'], every: [8, 20], sea: 0.2 },
  { key: 'timberCreak', when: 'shelter', every: [12, 30] },
  { key: 'jungleBird', when: 'day', every: [6, 15], jungle: 0.4 },
  { key: 'parrot', when: 'day', every: [15, 38], jungle: 0.4 },
  { key: 'branchCrack', when: ['day', 'night'], every: [30, 80], jungle: 0.4 },
  { key: 'jungleNightBird', when: 'night', every: [15, 38], jungle: 0.4 },
  { key: 'undergrowth', when: ['day', 'night'], every: [40, 100], jungle: 0.6 },
  { key: 'tavernTankard', place: 'tavern', every: [12, 30] },
  { key: 'tavernDice', place: 'tavern', every: [20, 50] },
  { key: 'tavernCoins', place: 'tavern', every: [25, 60] },
  { key: 'tavernLaugh', place: 'tavern', every: [40, 100] },
];
const LIFE_PAN = 0.7;
const PARROT_CLOSE_GAIN = 1.6;
const PARROT_ALARM_GAIN = 4;
const BAT_WINGS = { gain: 0.25, rate: 1.45 };
const FROG_SPLASH_RATE = 1.5;
const FROG_CLOSE_GAIN = 2;
const GULL_CLOSE_GAIN = 1.4;
const GULL_ALARM_GAIN = 2.8;
const GULL_SERIES = { chance: 0.55, cries: [3, 6], gap: [0.36, 0.5], fall: 0.035, fade: 0.86 };

const MUSIC_SETS = {
  menu: { tracks: ['music/menu_theme_1', 'music/menu_theme_2'], shuffle: false },
  game: { tracks: ['music/island_bamboo', 'music/island_drift', 'music/island_journey', 'music/island_ceremony', 'music/island_story', 'music/island_lost_theme', 'music/island_uncharted'], shuffle: true },
  harbor: { tracks: ['music/harbor_song'], shuffle: false },
  tavern: { tracks: ['music/tavern_last_round'], shuffle: false },
};
const MUSIC_FADE_SECONDS = 3;
const MUSIC_MAX_STEP = 0.1;
const MUSIC_LEVEL = 0.9;

function caveImpulse(ctx) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.ceil(rate * 1.45), rate);
  for (let side = 0; side < 2; side++) {
    const samples = buffer.getChannelData(side);
    for (let i = Math.floor(rate * 0.035); i < samples.length; i++) {
      const time = i / rate - 0.035;
      samples[i] = (Math.random() * 2 - 1) * Math.exp(-5 * time) * Math.sqrt(30 / rate);
    }
    for (const delay of [0.018, 0.031, 0.054, 0.083]) {
      const index = Math.floor(rate * (delay + Math.random() * 0.006));
      samples[index] += 0.52 * Math.exp(-14 * delay);
    }
  }
  return buffer;
}

export default class AudioSystem {

  constructor(scene) {
    this.s = scene;
    this.ctx = null;
    this.buffers = {};
    this.cursors = {};
    this.available = true;
    this.master = null;
    this.masterVolume = 1;
    this.ambient = null;
    this.ambientVolume = 0;
    this.ambientBoost = AMBIENT_LEVEL;
    this.ambientMix = Object.fromEntries(AMBIENT_LAYERS.map((key) => [key, key === 'forest_day' ? 1 : 0]));
    this.ambientTarget = { ...this.ambientMix };
    this.jungle = 0;
    this.twinClock = Math.random() * 1000;
    this.dayT = 1;
    this.indoor = 0;
    this.nearbyDrips = false;
    this.nearbyParrots = false;
    this.caveDepth = 0;
    this.entranceDirection = 0;
    this.sealed = false;
    this.caveReverb = null;
    this.sheltered = 0;
    this.outdoor = null;
    this.fires = {};
    this.water = {};
    this.rain = 0;
    this.wind = 1;
    this.weather = {};
    this.lifeTimers = LIFE_CALLS.map((call) => randomIn(call.every));
    this.music = null;
    this.musicVolume = 0;
    this.musicMix = 0;
    this.musicTrack = -1;
    this.musicSet = 'menu';
    this.musicPlaying = 'menu';
    this.place = null;
    this.musicSwitching = false;
    this.musicHushed = false;
    this.musicFrame = 0;
    this.musicFrameAt = 0;
  }

  unlock() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      this.disable();
      return;
    }
    if (!this.ctx) {
      try {
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.masterVolume;
        this.master.connect(this.ctx.destination);
        this.outdoorFilter = this.ctx.createBiquadFilter();
        this.outdoorFilter.type = 'lowpass';
        this.entrancePan = this.ctx.createStereoPanner?.();
        this.outdoorFilter.connect(this.entrancePan || this.master);
        if (this.entrancePan) this.entrancePan.connect(this.master);
        this.outdoor = this.ctx.createGain();
        this.outdoor.connect(this.outdoorFilter);
        this.surfaceLife = this.ctx.createGain();
        this.surfaceLife.connect(this.outdoor);
        this.applyShelter();
      } catch {
        this.disable();
        return;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.resumeAmbient();
    this.resumeFire();
    this.resumeWater();
    this.resumeWeather();
    this.resumeMusic();
  }

  load() {
    this.unlock();
    if (!this.ctx) return;
    for (const [key, names] of Object.entries(CLIPS)) {
      const cfg = VOICES[key];
      const count = Math.max(cfg.voices, names.length);
      const pool = new Array(count).fill(null);
      this.buffers[key] = pool;
      this.cursors[key] = 0;
      for (let i = 0; i < count; i += 1) {
        const name = names[i % names.length];
        const file = name.includes('.') ? name : `${name}.ogg`;
        this.fetchClip(`${ASSET_DIRS.audio}${file}`, (buffer) => { pool[i] = buffer; });
      }
    }
    this.startAmbient();
    this.startMusic();
  }

  async fetchClip(url, onDone) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.arrayBuffer();
      const buffer = await this.ctx.decodeAudioData(data);
      if (onDone) onDone(buffer);
    } catch (error) {
      console.warn(`[audio] Klip se nenačetl: ${url} — ${error && error.message ? error.message : error}`);
    }
  }

  disable() {
    this.available = false;
    this.buffers = {};
    this.stopAmbient();
    this.stopWater();
    this.stopWeather();
    this.stopMusic();
    this.fires = {};
  }

  startAmbient() {
    if (!this.ctx || this.ambient) return;
    this.ambient = {};
    for (const key of AMBIENT_LAYERS) {
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.connect(OUTDOOR_LAYERS.has(key) ? this.surfaceLife : this.master);
      this.ambient[key] = { gain, source: null, buffer: null };
      this.fetchClip(`${ASSET_DIRS.audio}${AMBIENT_FOLDER}${key}.ogg`, (buffer) => this.playLayer(key, buffer));
    }
    this.resumeAmbient();
  }

  resumeAmbient() {
    if (!this.ambient) return;
    for (const key of AMBIENT_LAYERS) {
      const layer = this.ambient[key];
      if (layer && !layer.source && layer.buffer) this.playLayer(key, layer.buffer);
    }
  }

  playLayer(key, buffer) {
    const layer = this.ambient && this.ambient[key];
    if (!layer || !this.ctx || layer.source) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(layer.gain);
    source.start(0, buffer.duration * (LAYER_START_SHIFT[key] || 0));
    layer.source = source;
    layer.buffer = buffer;
    this.applyLayerGains();
  }

  stopAmbient() {
    if (!this.ambient) return;
    for (const layer of Object.values(this.ambient)) {
      if (layer.source) layer.source.stop();
      layer.source = null;
    }
    this.ambient = null;
  }

  setFire(kind, burning, distance) {
    if (!FIRE_LOOPS[kind]) return;
    const on = Boolean(burning);
    let fire = this.fires[kind];
    if (!on && !fire) return;
    if (!fire) fire = this.startFire(kind);
    if (!fire) return;
    fire.on = on;
    fire.distance = Number.isFinite(distance) ? distance : Infinity;
    if (on && !fire.source && fire.buffer && this.ctx.state !== 'suspended') this.playFire(kind, fire.buffer);
    this.applyFireGain(kind);
  }

  fireLevel(kind) {
    const fire = this.fires[kind];
    const cfg = FIRE_LOOPS[kind];
    if (!fire || !fire.on) return 0;
    if (cfg.cutoff && fire.distance > cfg.hearing) return 0;
    const step = Math.min(cfg.levels.length - 1, Math.floor(fire.distance / (cfg.hearing / cfg.levels.length)));
    return Math.max(0, cfg.levels[step]);
  }

  startFire(kind) {
    if (!this.ctx) return null;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.master || this.ctx.destination);
    const fire = { gain, source: null, buffer: null, on: false, distance: Infinity };
    this.fires[kind] = fire;
    this.fetchClip(`${ASSET_DIRS.audio}${FIRE_LOOPS[kind].file}.ogg`, (buffer) => this.playFire(kind, buffer));
    return fire;
  }

  playFire(kind, buffer) {
    const fire = this.fires[kind];
    if (!fire || !this.ctx) return;
    fire.buffer = buffer;
    if (fire.source || !fire.on) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(fire.gain);
    source.start();
    fire.source = source;
    this.applyFireGain(kind);
  }

  resumeFire() {
    if (!this.ctx || this.ctx.state === 'suspended') return;
    for (const [kind, fire] of Object.entries(this.fires)) {
      if (fire.on && !fire.source && fire.buffer) this.playFire(kind, fire.buffer);
    }
  }

  applyFireGain(kind) {
    const fire = this.fires[kind];
    if (!fire || !this.ctx) return;
    fire.gain.gain.setTargetAtTime(this.fireLevel(kind), this.ctx.currentTime, FIRE_FADE_SECONDS / 3);
  }

  setWaterDistances(distances) {
    for (const [key, loop] of Object.entries(WATER_LOOPS)) {
      const value = distances && Number.isFinite(distances[key]) ? Math.max(0, distances[key]) : Infinity;
      let target = 0;
      if (value <= loop.near) target = 1;
      else if (value < loop.far) target = 1 - (value - loop.near) / (loop.far - loop.near);
      const water = this.water[key];
      if (water) water.target = target;
      if (target <= 0) continue;
      this.ensureWater(key);
      if (!this.water[key]) continue;
      this.water[key].target = target;
      this.resumeWater();
    }
  }

  ensureWater(key) {
    if (!this.ctx || this.water[key]) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.outdoor || this.ctx.destination);
    this.water[key] = { gain, source: null, buffer: null, mix: 0, target: 0 };
    this.fetchClip(`${ASSET_DIRS.audio}${WATER_LOOPS[key].file}.ogg`, (buffer) => {
      const water = this.water[key];
      if (!water) return;
      water.buffer = buffer;
      this.resumeWater();
    });
  }

  resumeWater() {
    if (!this.ctx || this.ctx.state === 'suspended') return;
    for (const [key, water] of Object.entries(this.water)) {
      if (!water.buffer || water.source || water.target <= 0) continue;
      const source = this.ctx.createBufferSource();
      source.buffer = water.buffer;
      source.loop = true;
      source.connect(water.gain);
      source.start();
      water.source = source;
      this.applyWaterGain(key);
    }
  }

  stopWater() {
    for (const water of Object.values(this.water)) {
      if (water.source) water.source.stop();
      water.source = null;
    }
  }

  applyWaterGain(key) {
    const water = this.water[key];
    if (!water || !this.ctx) return;
    const level = this.ambientVolume * WATER_LOOPS[key].level * water.mix;
    water.gain.gain.setTargetAtTime(level, this.ctx.currentTime, WATER_FADE_SECONDS / 3);
  }

  waterMix(keys = Object.keys(this.water)) {
    let mix = 0;
    for (const key of keys) mix = Math.max(mix, this.water[key] ? this.water[key].mix : 0);
    return mix;
  }

  setWeather(rain, wind) {
    const nextRain = Math.max(0, Math.min(1, Number(rain) || 0));
    const nextWind = Math.max(0, Number(wind) || 0);
    if (Math.abs(nextRain - this.rain) < 0.005 && Math.abs(nextWind - this.wind) < 0.01) return;
    this.rain = nextRain;
    this.wind = nextWind;
    this.applyWeatherGains();
    this.applyLayerGains();
  }

  weatherTargets() {
    const clamp = (value) => Math.max(0, Math.min(1, value));
    const rain = this.rain;
    const exposure = 1 - this.caveDepth;
    const amount = clamp(rain / RAIN_FULL) * exposure;
    const angle = clamp((rain - RAIN_HEAVY_FROM) / (1 - RAIN_HEAVY_FROM)) * Math.PI / 2;
    const wind = clamp(this.wind - WIND_FROM) * exposure;
    const strong = clamp((this.wind - WIND_STRONG[0]) / (WIND_STRONG[1] - WIND_STRONG[0]));
    return {
      rainLight: amount * Math.cos(angle),
      rainHeavy: amount * Math.sin(angle),
      rainRoof: amount * this.sheltered,
      windLight: wind * (1 - strong),
      windStrong: wind * strong,
    };
  }

  applyWeatherGains() {
    if (!this.ctx) return;
    const targets = this.weatherTargets();
    for (const [key, loop] of Object.entries(WEATHER_LOOPS)) {
      const target = targets[key];
      if (target > 0) this.ensureWeather(key);
      const weather = this.weather[key];
      if (!weather) continue;
      weather.target = target;
      const level = this.ambientVolume * loop.level * target;
      if (Math.abs(level - weather.level) < 0.001) continue;
      weather.level = level;
      weather.gain.gain.setTargetAtTime(level, this.ctx.currentTime, WEATHER_FADE_SECONDS / 3);
    }
    this.resumeWeather();
  }

  ensureWeather(key) {
    if (!this.ctx || this.weather[key]) return;
    const loop = WEATHER_LOOPS[key];
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect((loop.inside ? this.master : this.outdoor) || this.ctx.destination);
    this.weather[key] = { gain, source: null, buffer: null, target: 0, level: 0 };
    const file = loop.files[Math.floor(Math.random() * loop.files.length)];
    this.fetchClip(`${ASSET_DIRS.audio}${file}.ogg`, (buffer) => {
      const weather = this.weather[key];
      if (!weather) return;
      weather.buffer = buffer;
      this.resumeWeather();
    });
  }

  resumeWeather() {
    if (!this.ctx || this.ctx.state === 'suspended') return;
    for (const weather of Object.values(this.weather)) {
      if (!weather.buffer || weather.source || weather.target <= 0) continue;
      const source = this.ctx.createBufferSource();
      source.buffer = weather.buffer;
      source.loop = true;
      source.connect(weather.gain);
      source.start(0, Math.random() * weather.buffer.duration);
      weather.source = source;
    }
  }

  thunder(kind) {
    if (!this.ambientVolume || this.sealed) return;
    const pan = this.caveDepth > 0 ? 0 : (Math.random() * 2 - 1) * LIFE_PAN;
    this.play(kind === 'near' ? 'thunderNear' : 'thunderFar', { gain: this.ambientVolume, pan, outdoor: true });
  }

  stopWeather() {
    for (const weather of Object.values(this.weather)) {
      if (weather.source) weather.source.stop();
      weather.source = null;
    }
  }

  musicLevel() {
    return this.musicVolume * this.masterVolume * MUSIC_LEVEL;
  }

  startMusic() {
    if (this.music || this.musicVolume <= 0) return;
    const element = document.createElement('audio');
    element.preload = 'auto';
    element.style.display = 'none';
    element.addEventListener('ended', () => this.playNextTrack());
    element.addEventListener('error', () => this.playNextTrack());
    document.body.appendChild(element);
    this.music = element;
    this.musicFrameAt = performance.now();
    this.musicFrame = requestAnimationFrame((now) => this.tickMusic(now));
    this.playNextTrack();
  }

  tickMusic(now) {
    if (!this.music) return;
    const dt = Math.min(MUSIC_MAX_STEP, Math.max(0, (now - this.musicFrameAt) / 1000));
    this.musicFrameAt = now;
    this.updateMusic(dt);
    this.musicFrame = requestAnimationFrame((next) => this.tickMusic(next));
  }

  hushMusic(hushed) {
    this.musicHushed = Boolean(hushed);
  }

  setMusicSet(name) {
    if (!MUSIC_SETS[name]) return;
    this.musicSet = name;
    this.switchMusic();
  }

  setPlace(place) {
    const next = place || null;
    if (next === this.place) return;
    this.place = next;
    this.ambientTarget = this.ambientTargets();
    this.switchMusic();
  }

  switchMusic() {
    const name = this.musicSet === 'game' && MUSIC_SETS[this.place] ? this.place : this.musicSet;
    if (name === this.musicPlaying) return;
    this.musicPlaying = name;
    this.musicTrack = -1;
    if (!this.music) return;
    if (this.music.paused || this.musicMix <= 0.002) this.playNextTrack();
    else this.musicSwitching = true;
  }

  playNextTrack() {
    const element = this.music;
    const { tracks } = MUSIC_SETS[this.musicPlaying];
    if (!element || !tracks.length) return;
    const next = this.pickTrack();
    this.musicTrack = next;
    this.musicMix = 0;
    this.musicSwitching = false;
    element.volume = 0;
    element.src = `${ASSET_DIRS.audio}${tracks[next]}.ogg`;
    const started = element.play();
    if (started && started.catch) started.catch(() => {});
  }

  pickTrack() {
    const { tracks, shuffle } = MUSIC_SETS[this.musicPlaying];
    if (tracks.length < 2) return 0;
    if (!shuffle) return (this.musicTrack + 1) % tracks.length;
    let index = Math.floor(Math.random() * tracks.length);
    if (index === this.musicTrack) index = (index + 1) % tracks.length;
    return index;
  }

  resumeMusic() {
    if (!this.music) {
      this.startMusic();
      return;
    }
    if (!this.music.paused || !this.music.currentSrc) return;
    const started = this.music.play();
    if (started && started.catch) started.catch(() => {});
  }

  stopMusic() {
    const element = this.music;
    this.music = null;
    this.musicMix = 0;
    this.musicTrack = -1;
    this.musicSwitching = false;
    if (this.musicFrame) cancelAnimationFrame(this.musicFrame);
    this.musicFrame = 0;
    if (!element) return;
    element.pause();
    element.removeAttribute('src');
    if (element.parentNode) element.parentNode.removeChild(element);
  }

  setMusicVolume(value) {
    const before = this.musicLevel();
    this.musicVolume = Math.max(0, Math.min(1, value));
    this.snapMusic(before);
    if (this.musicVolume > 0 && !this.music) this.startMusic();
  }

  snapMusic(before) {
    const element = this.music;
    if (!element || this.musicMix < before - 0.002) return;
    this.musicMix = this.musicLevel();
    element.volume = Math.max(0, Math.min(1, this.musicMix));
  }

  updateMusic(dt) {
    const element = this.music;
    if (!element || element.paused) return;
    const left = Number.isFinite(element.duration) ? element.duration - element.currentTime : Infinity;
    const target = this.musicSwitching || this.musicHushed || left <= MUSIC_FADE_SECONDS ? 0 : this.musicLevel();
    const step = dt / MUSIC_FADE_SECONDS;
    if (this.musicMix < target) this.musicMix = Math.min(target, this.musicMix + step);
    else if (this.musicMix > target) this.musicMix = Math.max(target, this.musicMix - step);
    const volume = Math.max(0, Math.min(1, this.musicMix));
    if (Math.abs(element.volume - volume) > 0.002) element.volume = volume;
    if (this.musicSwitching && this.musicMix <= 0) this.playNextTrack();
  }

  setMasterVolume(value) {
    const before = this.musicLevel();
    this.masterVolume = Math.max(0, Math.min(1, value));
    if (this.master) this.master.gain.value = this.masterVolume;
    this.snapMusic(before);
  }

  setAmbientVolume(value) {
    this.ambientVolume = Math.max(0, Math.min(1, value));
    this.applyLayerGains();
    for (const key of Object.keys(this.water)) this.applyWaterGain(key);
    this.applyWeatherGains();
  }

  setDayness(dayness) {
    this.dayT = Math.max(0, Math.min(1, dayness));
    this.ambientTarget = this.ambientTargets();
  }

  createCaveReverb() {
    const input = this.ctx.createConvolver();
    input.normalize = false;
    input.buffer = caveImpulse(this.ctx);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 4200;
    const output = this.ctx.createGain();
    output.gain.value = 0;
    input.connect(filter);
    filter.connect(output);
    output.connect(this.master);
    const send = (amount) => {
      const gain = this.ctx.createGain();
      gain.gain.value = amount;
      gain.connect(input);
      return gain;
    };
    return { impacts: send(0.34), sounds: send(0.2), output };
  }

  setShelter(indoor, sheltered, depth, direction, sealed) {
    this.entranceDirection = direction;
    this.sealed = sealed;
    if (depth !== this.caveDepth && this.ctx) {
      this.caveDepth = depth;
      this.surfaceLife.gain.setTargetAtTime((1 - depth) ** 2, this.ctx.currentTime, SHELTER_SMOOTHING);
      if (this.ctx.createConvolver) {
        this.caveReverb ??= this.createCaveReverb();
        this.caveReverb.output.gain.setTargetAtTime(depth, this.ctx.currentTime, SHELTER_SMOOTHING);
      }
    }
    this.indoor = Math.max(0, Math.min(1, Number(indoor) || 0));
    this.sheltered = Math.max(0, Math.min(1, Number(sheltered) || 0));
    this.ambientTarget = this.ambientTargets();
    this.applyShelter();
    this.applyWeatherGains();
  }

  applyShelter() {
    if (!this.outdoor || !this.ctx) return;
    const cave = Math.max(this.caveDepth, this.indoor * 0.4);
    const cover = Math.max(this.sheltered, cave);
    const cutoff = OPEN_CUTOFF * Math.pow(SHELTER_CUTOFF / OPEN_CUTOFF, cover);
    const level = this.sealed ? 0 : (1 - (1 - SHELTER_LEVEL) * this.sheltered) * (1 - (1 - CAVE_OUTDOOR_LEVEL) * cave);
    this.entrancePan?.pan.setTargetAtTime(this.entranceDirection * LIFE_PAN, this.ctx.currentTime, 0.1);
    this.outdoorFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, SHELTER_SMOOTHING);
    this.outdoor.gain.setTargetAtTime(level, this.ctx.currentTime, SHELTER_SMOOTHING);
  }

  setJungle(amount) {
    this.jungle = Math.max(0, Math.min(1, Number(amount) || 0));
  }

  ambientTargets() {
    const t = this.dayT;
    const out = 1 - this.indoor;
    const jungle = this.jungle;
    const [slow, slower] = TWIN_DRIFT_SECONDS;
    const sway = 0.5 + 0.3 * Math.sin((this.twinClock / slow) * Math.PI * 2) + 0.2 * Math.sin((this.twinClock / slower) * Math.PI * 2);
    const angle = Math.max(0, Math.min(1, sway)) * Math.PI / 2;
    const first = Math.cos(angle);
    const second = Math.sin(angle);
    const harbor = (PLACE_SURROUNDINGS[this.place] || this.place) === 'harbor' ? 1 : 0;
    const day = t * out;
    const night = (1 - t) * out;
    const wildDay = day * (1 - harbor);
    const wildNight = night * (1 - harbor);
    return {
      forest_day: wildDay * (1 - jungle),
      forest_night: wildNight * (1 - jungle),
      cave: this.indoor,
      tavern: this.place === 'tavern' ? 1 : 0,
      harbor_day: day * harbor,
      harbor_night: night * harbor,
      jungle_day_a: wildDay * jungle * first,
      jungle_day_b: wildDay * jungle * second,
      jungle_night_a: wildNight * jungle * first,
      jungle_night_b: wildNight * jungle * second,
    };
  }

  applyLayerGains() {
    if (!this.ambient || !this.ctx) return;
    const nearWater = Math.sqrt(this.waterMix()) * (1 - this.indoor);
    const level = this.ambientVolume * this.ambientBoost;
    const smoothing = nearWater > 0 ? WATER_FADE_SECONDS : AMBIENT_FADE_SECONDS;
    for (const key of AMBIENT_LAYERS) {
      const layer = this.ambient[key];
      if (!layer) continue;
      const duck = (1 - (LAYER_WATER_DUCK[key] ?? FOREST_DUCK) * nearWater) * (OUTDOOR_LAYERS.has(key) ? 1 - RAIN_DUCK * this.rain : 1);
      layer.gain.gain.setTargetAtTime(this.ambientMix[key] * level * duck * (LAYER_BOOST[key] || 1), this.ctx.currentTime, smoothing / 3);
    }
  }

  update(dt) {
    this.updateLife(dt);
    if (!this.ambient) return;
    this.twinClock += dt;
    this.ambientTarget = this.ambientTargets();
    const step = Math.min(1, dt / AMBIENT_FADE_SECONDS);
    let changed = false;
    for (const key of AMBIENT_LAYERS) {
      const diff = this.ambientTarget[key] - this.ambientMix[key];
      if (Math.abs(diff) < 0.005) {
        this.ambientMix[key] = this.ambientTarget[key];
        continue;
      }
      this.ambientMix[key] += diff * step;
      changed = true;
    }
    for (const [key, water] of Object.entries(this.water)) {
      const diff = water.target - water.mix;
      if (diff === 0) continue;
      water.mix = Math.abs(diff) < 0.005 ? water.target : water.mix + diff * Math.min(1, dt / WATER_FADE_SECONDS);
      this.applyWaterGain(key);
      changed = true;
    }
    if (changed) this.applyLayerGains();
  }

  playCaveDrip(distance, lateral) {
    if (this.ambientVolume <= 0) return;
    const pan = LIFE_PAN * lateral / Math.max(1, distance);
    this.play('caveDrip', { distance, pan, gain: this.ambientVolume });
  }

  playParrotWings(distance, lateral, strength) {
    if (this.ambientVolume <= 0) return;
    const pan = LIFE_PAN * lateral / Math.max(1, distance);
    this.play('parrotWings', { distance, pan, gain: this.ambientVolume * strength, surfaceLife: true });
  }

  playBatWings(distance, lateral) {
    if (this.ambientVolume <= 0) return;
    const pan = LIFE_PAN * lateral / Math.max(1, distance);
    this.play('parrotWings', { distance, pan, gain: this.ambientVolume * BAT_WINGS.gain, rate: BAT_WINGS.rate });
  }

  playFrogSplash(distance, lateral, strength) {
    if (this.ambientVolume <= 0) return;
    const pan = LIFE_PAN * lateral / Math.max(1, distance);
    this.play('waterEnter', { distance, pan, gain: this.ambientVolume * strength, rate: FROG_SPLASH_RATE, surfaceLife: true });
  }

  playFrogCroak(distance, lateral) {
    if (this.ambientVolume <= 0) return;
    const pan = LIFE_PAN * lateral / Math.max(1, distance);
    this.play('frogNight', { distance, pan, gain: this.ambientVolume * FROG_CLOSE_GAIN, surfaceLife: true });
  }

  playParrot(distance, lateral, alarm = false) {
    if (this.ambientVolume <= 0) return;
    const pan = LIFE_PAN * lateral / Math.max(1, distance);
    this.play('parrot', { distance, pan, gain: this.ambientVolume * (alarm ? PARROT_ALARM_GAIN : PARROT_CLOSE_GAIN), surfaceLife: true });
  }

  playGull(distance, lateral, alarm = false) {
    if (this.ambientVolume <= 0) return;
    const pan = LIFE_PAN * lateral / Math.max(1, distance);
    const gain = this.ambientVolume * (alarm ? GULL_ALARM_GAIN : GULL_CLOSE_GAIN);
    const series = !alarm && Math.random() < GULL_SERIES.chance;
    const cries = series ? Math.floor(randomIn(GULL_SERIES.cries)) : 1;
    const voice = 0.92 + Math.random() * 0.16;
    let delay = 0;
    for (let index = 0; index < cries; index += 1) {
      this.play('gull', {
        distance, pan, delay, surfaceLife: true,
        gain: gain * GULL_SERIES.fade ** index,
        rate: voice * (1 - GULL_SERIES.fall * index),
      });
      delay += randomIn(GULL_SERIES.gap);
    }
  }

  updateLife(dt) {
    if (!this.ctx || this.ambientVolume <= 0) return;
    const outside = this.indoor < 0.5 && this.caveDepth === 0;
    const when = !outside ? 'cave' : (this.dayT >= 0.5 ? 'day' : 'night');
    LIFE_CALLS.forEach((call, index) => {
      this.lifeTimers[index] -= dt;
      if (this.lifeTimers[index] > 0) return;
      this.lifeTimers[index] = randomIn(call.every);
      if (call.key === 'caveDrip' && this.nearbyDrips) return;
      if (call.key === 'parrot' && this.nearbyParrots) return;
      const inside = call.when === 'shelter' || Boolean(call.place);
      if (call.place ? call.place !== this.place : inside ? this.sheltered < 0.5 : ![].concat(call.when).includes(when)) return;
      const water = call.freshWater ? this.waterMix(['river', 'lake']) : call.sea ? this.waterMix(['sea']) : 1;
      if (water < (call.freshWater || call.sea || 0)) return;
      if (call.jungle && this.jungle < call.jungle) return;
      if (!inside && call.when !== 'cave' && Math.random() < this.rain * RAIN_HUSH) return;
      this.play(call.key, { gain: this.ambientVolume * water * water, pan: (Math.random() * 2 - 1) * LIFE_PAN, surfaceLife: !inside && call.when !== 'cave' });
    });
  }

  distanceGain(cfg, distance) {
    if (!Number.isFinite(distance)) return 1;
    const hearing = cfg.hearing || DEFAULT_HEARING;
    const near = Math.max(0, 1 - distance / hearing);
    return near * near;
  }

  play(key, options = {}) {
    if (!this.available || !this.ctx) return;
    const pool = this.buffers[key];
    if (!pool) return;
    const cfg = VOICES[key];
    if (cfg.with) this.play(cfg.with, options);
    const chance = Number.isFinite(options.chance) ? options.chance : cfg.chance;
    if (Number.isFinite(chance) && Math.random() > chance) return;
    const distanceGain = this.distanceGain(cfg, options.distance);
    if (distanceGain <= SILENT_GAIN) return;
    const index = this.cursors[key] % pool.length;
    this.cursors[key] = (this.cursors[key] + 1) % pool.length;
    const buffer = pool[index];
    if (!buffer) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const gain = this.ctx.createGain();
    gain.gain.value = cfg.volume * (options.gain || 1) * distanceGain;
    const panner = options.pan && this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const out = (options.surfaceLife && this.surfaceLife) || (options.outdoor && this.outdoor) || this.master || this.ctx.destination;
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, options.pan));
      panner.connect(out);
      gain.connect(panner);
    } else {
      gain.connect(out);
    }
    if (this.caveDepth > 0 && this.caveReverb && !options.outdoor && !options.surfaceLife) {
      const signal = panner || gain;
      if (CAVE_IMPACTS.has(key)) signal.connect(this.caveReverb.impacts);
      else if (CAVE_SOUNDS.has(key) || /^(rat|goblin|boar|koa|turtle|devil)/.test(key)) {
        signal.connect(this.caveReverb.sounds);
      }
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = (options.rate || 1) * (1 + (Math.random() * 2 - 1) * cfg.pitch);
    source.connect(gain);
    source.onended = () => {
      gain.disconnect();
      if (panner) panner.disconnect();
    };
    source.start(options.delay ? this.ctx.currentTime + options.delay : 0);
  }
}
