// Herní scéna — orchestrátor. Drží stav světa, deleguje na systémy a řídí HUD.
// Systémy dostávají scénu v konstruktoru a přistupují k ní přes this.s.
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { FxaaPostProcess } from '@babylonjs/core/PostProcesses/fxaaPostProcess';
import CameraSystem, { ZOOM_MAX as EDITOR_ZOOM_MAX } from '../systems/core/cameraSystem.js';
import GridSystem from '../systems/core/gridSystem.js';
import CollisionView from '../systems/core/collisionView.js';
import TerrainSystem from '../systems/terrain/terrainSystem.js';
import { MESH_WORLD } from '../systems/terrain/terrainSettings.js';
import WaterSystem from '../systems/water/waterSystem.js';
import FishSystem from '../systems/water/fishSystem.js';
import FishingSystem from '../systems/player/fishingSystem.js';
import LockpickSystem from '../systems/player/lockpickSystem.js';
import CreatureSystem from '../systems/creatures/creatureSystem.js';
import SkySystem from '../systems/atmosphere/skySystem.js';
import DecoSystem from '../systems/world/decoSystem.js';
import BuildingSystem from '../systems/world/buildingSystem.js';
import LadderSystem from '../systems/world/ladderSystem.js';
import { buildingCellKeys } from '../data/catalogs/buildings.js';
import RevealSystem from '../systems/world/revealSystem.js';
import { setNightLight } from '../systems/materials/nightLightPlugin.js';
import SightSystem from '../systems/world/sightSystem.js';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import FloraSystem from '../systems/flora/floraSystem.js';
import CliffVineSystem from '../systems/terrain/cliffVineSystem.js';
import CaveFrameSystem from '../systems/terrain/caveFrameSystem.js';
import CliffDressSystem from '../systems/terrain/cliffDressSystem.js';
import DecoHighlightSystem from '../systems/world/decoHighlightSystem.js';
import CampfireSystem from '../systems/world/campfireSystem.js';
import StationSystem from '../systems/world/stationSystem.js';
import SignpostSystem from '../systems/world/signpostSystem.js';
import { floorCellAt, levelOfEntry } from '../data/maps/areaShape.js';
import LootSystem from '../systems/world/lootSystem.js';
import BundleSystem from '../systems/world/bundleSystem.js';
import PickupSparkleSystem from '../systems/world/pickupSparkleSystem.js';
import EquipmentSystem from '../systems/player/equipmentSystem.js';
import DayNightSystem from '../systems/atmosphere/dayNightSystem.js';
import DaylightGradeSystem from '../systems/atmosphere/daylightGradeSystem.js';
import WeatherSystem from '../systems/atmosphere/weatherSystem.js';
import RainSystem from '../systems/atmosphere/rainSystem.js';
import LightningSystem from '../systems/atmosphere/lightningSystem.js';
import LightingSystem from '../systems/atmosphere/lightingSystem.js';
import SunShaftSystem from '../systems/atmosphere/sunShaftSystem.js';
import GroundMistSystem from '../systems/atmosphere/groundMistSystem.js';
import FireLightSystem from '../systems/atmosphere/fireLightSystem.js';
import PlaceLifeSystem from '../systems/world/placeLifeSystem.js';
import PlantLightSystem from '../systems/atmosphere/plantLightSystem.js';
import FireHaloSystem from '../systems/atmosphere/fireHaloSystem.js';
import SimSystem from '../systems/core/simSystem.js';
import NavigationSystem, { WADE_DEPTH } from '../systems/core/navigationSystem.js';
import InputSystem from '../systems/core/inputSystem.js';
import PlayerSystem, { STEP_LIMIT, PLAYER_EYE_HEIGHT, PLAYER_BODY, WALK_SPEED, MOVE_SPEED } from '../systems/player/playerSystem.js';
import PlayerStatsSystem from '../systems/player/playerStatsSystem.js';
import SurvivalSystem from '../systems/player/survivalSystem.js';
import WaterDrips from '../effects/waterDrips.js';
import CaveDrips from '../effects/caveDrips.js';
import PotionEffects from '../effects/potionEffects.js';
import CaveSunlight from '../effects/caveSunlight.js';
import InteractionSystem from '../systems/core/interactionSystem.js';
import PlayerAttackSystem from '../systems/player/playerAttackSystem.js';
import SaveSystem from '../systems/core/saveSystem.js';
import MainMenu from '../ui/mainMenu.js';
import MenuBackdrop from '../ui/menuBackdrop.js';
import SaveSlotsWindow from '../ui/saveSlotsWindow.js';
import StoryTestWindow from '../ui/storyTestWindow.js';
import GatherSystem from '../systems/gathering/gatherSystem.js';
import FellingSystem from '../systems/gathering/fellingSystem.js';
import HarvestSystem from '../systems/gathering/harvestSystem.js';
import FootprintSystem from '../systems/creatures/footprintSystem.js';
import SandBurstSystem from '../systems/creatures/sandBurstSystem.js';
import GroundStrikes from '../effects/groundStrike.js';
import InventorySystem from '../systems/player/inventorySystem.js';
import RuneSystem from '../systems/player/runeSystem.js';
import RecipeBookSystem from '../systems/player/recipeBookSystem.js';
import QuestSystem from '../systems/player/questSystem.js';
import DialogueSystem from '../systems/player/dialogueSystem.js';
import RemarkSystem from '../systems/player/remarkSystem.js';
import HeldItemSystem from '../systems/player/heldItemSystem.js';
import DurabilitySystem from '../systems/player/durabilitySystem.js';
import PortraitSystem from '../systems/player/portraitSystem.js';
import WaveSpraySystem from '../systems/water/waveSpraySystem.js';
import AudioSystem from '../systems/atmosphere/audioSystem.js';
import CharacterPanel from '../ui/characterPanel.js';
import LootWindow from '../ui/lootWindow.js';
import StashWindow from '../ui/stashWindow.js';
import TradeWindow from '../ui/tradeWindow.js';
import TradeSystem from '../systems/world/tradeSystem.js';
import LogPanel from '../ui/logPanel.js';
import ToastNotices from '../ui/toastNotices.js';
import ChapterCard from '../ui/chapterCard.js';
import FloatingNumbers from '../ui/floatingNumbers.js';
import Hud from '../ui/hud.js';
import GameCursor from '../ui/gameCursor.js';
import Hotbar from '../ui/hotbar.js';
import VitalsBar from '../ui/vitalsBar.js';
import EffectsBar from '../ui/effectsBar.js';
import XpBar from '../ui/xpBar.js';
import FishingPanel from '../ui/fishingPanel.js';
import LockpickPanel from '../ui/lockpickPanel.js';
import ActionSlots from '../ui/actionSlots.js';
import HoldSkip from '../ui/holdSkip.js';
import HoverHint from '../ui/hoverHint.js';
import TitleTips from '../ui/titleTips.js';
import CreatureHealthBar from '../ui/creatureHealthBar.js';
import ModelTags from '../ui/modelTags.js';
import PlayerOverheadBars from '../ui/playerOverheadBars.js';
import SpeechBubble from '../ui/speechBubble.js';
import DockButton from '../ui/dockButton.js';
import { PANEL_ICONS } from '../ui/panelIcons.js';
import { fitHud } from '../ui/hudFit.js';
import MapEditor from '../editor/mapEditor.js';
import PauseScreen from '../ui/pauseScreen.js';
import DeathScreen from '../ui/deathScreen.js';
import SleepScreen from '../ui/sleepScreen.js';
import SleepWindow from '../ui/sleepWindow.js';
import RuneWindow from '../ui/runeWindow.js';
import RuneVeil from '../ui/runeVeil.js';
import Dialog from '../ui/dialog.js';
import LoadingScreen from '../ui/loadingScreen.js';
import TooltipPanel from '../ui/tooltipPanel.js';
import CreaturePanel from '../ui/creaturePanel.js';
import CraftingWindow from '../ui/craftingWindow.js';
import JournalWindow from '../ui/journalWindow.js';
import SkillSystem from '../systems/player/skillSystem.js';
import BleedSystem from '../systems/player/bleedSystem.js';
import ReadingWindow from '../ui/readingWindow.js';
import DialogueWindow from '../ui/dialogueWindow.js';
import MapWindow from '../ui/mapWindow.js';
import { questFoe } from '../data/catalogs/questFoes.js';
import CompassBar from '../ui/compassBar.js';
import QuestTracker from '../ui/questTracker.js';
import ExplorationSystem from '../systems/world/explorationSystem.js';
import BestiarySystem from '../systems/creatures/bestiarySystem.js';
import { takeModelError, preloadModel, loadContainer, loadImported } from '../utils/assetLoader.js';
import { WAVE_TIME_WRAP } from '../utils/waterWaves.js';
import { advanceWind } from '../utils/plantWind.js';
import { ROD } from '../data/catalogs/fishing.js';
import { ITEM_TYPES, RECIPE_STATIONS, STASH_SLOTS, barEntry, getTool, hotbarTool, itemFill, itemFood, itemSpell, itemTravel, toolForItem } from '../data/catalogs/items.js';
import { getSpell } from '../data/catalogs/spells.js';
import { cellKey, worldToCellCoords, CELL_SIZE } from '../utils/gridMath.js';
import { caveRegion } from '../data/maps/caveNames.js';
import { DEFAULT_MAP, getMap } from '../data/catalogs/maps.js';
import { collectStartupUrls, CREATURE_MODEL_URLS, PLAYER_ASSET_URLS } from '../data/catalogs/modelCatalog.js';
import { describeWorld } from '../data/catalogs/worldStages.js';
import { loadingLine } from '../data/catalogs/loadingLines.js';
import { getDecoration } from '../data/catalogs/decorations.js';
import { decoPlacement } from '../utils/decoPlacement.js';
import { clockText } from '../utils/clockText.js';
import { nearestWallSpot } from '../utils/wallSpot.js';
import { readJSON, writeJSON } from '../utils/storage.js';
import { NO_FLOOR_PICK_HEIGHT } from './sceneSettings.js';
import { mergeSavedOptions, OPTIONS_STORAGE_KEY, QUALITY_SCALES } from '../data/catalogs/optionsSchema.js';
import { OUTLINE_GOLD, OUTLINE_PULSE, OUTLINE_PULSE_SPEED, USE_OUTLINE, outlineOnlyFinished, rebindAfterOutlines } from '../utils/outlineStyle.js';
import OptionsPanel from '../ui/optionsPanel.js';
import BusyNotice from '../ui/busyNotice.js';
import { WATER_STEP_DEPTH } from './sceneSettings.js';
import sceneWorldParts from './sceneWorld.js';
import sceneCombatParts from './sceneCombat.js';
import sceneGatheringParts from './sceneGathering.js';
import sceneStepsParts from './sceneSteps.js';
import sceneEquipmentParts from './sceneEquipment.js';
import sceneCraftingParts from './sceneCrafting.js';
import sceneFoodParts from './sceneFood.js';
import scenePotionsParts from './scenePotions.js';
import sceneProgressParts from './sceneProgress.js';
import sceneSurvivalParts from './sceneSurvival.js';
import sceneSaveParts from './sceneSave.js';
import sceneReloadParts from './sceneReload.js';
import sceneEditorViewParts from './sceneEditorView.js';
import sceneEditorWarmupParts from './sceneEditorWarmup.js';
import sceneIslandWarmupParts from './sceneIslandWarmup.js';
import sceneMapParts from './sceneMap.js';
import sceneSignsParts from './sceneSigns.js';
import sceneInspectParts from './sceneInspect.js';
import sceneParticlesParts from './sceneParticles.js';
import sceneFilmParts from './sceneFilm.js';
import sceneStoryTestParts from './sceneStoryTest.js';
import sceneSmallAnimalsParts from './sceneSmallAnimals.js';
import sceneCanopyParts from './sceneCanopy.js';
import sceneQuestsParts from './sceneQuests.js';
import sceneRemarksParts from './sceneRemarks.js';
import sceneIntroParts from './sceneIntro.js';
import sceneTalkParts from './sceneTalk.js';
import sceneTollParts from './sceneToll.js';
import sceneBarksParts from './sceneBarks.js';
import sceneSeatsParts from './sceneSeats.js';
import sceneLadderParts from './sceneLadder.js';
import sceneSpellsParts from './sceneSpells.js';
import sceneBoltParts from './sceneBolt.js';
import sceneFishingParts from './sceneFishing.js';
import sceneLockpickParts from './sceneLockpick.js';
import sceneAnglerParts from './sceneAngler.js';
import sceneCampLifeParts from './sceneCampLife.js';
import sceneArcheryParts from './sceneArchery.js';
import sceneSkillsParts from './sceneSkills.js';
import sceneCharacterParts from './sceneCharacter.js';
import sceneWeatherParts from './sceneWeather.js';
import sceneTorchParts from './sceneTorch.js';
import sceneTradeParts from './sceneTrade.js';
import sceneDurabilityParts from './sceneDurability.js';
import sceneDropParts from './sceneDrop.js';
import sceneNamedItemsParts from './sceneNamedItems.js';
import sceneStashParts from './sceneStash.js';
import sceneSleepParts from './sceneSleep.js';
import sceneRunesParts from './sceneRunes.js';
import sceneHudTipsParts from './sceneHudTips.js';
import sceneBleedParts from './sceneBleed.js';
import sceneStoryParts from './sceneStory.js';

const DRY_CLIFF_FLOOR = 'floor_sand';
const SPARSE_DRAW_MS = 500;

const AUTOTUNE_WINDOW_MS = 2000;
const AUTOTUNE_LOW_FPS = 45;
const AUTOTUNE_HIGH_FPS = 57;
const AUTOTUNE_MIN_SCALE = 0.7;
const AUTOTUNE_STEP = 0.1;
const INDOOR_FADE_SECONDS = 2;
const CAVE_DECO_REFRESH_SECONDS = 1;
const SHELF_GRASS_CLEAR = 0.6;
const DECK_ABOVE_GROUND = 0.05;
const PEEK_PICK_THROUGH = 0.5;
const EDITOR_PEEK_RADIUS = 3;
const FREE_PREVIEW_LIFT = 0.02;
const DECK_PICK_SLACK = 0.1;
const DECO_POINTER_MARGIN = 12;
const TARGET_CURSORS = { fish: 'grab', bundle: 'grab', caveBridge: 'inspect', station: 'craft' };
const DOOR_SHUT_LEAD = 0.24;
const WADE_SPEED = 0.65;
const WADE_RAMP = 0.2;
const WATER_SOUND_SECONDS = 0.15;
const MAX_STEP_SECONDS = 0.1;
const SHADOW_REACH_STEP = 0.2;
const EDITOR_CAM_SPEED = 12;
const EDITOR_CAM_SPRINT = 32;
const PLAYER_ZOOM_MAX = 22;
const TIME_SKIP = { hours: 4 };
const AMBIENT_TIME_STEP = 0.0005;
const AROUND = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => [dx, dz]));

function leftAction(detail) {
  const text = String(detail || '');
  return text ? `${text.charAt(0).toLocaleUpperCase('cs')}${text.slice(1)}` : null;
}

function metersText(value) {
  const rounded = Math.round((Number(value) || 0) * 10) / 10;
  return `${String(rounded).replace('.', ',')} m`;
}

export default class GameScene {

  constructor(scene, engine, canvas) {
    this.s = scene;
    rebindAfterOutlines(scene);
    outlineOnlyFinished(scene);
    this.engine = engine;
    this.canvas = canvas;
    this.canvasRect = null;
    this.gameCursor = new GameCursor();
    this.mapKey = DEFAULT_MAP;
    this.rebuildRunning = false;
    this.editorWarming = false;
    this.editorWarmed = false;
    this.islandWarming = false;
    this.particleRunTime = new WeakMap();
    this.rebuildPending = false;
    this.rebuildParts = null;

    this.cameraSystem = new CameraSystem(scene);
    this.gridSystem = new GridSystem(scene);
    this.collisionView = new CollisionView(scene);
    this.terrainSystem = new TerrainSystem(scene);
    this.terrainSystem.waterLevelAtCell = (cx, cz) => this.waterLevelAtCell(cx, cz);
    this.bodyCache = null;
    this.decorShaping = false;
    this.decorStale = null;
    this.decorHidden = false;
    this.editorSaving = false;
    this.waterMark = null;
    this.creatureBreathAt = 0;
    this.revealSystem = new RevealSystem(scene);
    this.sightSystem = new SightSystem(scene);
    this.sightSystem.groundHeightAt = (x, z) => this.terrainSystem.heightAt(x, z, 0);
    this.revealSystem.rockHeightAt = (x, z) => this.rockHeightAt(x, z);
    this.waterSystem = new WaterSystem(scene);
    this.waterSystem.swampAt = (x, z) => this.swampAt(x, z);
    this.waterSystem.plantedCells = () => (this.mapLayout && this.mapLayout.waterPlants) || [];
    this.waveSpray = new WaveSpraySystem(scene);
    this.fishSystem = new FishSystem(scene);
    this.fishSystem.onSchoolsChanged = () => this.refreshReflectionExclusions();
    this.setupSmallAnimals(scene);
    this.creatureSystem = new CreatureSystem(scene);
    this.creatureSystem.sinceTick = () => this.simSystem.sinceTick;
    this.skySystem = new SkySystem(scene);
    this.decoSystem = new DecoSystem(scene);
    this.decoSystem.groundHeightAt = (x, z, level = 0) => this.terrainSystem.heightAt(x, z, level);
    this.decoSystem.deckAt = (x, z, storey) => this.buildingSystem.deckAt(x, z, storey);
    this.buildingSystem = new BuildingSystem(scene);
    this.buildingSystem.groundHeightAt = (x, z) => this.terrainSystem.heightAt(x, z, 0);
    this.buildingSystem.waterLevelAt = (x, z) => {
      const { cx, cz } = worldToCellCoords(x, z);
      return this.waterLevelAtCell(cx, cz);
    };
    this.buildingSystem.onMesh = (mesh) => this.addShadowCaster(mesh);
    this.ladderSystem = new LadderSystem(scene);
    this.ladderSystem.floorAt = (x, z, level) => (this.navigation.isWalkableAt(x, z, level) ? this.terrainSystem.walkHeightAt(x, z, level) : NaN);
    this.buildingSystem.doorShutLead = DOOR_SHUT_LEAD;
    this.buildingSystem.onDoorShut = (door) => this.playDoorShut(door);
    this.floraSystem = new FloraSystem(scene);
    this.floraSystem.floorKeyAt = (cx, cz) => this.terrainSystem.floorKeyAt(cx, cz);
    this.floraSystem.waterLevelAtCell = (cx, cz) => this.waterLevelAtCell(cx, cz);
    this.floraSystem.inlandWaterAt = (cx, cz) => Boolean(this.waterBodyAtCell(cx, cz));
    this.cliffVineSystem = new CliffVineSystem(scene);
    this.caveFrameSystem = new CaveFrameSystem(scene);
    this.cliffDressSystem = new CliffDressSystem(scene);
    this.caveDressSystem = new CliffDressSystem(scene);
    this.boulderDressSystem = new CliffDressSystem(scene);
    this.campfireSystem = new CampfireSystem(scene);
    this.stationSystem = new StationSystem(scene);
    this.signpostSystem = new SignpostSystem(scene);
    this.seatPieces = new Map();
    this.bedPieces = new Map();
    this.seatWanted = null;
    this.sleep = null;
    this.stationSystem.hasKey = key => this.inventorySystem.count(key) > 0;
    this.decoSystem.doorOpen = entry => this.stationSystem.doorOpen(entry);
    this.stationSystem.onDoorsChanged = () => this.decoSystem.refreshBlocked(this.decoSystem.layout || {});
    this.stationSystem.roomOf = (position) => this.buildingSystem.roomAt(position);
    this.stationSystem.lamplighterAt = (station) => this.lamplighterAt(station);
    this.stationSystem.roomBoxOf = (room) => this.buildingSystem.roomBox(room);
    this.lootSystem = new LootSystem(scene);
    this.bundleSystem = new BundleSystem(scene);
    this.bundleSystem.onMesh = (mesh) => this.addShadowCaster(mesh);
    this.bundleSystem.onMeshGone = (mesh) => this.removeShadowCaster(mesh);
    this.equipmentSystem = new EquipmentSystem();
    this.lootPickup = null;
    this.meal = null;
    this.decoHighlight = new DecoHighlightSystem(scene);
    this.decoHighlight.levelOf = () => this.gatherSystem.levelOf();
    this.decoHighlight.playerAt = () => (this.editor.active || this.film || this.intro || !this.playerSystem.root ? null : this.playerSystem.root.position);
    this.decoHighlight.covered = (entry) => this.coveredByFloor(entry);
    this.decoHighlight.pointable = (record) => this.pointerNearDeco(record.node, record.entry);
    this.decoHighlight.outlined = (record) => this.editor.active || !record.def.gather || this.gatherSystem.toolFits(record.def);
    this.decoHighlight.isEmptied = (entry) => {
      const box = this.lootSystem.ofEntry(entry);
      return Boolean(box) && this.lootSystem.isEmpty(box);
    };
    this.pickupSparkles = new PickupSparkleSystem(scene);
    this.plantSparkles = new PickupSparkleSystem(scene, { pool: 12, size: [0.1, 0.18], solid: true });
    this.dayNightSystem = new DayNightSystem(scene);
    this.daylightGrade = new DaylightGradeSystem();
    this.weatherSystem = new WeatherSystem();
    this.rainSystem = new RainSystem(scene);
    this.lightningSystem = new LightningSystem();
    this.sunShafts = new SunShaftSystem(scene);
    this.groundMist = new GroundMistSystem(scene);
    this.lighting = new LightingSystem(scene);
    this.fireLights = new FireLightSystem(scene);
    this.fireHalos = new FireHaloSystem(scene);
    this.simSystem = new SimSystem(scene);
    this.navigation = new NavigationSystem(scene);
    this.navigation.layoutOf = () => this.decoSystem.layout || this.terrainSystem.layout || null;
    this.navigation.connectorsOf = () => {
      const layout = this.navigation.layout() || {};
      return this.terrainSystem.movementConnectors || layout.connectors || [];
    };
    this.navigation.bridgeDeckAt = (x, z, level) => level === 0
      ? this.terrainSystem.bridgeDeckAt(x, z) : this.terrainSystem.caveBridgeDeckAt(x, z, level);
    this.navigation.waterDepthAt = (x, z) => (this.onBuildingDeck(x, z, 0) ? 0 : this.waterDepthAt(x, z));
    this.navigation.topAt = (cx, cz) => this.decoSystem.topAt(cx, cz);
    this.navigation.wallRiseAt = (x, z, radius, level) => this.terrainSystem.riseNear(x, z, radius, level, this.standHeightAt(x, z, level));
    this.navigation.cliffOverlapAt = (x, z, level, radius) => {
      if (this.onBuildingDeck(x, z, level)) return -Infinity;
      const overlap = this.terrainSystem.cliffOverlap(x, z, level);
      return level < 0 ? Math.max(overlap, this.caveDressSystem.caveOverlap(x, z, level, radius)) : overlap;
    };
    this.navigation.buildingGapAt = (x, z, feetY, level) => ((level || 0) === 0 ? this.buildingSystem.wallGapAt(x, z, feetY) : Infinity);
    this.navigation.objectGapAt = (x, z, radius, level, feetY, barriersOnly) => {
      const contact = this.decoSystem.nearestContact(x, z, radius, 0, level, feetY, barriersOnly);
      return Math.min(contact ? contact.gap : Infinity, this.ladderSystem.gapAt(x, z, level) - radius, this.campPileGap(x, z, level) - radius);
    };
    this.navigation.stepLimit = STEP_LIMIT;
    this.inputSystem = new InputSystem(scene, this);
    this.playerSystem = new PlayerSystem(scene);
    const fireSource = (source, on) => {
      if (on) {
        this.fireLights.add(source);
        this.fireHalos.add(source);
      } else {
        this.fireLights.remove(source);
        this.fireHalos.remove(source);
      }
    };
    this.campfireSystem.onLightSource = fireSource;
    this.stationSystem.onLightSource = fireSource;
    this.playerSystem.onLightSource = fireSource;
    this.creatureSystem.onLightSource = fireSource;
    this.fireLights.castersNear = (source) => this.fireCastersNear(source);
    this.placeLife = new PlaceLifeSystem(scene);
    this.fireflySpots = [];
    this.swampFlies = [];
    this.plantLights = new PlantLightSystem(scene);
    this.plantLights.onLightSource = (source, on) => (on ? this.fireLights.add(source) : this.fireLights.remove(source));
    this.playerStats = new PlayerStatsSystem();
    this.survival = new SurvivalSystem();
    this.waterDrips = new WaterDrips(scene);
    this.potionEffects = new PotionEffects(scene);
    this.caveDrips = new CaveDrips(scene, (dx, dz) => {
      const view = scene.activeCamera.getViewMatrix().m;
      this.audioSystem.playCaveDrip(Math.hypot(dx, dz), dx * view[0] + dz * view[8]);
    });
    this.caveSunlight = new CaveSunlight(scene);
    this.drink = null;
    this.playerAttackSystem = new PlayerAttackSystem();
    this.playerAttackSystem.footHeightOf = (creature) => this.creatureSystem.footY(creature);
    this.playerAttackSystem.candidates = () => this.attackCandidates();
    this.skills = new SkillSystem();
    this.playerSystem.skillLevel = (key) => this.skills.weaponLevel(key);
    this.playerSystem.holdingCombo = () => this.attackHeld && this.inputSystem.leftDown && this.playerAttackSystem.cooldown > 0;
    this.playerSystem.holdingBow = () => this.attackHeld && this.inputSystem.leftDown && Boolean(this.playerAttackSystem.pending?.blow.bowCharge);
    this.playerAttackSystem.skillOf = (key) => this.weaponSkill(key);
    this.playerAttackSystem.onHit = (creature, amount, crit, graze, absorbed, detail) => {
      this.playerSystem.strikeConnected = true;
      return this.damageCreature(creature, amount, crit, graze, absorbed, detail);
    };
    this.playerAttackSystem.onWhiff = () => this.audioSystem.play('miss');
    this.bleeding = new BleedSystem();
    this.bleeding.onTick = (creature, damage) => {
      this.bleedCreature(creature);
      this.spellDamage(creature, damage, 'piercing', { sound: null, quiet: true, tick: true, look: 'bleed' });
    };
    this.setupArchery();
    this.setupBolt();
    this.interaction = new InteractionSystem(scene);
    this.gatherSystem = new GatherSystem(scene);
    this.gatherSystem.decoSystem = this.decoSystem;
    this.gatherSystem.levelOf = () => (this.editor.active ? 0 : this.playerSystem.level);
    this.gatherSystem.covered = (entry) => this.coveredByFloor(entry);
    this.gatherSystem.pointable = (item) => this.pointerNearDeco(item.anchor, item.entry);
    this.gatherSystem.onTopple = () => this.audioSystem.play('fall');
    this.gatherSystem.onFell = (item) => this.finishFelling(item);
    this.fellingSystem = new FellingSystem(scene);
    this.harvestSystem = new HarvestSystem(scene);
    this.footprintSystem = new FootprintSystem(scene);
    this.sandBursts = new SandBurstSystem(scene);
    this.groundStrikes = new GroundStrikes(scene);
    this.audioSystem = new AudioSystem(scene);
    this.inventorySystem = new InventorySystem();
    this.recipeBook = new RecipeBookSystem();
    this.saveSystem = new SaveSystem(this);
    this.hud = new Hud();
    this.tooltipPanel = new TooltipPanel();
    this.creaturePanel = new CreaturePanel();
    this.creaturePanel.onClose = () => this.dismissCreaturePanel();
    this.pinnedCreature = null;
    this.combatFocus = null;
    this.mutedFocus = null;
    this.focusShown = false;
    this.focusSeenAt = 0;
    this.bestiary = new BestiarySystem();
    this.hotbar = new Hotbar();
    this.bagButton = new DockButton({ icon: PANEL_ICONS.bag, label: 'Postava a batoh', key: 'I', slot: 'bag' });
    this.bestiaryButton = new DockButton({ icon: PANEL_ICONS.bestiary, label: 'Bestiář', key: 'B', slot: 'bestiary' });
    this.journalButton = new DockButton({ icon: PANEL_ICONS.journal, label: 'Deník', key: 'J', slot: 'journal' });
    this.journalWindow = new JournalWindow();
    this.skillsButton = new DockButton({ icon: PANEL_ICONS.skills, label: 'Dovednosti', key: 'K', slot: 'skills' });
    this.quests = new QuestSystem();
    this.runes = new RuneSystem();
    this.runeCast = null;
    this.runeTrip = null;
    this.stationSystem.runeLit = (place) => this.runes.knows(place);
    this.quests.stateOf = (step, key) => this.questStepState(step, key);
    this.questSites = null;
    this.questSitesLayout = null;
    this.questGoalCache = null;
    this.questGoalDirty = true;
    this.questGoalLayout = null;
    this.readingWindow = new ReadingWindow();
    this.dialogues = new DialogueSystem();
    this.remarks = new RemarkSystem();
    this.dialogues.questStage = (key) => this.questStage(key);
    this.dialogues.questSlain = (key) => this.questSlain(key);
    this.dialogues.questCarried = (key) => this.questCarried(key);
    this.dialogues.hasItem = (itemKey) => this.hasOrWears(itemKey);
    this.dialogues.wearsItem = (itemKey) => this.equipmentSystem.slotOf(itemKey) !== null && this.equipmentSystem.get(this.equipmentSystem.slotOf(itemKey)) === itemKey;
    this.dialogues.onTakeItems = (items) => this.takeItems(items);
    this.dialogues.onBanter = (key) => this.startBanter(key);
    this.dialogues.onRecipes = (keys) => this.learnRecipes(keys);
    this.dialogues.questAt = (key) => {
      const step = this.quests.currentStep(key);
      return step ? step.target : null;
    };
    this.dialogues.onGive = (key) => this.handleQuestChanges(this.quests.give(key));
    this.dialogues.onReport = (key, report) => this.handleQuestChanges(this.quests.record('talk', key, 1, report === true ? null : report));
    this.dialogues.onGiveXp = (amount) => {
      this.log.add(`Zkušenosti navíc: +${amount}`, 'gain');
      this.gainXp(amount);
    };
    this.dialogues.onHandOver = (key) => this.handOver(key);
    this.dialogues.onGiveItems = (items) => this.receiveItems(Object.entries(items)
      .filter(([itemKey, amount]) => ITEM_TYPES[itemKey] && amount > 0)
      .map(([itemKey, amount]) => ({ itemKey, amount })));
    this.dialogues.teachOffers = (npc) => this.teachOffers(npc);
    this.dialogues.onTeach = (npc, skill) => this.teachSkill(npc, skill);
    this.wireStory();
    this.dialogueWindow = new DialogueWindow();
    this.talk = null;
    this.trade = new TradeSystem();
    this.tradeWindow = new TradeWindow();
    this.dawnClock = null;
    this.mapButton = new DockButton({ icon: PANEL_ICONS.map, label: 'Mapa', key: 'M', slot: 'map' });
    this.mapWindow = new MapWindow();
    this.compassBar = new CompassBar();
    this.questTracker = new QuestTracker();
    this.exploration = new ExplorationSystem();
    this.mapRevealedAt = null;
    this.mapFogVersion = -1;
    this.craftButton = new DockButton({ icon: PANEL_ICONS.craft, label: 'Výroba', key: 'V', slot: 'craft' });
    this.craftingWindow = new CraftingWindow();
    this.cookingWindow = new CraftingWindow({ id: 'hud-cooking', closeTitle: 'Zavřít', title: RECIPE_STATIONS.fire.title, verb: RECIPE_STATIONS.fire.verb });
    this.craftJob = null;
    this.craftPlaces = [];
    this.log = new LogPanel();
    this.toasts = new ToastNotices();
    this.chapterCard = new ChapterCard();
    this.chapterWaiting = null;
    this.characterPanel = new CharacterPanel();
    this.portraitSystem = new PortraitSystem(scene);
    this.portraitSystem.onLightOn = () => this.portraitLightOn();
    this.portraitSystem.onLightOff = () => this.portraitLightOff();
    this.portraitLight = null;
    this.lootWindow = new LootWindow();
    this.lootSource = null;
    this.stash = new InventorySystem({ slots: STASH_SLOTS, items: {} });
    this.stashWear = new DurabilitySystem();
    this.stashWindow = new StashWindow();
    this.stashSource = null;
    this.vitalsBar = new VitalsBar();
    this.effectsBar = new EffectsBar();
    this.timedEffects = [];
    this.loadStage = null;
    this.pinnedPush = false;
    this.stomachWait = 0;
    this.heartbeatWait = 0;
    this.beatsLeft = 0;
    this.playerWard = null;
    this.scrollRead = null;
    this.castGesture = null;
    this.fishing = new FishingSystem();
    this.fishingCast = null;
    this.fishingSpot = null;
    this.fishingPanel = new FishingPanel();
    this.lockpicking = new LockpickSystem();
    this.lockpickPanel = new LockpickPanel();
    this.picking = null;
    this.setupLockpick();
    this.spellOrigin = null;
    this.heldBolt = null;
    this.boltThrow = null;
    this.rearmAfterBolt = false;
    this.boltThrow = null;
    this.senseTargets = [];
    this.castFades = [];
    this.xpBar = new XpBar();
    this.actionSlots = new ActionSlots();
    this.hoverHint = new HoverHint();
    this.titleTips = new TitleTips();
    this.creatureHealthBar = new CreatureHealthBar();
    this.playerOverheadBars = new PlayerOverheadBars();
    this.speechBubble = new SpeechBubble();
    this.npcBubble = new SpeechBubble();
    this.modelTags = new ModelTags();
    this.floatingNumbers = new FloatingNumbers();
    this.walkStepLimit = STEP_LIMIT;
    this.editor = new MapEditor(this);
    this.optionsPanel = new OptionsPanel();
    this.busyNotice = new BusyNotice();
    this.pauseScreen = new PauseScreen();
    this.deathScreen = new DeathScreen();
    this.sleepScreen = new SleepScreen();
    this.sleepWindow = new SleepWindow();
    this.sleepWindow.onToggle = (open) => this.holdGame(open);
    this.runeWindow = new RuneWindow();
    this.runeWindow.onToggle = (open) => this.holdGame(open);
    this.runeVeil = new RuneVeil();
    this.dialog = new Dialog();
    this.dialog.onConfirmed = () => this.audioSystem.play('confirm');
    this.paused = false;
    this.quietPause = false;
    this.dying = false;
    this.intro = null;
    this.holdSkip = new HoldSkip();
    this.film = null;
    this.deathTimer = 0;
    this.deathShown = false;
    this.loader = new LoadingScreen();
    this.loader.onHiddenCallback = () => this.onLoadingHidden();
    this.isLoading = true;
    this.sparseDrawnAt = 0;
    this.loaded = false;
    this.saveHintAfterLoad = null;
    this.autosaveTimer = 0;
    this.menuBackdrop = new MenuBackdrop();
    this.mainMenu = new MainMenu();
    this.saveSlots = new SaveSlotsWindow();
    this.storyTestWindow = new StoryTestWindow();
    this.storyTest = { active: false, speed: 1 };
    this.menuKeyHandler = null;
    this.gameStarted = false;
    this.pendingLoadSlot = null;
    this.reloadingSave = false;
    this.warmedItems = new Set();
    this.warmQueue = [];
    this.warmRunning = null;
    this.defaultMaxFPS = undefined;
    this.options = mergeSavedOptions(readJSON(OPTIONS_STORAGE_KEY));
    this.renderScale = 1;
    this.autoScale = 1;
    this.autoWindowStart = 0;
    this.autoWindowFrames = 0;
    this.shadowClock = 0;
    this.camera = null;
    this.fxaa = null;
    this.heldItemSystem = new HeldItemSystem();
    this.durability = new DurabilitySystem();
    this.heldItemSystem.onChange = () => this.onHeldItemChange();
    this.heldItemSystem.onBarChange = (bar) => {
      this.hotbar.setSlots(bar);
      this.characterPanel.setBar(bar);
      for (const key of bar) if (key) this.playerSystem.prefetchTool(key);
    };
    this.playerSystem.onStep = (x, z, sprint) => this.onPlayerStep(x, z, sprint);
    this.playerSystem.onFootPlant = (x, z, facing, side) => {
      if (this.playerSystem.level !== 0) return;
      if (this.playerSystem.turning()) this.stepSplash(x, z, 1);
      this.spawnFootprint(x, z, facing, 1, 'human', side === 'left');
    };
    this.creatureSystem.onFootPlant = (creature, x, z, mirror) => this.onCreatureFoot(creature, x, z, mirror);
    this.creatureSystem.onDig = (creature) => this.onCreatureDig(creature);
    this.creatureSystem.onImpact = (creature, impact) => this.onCreatureImpact(creature, impact);
    this.playerStats.onChange = (health, maxHealth) => this.vitalsBar.setHealth(health, maxHealth);
    this.playerStats.onStamina = (stamina, maxStamina) => this.vitalsBar.setStamina(stamina, maxStamina);
    this.playerStats.onExhausted = () => this.audioSystem.play('outOfBreath');
    this.playerStats.onProgress = () => this.refreshProgress();
    this.survival.onNeeds = (hunger, thirst, max) => this.vitalsBar.setNeeds(hunger, thirst, max, this.survival.hungerTop);
    this.survival.onEffects = () => this.applyEffects();
    this.playerSystem.onDrinkSip = () => this.sipWater();
    this.playerSystem.onDrinkScoop = () => this.splashDrink();
    this.playerSystem.onBottleDip = () => this.splashDrink();
    this.playerSystem.onBottleFull = () => this.fillBottles();
    this.unlockAudio = () => {
      this.audioSystem.unlock();
      this.audioSystem.startAmbient();
    };
    window.addEventListener('pointerdown', this.unlockAudio);
    window.addEventListener('keydown', this.unlockAudio, { once: true });
    this.hoverCell = null;
    this.wallFaces = [];
    this.mapLayout = null;
    this.clockText = '';
    this.impactTimer = 0;
    this.waterSoundClock = 0;
    this.creaturePickAt = 0;
    this.targetCursor = null;
    this.creatureTooltipOn = false;
    this.creatureLayoutKey = null;
  }

  start() {
    this.wireSaveSlots();
    const slot = this.saveSystem.consumeLoadOnStart();
    if (slot) this.beginGame(slot);
    else this.showMainMenu();
  }

  beginGame(slot) {
    if (this.gameStarted) return;
    this.gameStarted = true;
    this.s.blockMaterialDirtyMechanism = true;
    this.pendingLoadSlot = slot || null;
    this.loader.useBackdrop(this.menuBackdrop);
    const urls = collectStartupUrls(this.heldItemSystem.key);
    this.loader.plan(urls.length);
    this.closeMainMenu();
    this.startPreload(urls);
  }

  async startPreload(urls) {
    const creatureModels = new Set(CREATURE_MODEL_URLS);
    const playerAssets = new Set(PLAYER_ASSET_URLS);
    const result = await this.loader.runAssets(urls, (url) => {
      if (playerAssets.has(url)) return loadImported(this.s, url);
      if (creatureModels.has(url)) return loadContainer(this.s, url);
      return preloadModel(this.s, url);
    });
    this.loader.endAssets();
    if (result.failed) {
      console.warn(`[start] Nenačteno ${result.failed} modelů — hra pokračuje bez nich.`);
    }
    this.startWorld();
  }

  async startWorld() {
    this.audioSystem.load();
    this.refreshAmbient();
    this.campfireSystem.onIgniteStart = (item) => this.playerSystem.igniteAt(item.x, item.z);
    this.campfireSystem.igniteBusy = () => this.playerSystem.igniteImpactAt > 0;
    this.campfireSystem.onIgnite = (fuelKey) => this.campfireLit(fuelKey);
    this.campfireSystem.onBurnOut = (item, cause) => this.campfireBurnedOut(item, cause);
    this.campfireSystem.onHiss = (item) => this.campfireHissed(item);
    this.campfireSystem.shelterAt = (item) => this.buildingSystem.shelterAt(item);
    this.stationSystem.shelterAt = (station) => this.buildingSystem.shelterAt(station);
    this.camera = this.cameraSystem.create();
    this.setupLighting();
    this.cameraSystem.setMaxZoom(PLAYER_ZOOM_MAX);
    this.daylightGrade.create(this.camera, this.dayNightSystem.config?.grade);
    this.fxaa = new FxaaPostProcess('fxaa', 1.0, this.camera);
    this.skySystem.create();
    this.skySystem.setDayness(this.waterDayness(), this.dayNightSystem.sunLight);
    this.loader.beginMap();
    const mapFile = await this.loadMapFile();
    this.loader.endMap();
    this.buildMapLayout(mapFile);
    await this.setupTerrain();
    if (takeModelError()) console.warn('[start] Některé modely se nepodařilo načíst — hra pokračuje bez nich.');
    const stages = describeWorld(this.mapFile || {});
    this.loader.beginWorld(stages.length);
    this.wireDecoReady();
    this.decoHighlight.clear();
    const map = getMap(this.mapKey);
    if (stages.length) {
      this.decoSystem.beginStages(this.mapFile, map.colors);
      this.decoSystem.buildPath();
    } else {
      this.decoSystem.create(this.mapFile, map.colors);
    }
    this.buildBuildings();
    this.setupDecorations();
    this.setupSimulation();
    this.setupHud();
    this.setupOptions();
    this.setupInput();
    this.setupPauseScreen();
    this.registerHudEvents();
    this.loader.logPhase('Stavby, simulace a rozhraní');

    this.s.onBeforeRenderObservable.add(() => {
      const dt = Math.min(this.engine.getDeltaTime() / 1000, MAX_STEP_SECONDS);
      advanceWind(dt, this.weatherSystem.mix().wind);
      const pools = this.terrainSystem.cavePools.get(this.playerSystem.level);
      const position = this.editor.active || this.isLoading ? null : this.playerSystem.root?.position;
      const { sunOpening, sunFrame, amount } = this.revealSystem.state;
      const atEntrance = this.terrainSystem.coastalDoor?.level === this.playerSystem.level;
      this.caveSunlight.update(this.paused ? 0 : dt, this.playerSystem.level < 0 ? position : null, sunOpening, sunFrame,
        atEntrance ? this.dayNightSystem.sunLight : null, this.weatherSystem.mix(), amount, this.playerSystem.torchFire);
      if (pools || this.caveDrips.activePools) {
        this.audioSystem.nearbyDrips = this.caveDrips.update(this.paused ? 0 : dt, position, pools,
          this.caveDressSystem.dripTips, this.playerSystem.groundHeightAt);
      }
      const particleLevel = this.viewLevel();
      const floorChanged = this.particleLevel !== particleLevel;
      if (floorChanged) {
        this.particleLevel = particleLevel;
        this.plantSparkles.clear(true);
        this.pickupSparkles.clear(true);
      }
      this.updateEditorSaving();
      const view = this.viewCircle();
      if (!this.isLoading) this.decoSystem.updateView(view);
      this.shadowClock += dt;
      if (floorChanged || this.shadowClock >= SHADOW_REACH_STEP) {
        this.restDistantParticles(this.shadowClock, particleLevel);
        this.shadowClock = 0;
        this.refreshShadowReach();
        this.cliffVineSystem.updateView(view);
        this.cliffDressSystem.updateView(view);
        this.caveDressSystem.updateView(view);
        this.boulderDressSystem.updateView(view);
        if (!this.isLoading) this.decoSystem.updateTreeDetail(this.editor.active);
        this.plantLights.update([...this.decoSystem.activeAnchors('lights'), ...this.buildingSystem.furnitureLights], this.waterDayness(), particleLevel);
        this.plantSparkles.update([...this.namedChestCues(), ...this.plantLights.cues]);
        if (this.loaded) this.refreshCreatureSight();
      }
      this.showParticlesOnLevel(particleLevel);
      this.updatePotionLook(dt);
      this.refreshCreatureHealthBars();
      this.refreshPlayerOverheadBars();
      this.refreshSpeechBubble();
      this.refreshNpcBubble();
      this.refreshModelTags();
      this.refreshPinnedCreature();
      this.refreshMouseHint();
      this.updateMapHud();
      this.updateQuestSigns(dt);
      const portraitView = this.characterPanel.open ? this.playerSystem.portraitView() : null;
      this.portraitSystem.update(this.playerSystem.root, this.playerSystem.anims.idle, this.playerSystem.handSlot, portraitView);
      this.updateReveal(dt);
      this.updateBridgeOutline();
      this.updateLadderOutline();
      this.updateBuildingInside(dt);
      this.updateDaylightGrade(dt);
      const fireFocus = this.fireFocus();
      this.plantLights.flickerFlames(dt);
      this.placeLife.update(dt, fireFocus);
      this.buildingSystem.updateSwings(fireFocus, this.placeLife.time, this.weatherSystem.mix().wind);
      this.fireLights.update(dt, fireFocus);
      this.fireHalos.update(fireFocus, this.camera);
      this.fireHalos.updateFireflies(fireFocus, this.fireflySpots, this.waterSystem.time, Math.max(0, 1 - this.waterDayness() * 2));
      this.setDecorShaping(this.editor.shapesTerrain());
      if (this.paused || this.decorShaping) {
        if (this.editor.active) {
          this.pickupSparkles.clear();
          this.updatePlantContacts(dt);
          this.clearSpellVisuals();
          this.updateEditorCamera(dt);
          this.waterSystem.update(dt);
          this.updateWaveSpray();
          this.decoSystem.updateWind();
          this.updateRain(dt);
          this.updateWaterCaustics();
          this.editor.updateHeightLabels();
        }
        this.refreshClock();
        return;
      }
      if (!this.isLoading) this.simSystem.update(dt);
      this.updateSleep(dt);
      this.updateRuneTrip(dt);
      if (!this.simSystem.halted) {
        this.dayNightSystem.update(dt * this.simSystem.speed);
        this.updateWeather(dt * this.simSystem.speed);
      }
      this.refreshAmbient(dt);
      this.updateCanopyShade(dt);
      this.updateRain(dt);
      this.decoHighlight.update(dt);
      this.bundleSystem.update(dt, this.editor.active || !this.playerSystem.root ? null : this.playerSystem.root.position, this.playerSystem.level);
      this.decoSystem.updateWind();
      if (this.isLoading) {
        this.audioSystem.update(dt);
        this.refreshClock();
        return;
      }
      this.followPointer();
      this.hoverHint.follow(this.s.pointerX, this.s.pointerY);
      this.playerSystem.update(dt);
      this.updateIntro(dt);
      this.updateDeath(dt);
      if (!this.editorSaving && !this.sleep && !this.runeTrip) this.creatureSystem.update(this.simSystem.halted ? dt : dt * this.simSystem.speed);
      this.updatePlantContacts(dt);
      this.updateAnglers(this.simSystem.halted ? 0 : dt * this.simSystem.speed);
      this.updateCampLife(this.simSystem.halted ? 0 : dt * this.simSystem.speed);
      this.footprintSystem.update(dt, 0.12 + 0.88 * this.waterDayness());
      this.sandBursts.update(dt);
      this.groundStrikes.update(dt);
      this.updateGathering(dt);
      this.updateLockpick(dt);
      this.updateMeal(dt);
      this.updateTimedEffects();
      this.titleTips.refresh();
      this.updateScrollRead(dt);
      this.updateRuneCast(dt);
      this.updatePlayerWard(dt);
      this.updateSpellLight(dt);
      this.updateNightGlow(dt);
      this.updateSpellSense(dt);
      this.updateBolt(dt);
      this.updateDrink();
      this.updateFishing(dt);
      this.updatePlayerAttack(dt);
      const root = this.playerSystem.root;
      this.campfireSystem.update(dt, root, this.playerSystem.level);
      this.campfireSystem.burn(this.simSystem.halted ? 0 : dt * this.simSystem.speed, this.weatherSystem.mix().rain);
      this.updateTorch(this.simSystem.halted ? 0 : dt * this.simSystem.speed);
      this.updateItemWear();
      this.stationSystem.setRain(this.weatherSystem.mix().rain);
      this.updateCrafting(this.simSystem.halted ? 0 : dt * this.simSystem.speed);
      this.lootSystem.update(dt);
      this.buildingSystem.updateInteractive(dt);
      this.signpostSystem.update(dt);
      this.stationSystem.update(dt, this.buildingSystem.doorsMoving());      this.waterSystem.update(dt);
      this.updateWaveSpray();
      if (!this.editorSaving) {
        this.fishSystem.update(dt);
        this.updateSmallAnimals(dt);
      }
      this.updateWaterCaustics();
      this.updateFireSound();
      this.updateWaterSound(dt);
      this.updatePlaceSound(dt);
      if (root) {
        if (this.editor.active) this.updateEditorCamera(dt);
        else if (!this.updateFilmFlight(dt)) this.cameraSystem.follow(root.position.x, root.position.z, root.position.y, dt);
      }
      if (this.editor.active) {
        this.editor.updateHeightLabels();
        this.editor.followCreatureMarks(dt);
      }
      this.autoTune(dt);
      this.updateAutosave(dt);
      this.audioSystem.update(dt);
      this.playerSystem.updateFire();
      this.refreshClock();
    });

    this.engine.runRenderLoop(() => {
      if (this.shouldDrawFrame()) this.s.render();
    });
    this.hotbar.setSelected(this.activeBarKey());
    this.refreshInventory();
    await this.prepareGame(stages);
  }

  shouldDrawFrame() {
    const building = (this.isLoading && !this.loader.allDone) || this.rebuildRunning || this.editorWarming;
    if (!building) return true;
    const now = performance.now();
    if (now - this.sparseDrawnAt < SPARSE_DRAW_MS) return false;
    this.sparseDrawnAt = now;
    return true;
  }

  async prepareGame(stages) {
    await this.buildWorld(stages);
    this.refreshShadowCasters();
    this.saveSystem.dropLegacy();
    this.setupSave();
    if (this.pendingLoadSlot) this.loadSaveState(this.pendingLoadSlot);
    this.loader.beginFloat(`${loadingLine('player')}…`, 0.1);
    await this.setupPlayer();
    this.loader.beginFloat(`${loadingLine('creatures')}…`, 0.8);
    await this.warmOwnedItems();
    await this.setupCreatures();
    this.loader.beginFloat(`${loadingLine('grass')}…`, 0.95);
    await this.announceStage();
    this.grassModelList = await this.loadGrassModels();
    this.floraSystem.create(this.decoSystem, this.options.grass, () => this.viewCircle(), this.grassModelList, this.grassLook());
    this.sowAnchoredGrass();
    this.floraSystem.updateView(this.viewCircle());
    this.refreshReflectionExclusions();
    this.loader.beginFloat(`${loadingLine('shadows')}…`, 1);
    await this.announceStage();
    this.refreshShadowCasters();
    this.s.blockMaterialDirtyMechanism = false;
    this.loader.endFloat(`${loadingLine('finish')}…`);
    await this.announceStage();
    await this.waitForWorld();
    this.s.loaded = true;
  }

  onLoadingHidden() {
    if (!this.isLoading) return;
    this.isLoading = false;
    this.loaded = true;
    this.s.loaded = true;
    this.s.paused = false;
    this.audioSystem.setMusicSet('game');
    this.toasts.release();
    this.syncHeldHatches();
    this.settleQuests();
    if (this.saveHintAfterLoad) {
      const notice = this.saveHintAfterLoad;
      this.saveHintAfterLoad = null;
      this.dialog.tell(notice);
    }
    this.syncFelling();
    this.syncHarvest();
    this.gatherSystem.setPlayer(this.playerSystem);
    this.gatherSystem.setTool(this.harvestTool());
    this.gatherSystem.update(0);
    const kinds = {};
    for (const item of this.gatherSystem.entries) kinds[item.def.kind] = (kinds[item.def.kind] || 0) + 1;
    console.info(`[gather] připraveno ${this.gatherSystem.entries.length} sběratelných věcí: ${JSON.stringify(kinds)}`);
    this.playerSystem.bindKeys();
    this.simSystem.resetAccumulator();
    this.refreshAmbient();
    this.refreshClock();
    this.audioSystem.setMasterVolume(this.options.sfxVolume / 100);
    this.audioSystem.setAmbientVolume(this.options.ambientVolume / 100);
    this.audioSystem.setMusicVolume(this.options.musicVolume / 100);
    this.warmIslandWhilePlaying();
  }

  viewLevel() {
    if (!this.editor.active) return this.playerSystem.level;
    return this.editor.mode.undergroundView ? this.editor.mode.floorLevel : 0;
  }

  listener() {
    const root = this.playerSystem.root;
    if (root && !this.editor.active) return { x: root.position.x, y: root.position.y, z: root.position.z, level: this.playerSystem.level };
    const center = this.cameraSystem.viewCenter();
    return { x: center.x, y: Number.isFinite(center.y) ? center.y : null, z: center.z, level: this.viewLevel() };
  }

  updateFireSound() {
    const ear = this.listener();
    const burning = this.campfireSystem.nearestBurning(ear.x, ear.z, ear.level);
    this.audioSystem.setFire('campfire', burning !== null, burning ? burning.distance : Infinity);
    let torch = this.stationSystem.nearestFire(ear.x, ear.z, ear.level);
    const hand = this.playerSystem.torchFire;
    const root = this.playerSystem.root;
    if (hand && hand.visible && root && this.playerSystem.level === ear.level) {
      torch = Math.min(torch, Math.hypot(root.position.x - ear.x, root.position.z - ear.z));
    }
    this.audioSystem.setFire('torch', Number.isFinite(torch), torch);
    this.audioSystem.setFire('spellBall', Boolean(this.heldBolt && getSpell(this.heldBolt.spellKey).sounds.hold === 'spellBall'), 0);
  }

  updateWaterSound(dt) {
    this.waterSoundClock += dt;
    if (this.waterSoundClock < WATER_SOUND_SECONDS) return;
    this.waterSoundClock = 0;
    const ear = this.soundEntrance || this.listener();
    this.audioSystem.setWaterDistances(this.waterSystem.waterDistancesAt(ear.x, ear.z, ear.y));
  }

  updateWaterCaustics() {
    const water = this.waterSystem;
    const sun = this.dayNightSystem ? this.dayNightSystem.sunLight : null;
    const level = water && Number.isFinite(water.level) && !water.hidden ? water.surfaceY : null;
    const wetLevel = water && Number.isFinite(water.level) ? water.level : null;
    this.terrainSystem.updateWetLevel(wetLevel);
    const bodiesShown = water && !water.hidden && water.bodies.length > 0;
    if (!water || !sun || (level === null && !bodiesShown)) {
      this.terrainSystem.updateCaustics(0, null, null, 0, 0);
      return;
    }
    const strength = sun.intensity * this.waterDayness() * 0.2;
    this.terrainSystem.updateCaustics(water.time % WAVE_TIME_WRAP, level, sun.diffuse, strength, water.maxDepth);
  }

  cancelCampfireIgnite() {
    if (!this.campfireSystem.cancel()) return;
    this.playerSystem.cancelIgnite();
  }

  setPointerCursorState() {
    if (this.editor.active) {
      this.gameCursor.setState('default');
      return;
    }
    const pointer = this.inputSystem.lastCell;
    const entry = pointer ? this.gatherSystem.itemAtCell(pointer.cx, pointer.cz, pointer.point) : null;
    const tool = this.harvestTool();
    if (!entry || entry.def.byHand || !tool || !tool.harvest || !tool.harvest.kinds.includes(entry.def.kind)) {
      this.gameCursor.setState(this.targetCursor || 'default');
      return;
    }
    this.gameCursor.setState(entry.def.kind === 'rock' ? 'mine' : 'chop');
  }

  cursorForTarget(target) {
    if (!target) return null;
    if (target.id === 'gather') return target.ref.def.byHand ? 'grab' : null;
    return TARGET_CURSORS[target.id] || null;
  }

  followPointer() {
    const now = performance.now();
    const moved = this.inputSystem.takeMoved();
    if (this.intro || !this.inputSystem.pointerInside()) {
      this.pointerAction = null;
      this.decoHighlight.setHover(null);
      this.creatureSystem.clearHover();
      this.clearSmallAnimalHover();
      this.creatureTooltipOn = false;
      this.tooltipPanel.hide();
      this.setHoverHint(null);
      this.gameCursor.setState('default');
      return;
    }
    if (moved || now - this.creaturePickAt > 250) {
      this.creaturePickAt = now;
      this.targetCursor = null;
      const mesh = this.creatureSystem.visibleMeshAt(this.s.pointerX, this.s.pointerY);
      const npc = this.editor.active ? null : this.creatureSystem.npcAt(mesh);
      if (npc) {
        this.hoverNpc(npc);
        return;
      }
      const creature = this.pointedCreature(mesh);
      if (creature) {
        this.pointerAction = { kind: 'creature' };
        this.decoHighlight.setHover(null);
        this.clearSmallAnimalHover();
        this.showCreatureTooltip(creature);
        this.setHoverHint({ inReach: true, detail: this.hitChanceText(creature) });
        this.gameCursor.setState(this.editor.active ? 'default' : 'attack');
        return;
      }
      const corpse = this.creatureSystem.corpseAt(mesh);
      if (corpse) {
        this.pointerAction = { kind: 'corpse', left: 'Prohledat tělo' };
        this.decoHighlight.setHover(null);
        this.clearSmallAnimalHover();
        this.showCorpseTooltip(corpse);
        this.setHoverHint(null);
        this.gameCursor.setState('default');
        return;
      }
      const animal = this.smallAnimalAt(this.s.pointerX, this.s.pointerY);
      if (animal) {
        this.pointerAction = null;
        this.decoHighlight.setHover(null);
        this.creatureTooltipOn = true;
        this.tooltipPanel.show(animal.displayName, animal.description);
        this.setHoverHint(null);
        this.gameCursor.setState('default');
        return;
      }
      this.hideCreatureTooltip();
      const pointed = this.inputSystem.cellAtPointer();
      const target = this.editor.active ? this.inspectTarget(pointed) : this.hintTarget(pointed);
      this.targetCursor = this.cursorForTarget(target);
      this.setPointerCursorState();
      this.pointerAction = target && target.inReach ? { kind: 'target', id: target.id, ref: target.ref, left: leftAction(target.detail) } : null;
      this.setHoverHint(target || this.missingToolHint(pointed) || this.rodHint(pointed));
    }
    if (!moved) return;
    const pointer = this.inputSystem.lastCell;
    if (pointer && this.decoHighlight.hasEntry(pointer.cx, pointer.cz)) {
      this.hoverDeco(pointer);
      this.setPointerCursorState();
      return;
    }
    this.hoverDeco(this.pointedCell(this.inputSystem.cellAtPointer()));
    this.setPointerCursorState();
  }

  hintTarget(cell) {
    if (this.playerSystem.fishing()) return null;
    for (const id of ['bundle', 'gather', 'loot', 'caveBridge', 'signpost', 'ladder', 'door', 'station', 'seat', 'bed', 'campfire', 'fish', 'drink']) {
      const target = this.interaction.targetOf(id, { cell });
      if (target) return target;
    }
    return null;
  }

  refreshMouseHint() {
    if (!this.loaded || this.editor.active || this.dying || this.paused) {
      this.tooltipPanel.setMouse(null);
      this.actionSlots.set(null);
      return;
    }
    const action = this.pointerAction || null;
    const stance = this.playerSystem.weaponDrawn;
    const pin = action && action.kind === 'creature' ? { text: 'Připnout tvora' } : null;
    const attack = this.playerAttackSystem;
    const weapon = this.equippedWeapon();
    const ammo = this.hasAmmo();
    const blow = () => {
      const move = stance ? attack.primary : null;
      if (!move) return { off: stance };
      return { cost: move.cost, off: !ammo || !this.playerStats.canSpend(move.cost) };
    };
    const spell = this.heldBolt && getSpell(this.heldBolt.spellKey);
    const main = spell ? { spellImage: spell.image, label: spell.label, drawn: true, cost: this.heldBolt.energy, off: !this.playerStats.canSpend(this.heldBolt.energy) }
      : weapon ? { item: weapon.tool.item, label: weapon.tool.displayName, drawn: stance, ...blow() }
      : stance ? { fist: true, label: 'Pěst', drawn: true, ...blow() } : null;
    const held = this.heldItemSystem.tool();
    const shield = this.equipmentSystem.get('offhand');
    const supply = weapon?.tool.bow ? weapon.tool.bow.ammo : weapon?.tool.item === ROD.item ? ROD.bait : null;
    const supplyLeft = supply ? this.inventorySystem.count(supply) : 0;
    const supplySlot = supply ? { item: supply, label: ITEM_TYPES[supply].displayName, count: supplyLeft, off: supplyLeft === 0 } : null;
    const off = supplySlot && stance ? supplySlot
      : this.offHandBlocked(weapon) ? { item: weapon.tool.item, label: 'Obě ruce', locked: true }
        : held?.offHand ? { item: held.item, label: held.displayName }
          : shield ? { item: shield, label: ITEM_TYPES[shield].displayName } : supplySlot;
    this.actionSlots.set({ main, off });
    const ticking = stance && !spell;
    this.actionSlots.setCooldown(ticking ? attack.cooldownShare() : 0, ticking ? attack.cooldownLeft() : 0);
    if (spell) {
      this.tooltipPanel.setMouse({ left: { text: 'Seslat kouzlo', off: main.off }, middle: pin, keys: [['Esc', 'nebo pravé tlačítko zruší']] });
      return;
    }
    if (stance) {
      const charge = attack.primary.bowCharge;
      const bonus = attack.bowChargeBonus();
      const left = charge ? { text: bonus ? `Pusť pro výstřel · +${bonus} %` : 'Podrž pro silnější výstřel', off: !ammo } : null;
      this.tooltipPanel.setMouse({ left, middle: pin, keys: [['Mezerník', 'úskok'], ['X', 'zandat']] });
      return;
    }
    this.tooltipPanel.setMouse(pin ? { middle: pin } : null);
  }

  setHoverHint(target) {
    const live = target && (!this.editor.active || target.inspect);
    this.buildingSystem.setHover(live && ['door', 'bed'].includes(target.id) ? target.ref : null);
    this.stationSystem.setHover(live && target.id === 'station' ? target.ref : null);
    this.signpostSystem.setHover(live && target.id === 'signpost' ? target.ref : null);
    this.bundleSystem.setHover(live && target.id === 'bundle' ? target.ref : null);
    if (!live || !target.inReach || this.dying || this.sleep || this.runeTrip || this.picking) {
      this.hoverHint.hide();
      return;
    }
    this.hoverHint.show(target.detail, !target.note);
    this.hoverHint.follow(this.s.pointerX, this.s.pointerY);
  }

  showCreatureTooltip(creature) {
    if (!creature) return;
    this.creatureTooltipOn = true;
    const total = creature.tier && Number.isFinite(creature.tier.health) ? Math.round(creature.tier.health) : null;
    const left = Number.isFinite(creature.health) ? Math.max(0, Math.round(creature.health)) : null;
    const detail = total !== null && left !== null ? `Zdraví ${left} / ${total}` : '';
    const quest = this.foeWanted(creature) ? `Úkol: ${questFoe(creature.quest).title}` : '';
    this.tooltipPanel.show(`${creature.type.label} (${creature.tier.label})`, [quest, detail].filter(Boolean).join(' · '), Boolean(quest), this.creatureAbilities(creature.type, creature.tier));
  }

  hideCreatureTooltip() {
    if (!this.creatureTooltipOn) return;
    this.creatureTooltipOn = false;
    this.refreshHoverTooltip(this.inputSystem.lastCell);
  }

  showCorpseTooltip(corpse) {
    if (!corpse) return;
    this.creatureTooltipOn = true;
    this.tooltipPanel.show(`${corpse.type.label} (mrtvá)`, 'Prohledat tělo');
  }

  handleLeftDown() {
    if (!this.loaded || this.editor.active) return;
    if (this.intro) return;
    if (this.playerSystem.lying || this.playerSystem.climb || this.dying || this.sleep || this.runeTrip) return;
    if (this.campfireSystem.pending) {
      this.cancelCampfireIgnite();
      return;
    }
    if (this.fishingClick()) return;
    const target = this.interactionTarget();
    if (this.playerSystem.seat) {
      if (target && target.id === 'npc' && target.inReach) this.interaction.act(target);
      else if (target) this.playerSystem.standUp();
      return;
    }
    if (this.heldBolt && (!target || target.id === 'creature' || !target.inReach)) {
      this.throwBolt(target && target.id === 'creature' ? target.ref : null);
      return;
    }
    if (this.playerSystem.weaponDrawn && (!target || target.id === 'creature')) {
      this.attackToward(target ? target.ref : null);
      return;
    }
    if (!target) return;
    if (!target.inReach) {
      this.audioSystem.play('denied');
      return;
    }
    this.interaction.act(target);
  }

  interactionTarget() {
    return this.interaction.targetAt({
      cell: this.inputSystem.cellAtPointer(),
      creatureMesh: this.creatureSystem.visibleMeshAt(this.s.pointerX, this.s.pointerY),
    });
  }

  bridgeInReach(bank, range = 3) {
    const player = this.playerSystem;
    if (!player.root || player.level !== bank.level || this.terrainSystem.caveBridgeRepaired) return false;
    const { x, z } = player.root.position;
    return Math.hypot(x - bank.cx * CELL_SIZE, z - bank.cz * CELL_SIZE) <= range;
  }

  updateBridgeOutline() {
    const bridge = this.terrainSystem.caveBridge;
    if (!bridge || this.terrainSystem.caveBridgeRepaired) return;
    const enabled = this.loaded && this.options.highlights && !this.film && !this.editor.active && !this.dying;
    bridge.banks.forEach((bank, i) => {
      const mesh = bridge.broken[i];
      const visible = enabled && this.bridgeInReach(bank, 7) && this.cellInSight(bank);
      if (mesh.renderOutline !== visible) mesh.renderOutline = visible;
      if (!visible) return;
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.001 * OUTLINE_PULSE_SPEED);
      mesh.outlineColor = OUTLINE_GOLD;
      mesh.outlineWidth = USE_OUTLINE * (this.pointerAction?.id === 'caveBridge' ? 1.5 : 0.75) + OUTLINE_PULSE * pulse;
    });
  }

  registerInteractions() {
    this.registerSigns();
    this.interaction.register('caveBridge', {
      priority: 45,
      pick: ({ cell }) => {
        const bridge = this.terrainSystem.caveBridge;
        if (!bridge || this.terrainSystem.caveBridgeRepaired || this.playerSystem.level !== bridge.plan.level) return null;
        let bank = bridge.banks.find(b => b.cx === cell?.cx && b.cz === cell?.cz);
        if (!bank) {
          const hit = this.s.pick(this.s.pointerX, this.s.pointerY, mesh => bridge.broken.includes(mesh));
          if (!hit?.hit) return null;
          bank = bridge.banks[bridge.broken.indexOf(hit.pickedMesh)];
        }
        return { ref: bank, detail: 'Prohlédnout lávku', inReach: this.bridgeInReach(bank) && this.cellInSight(bank) };
      },
      act: ({ ref }) => this.inspectBridge(ref),
    });
    this.interaction.register('npc', {
      priority: 110,
      pick: ({ creatureMesh }) => {
        const npc = this.creatureSystem.npcAt(creatureMesh);
        if (!npc) return null;
        return { ref: npc, detail: this.npcHint(npc), inReach: this.npcInReach(npc) };
      },
      act: (target) => this.talkTo(target.ref),
    });
    this.interaction.register('creature', {
      priority: 100,
      pick: ({ creatureMesh }) => {
        const creature = this.pointedCreature(creatureMesh);
        if (!creature) return null;
        return {
          ref: creature,
          inReach: this.playerAttackSystem.canHit(creature, this.playerSystem),
        };
      },
      act: (target) => this.attackToward(target.ref),
    });
    this.interaction.register('corpse', {
      priority: 90,
      pick: ({ creatureMesh }) => {
        const corpse = this.creatureSystem.corpseAt(creatureMesh);
        if (!corpse) return null;
        return { ref: corpse, inReach: this.inHandReach(corpse) };
      },
      act: (target) => this.lootCorpse(target.ref),
    });
    this.interaction.register('gather', {
      priority: 50,
      pick: ({ cell }) => {
        const item = cell ? this.gatherSystem.itemAtCell(cell.cx, cell.cz, cell.point) : null;
        if (!item) return null;
        return {
          ref: item,
          detail: this.describeGatherTarget(item),
          inReach: this.inHandReach(item),
        };
      },
      act: (target) => this.strikeGather(target.ref),
    });
    this.interaction.register('campfire', {
      priority: 40,
      pick: ({ cell }) => {
        if (!cell) return null;
        const onCell = (fire) => fire && fire.cx === cell.cx && fire.cz === cell.cz;
        const burning = this.campfireSystem.burning;
        if (onCell(burning)) return { ref: burning.entry, cook: burning, detail: `Vařit u Táboráku · ${this.campfireHours(burning)}`, inReach: true };
        const fire = this.campfireSystem.nearest;
        if (!onCell(fire)) return null;
        return { ref: fire.entry, detail: this.igniteFuelKey() ? 'Zapálit Táborák' : 'Zapálit Táborák (chybí dřevo nebo klacek)', inReach: true };
      },
      act: (target) => {
        if (!target.cook) return this.igniteCampfire(target.ref);
        this.playerSystem.useToward(target.cook.x, target.cook.z);
        this.openCookingWindow();
        return true;
      },
    });
    this.interaction.register('door', {
      priority: 44,
      pick: ({ cell }) => {
        const root = this.playerSystem.root;
        if (!root) return null;
        const level = this.playerSystem.level;
        if (level < 0) {
          const door = this.buildingSystem.doors.find(d => d.secret && d.kind === 'slide' && !(d.once && d.goal > 0)
            && this.buildingSystem.inReach(d, root.position)
            && this.navigation.sharesDoorway(root.position.x, root.position.z, d.x, d.z, level, 0));
          if (!door) return null;
          const onThreshold = cell && this.navigation.isPassageAt(cell.cx * CELL_SIZE, cell.cz * CELL_SIZE, level);
          if (!onThreshold && this.buildingSystem.doorAt(this.s.pointerX, this.s.pointerY, null) !== door) return null;
          return { ref: door, detail: leftAction(door.goal ? 'zavřít tajný průchod' : 'otevřít tajný průchod'), inReach: true };
        }
        const door = this.buildingSystem.doorAt(this.s.pointerX, this.s.pointerY, cell ? cell.point : null);
        if (!door) return null;
        const book = door.book && door.mesh?.getBoundingInfo().boundingBox.centerWorld;
        const aim = book ? { x: book.x, y: door.y, z: book.z } : door;
        const hint = this.buildingSystem.doorHint(door, this.buildingSystem.insideAt(root.position.x, root.position.z));
        return { ref: door, aim, detail: leftAction(hint), inReach: this.buildingSystem.inReach(aim, root.position) };
      },
      act: (target) => {
        const aim = target.aim || target.ref;
        this.playerSystem.useToward(aim.x, aim.z);
        if (this.doorLocked(target.ref)) return true;
        if (target.ref.book) this.audioSystem.play('tabSwitch');
        if (this.buildingSystem.unbar(target.ref) && target.ref.bar.node) {
          this.audioSystem.play('doorOpen');
          return true;
        }
        if (this.buildingSystem.toggleDoor(target.ref)) this.audioSystem.play('doorOpen');
        return true;
      },
    });
    this.interaction.register('station', {
      priority: 43,
      pick: ({ cell }) => {
        const root = this.playerSystem.root;
        if (!root) return null;
        const station = this.stationSystem.at(this.s.pointerX, this.s.pointerY, cell ? cell.point : null, this.playerSystem.level);
        if (!station) return null;
        return { ref: station, detail: leftAction(this.stationSystem.hint(station, root.position)), inReach: this.stationSystem.inReach(station, root.position) };
      },
      act: (target) => {
        this.playerSystem.useToward(target.ref.x, target.ref.z);
        if (this.isCraftStation(target.ref) && !this.craftingWindow.open) this.toggleCraftingWindow();
        if (target.ref.use.kind === 'lamp' && this.stationSystem.toggleLamp(target.ref)) this.audioSystem.play('ignite');
        if (target.ref.use.kind === 'barredDoor') {
          if (this.stationSystem.unbar(target.ref, this.playerSystem.root.position)) this.audioSystem.play('doorOpen');
          else {
            this.audioSystem.play('denied');
            this.log.add(target.ref.use.locked || 'Závora je na druhé straně dveří.', 'info');
          }
        }
        if (target.ref.use.kind === 'stash') this.openStash(target.ref);
        if (target.ref.use.kind === 'read') this.readFind(target.ref.use.reading);
        if (target.ref.use.kind === 'search') this.searchSpot(target.ref);
        if (target.ref.use.kind === 'look') this.playerSay(target.ref.use.say);
        if (target.ref.use.kind === 'rune') this.touchRune(target.ref.use.place);
        return true;
      },
    });
    this.interaction.register('ladder', {
      priority: 46,
      pick: (context) => this.ladderTarget(context),
      act: (target) => this.useLadder(target),
    });
    this.interaction.register('seat', {
      priority: 42,
      pick: () => this.seatTarget(),
      act: (target) => this.goSit(target.ref),
    });
    this.interaction.register('bed', {
      priority: 41,
      pick: () => this.sleepTarget(),
      act: (target) => this.useBed(target),
    });
    this.interaction.register('loot', {
      priority: 45,
      pick: ({ cell }) => {
        const box = cell ? this.lootSystem.at(cell.cx, cell.cz, this.playerSystem.level, cell.point) : null;
        if (!box || this.lootSystem.isEmpty(box)) return null;
        if (this.lootSource && this.lootSource.ref === box) return null;
        return {
          ref: box,
          detail: leftAction(this.lootSystem.isLocked(box) && !this.boxKeyReady(box) ? `${box.def.displayName} (zamčeno)` : `${box.def.lootVerb} ${box.def.displayName}`),
          inReach: this.inHandReach(box),
        };
      },
      act: (target) => this.openLoot(target.ref),
    });
    this.interaction.register('bundle', {
      priority: 55,
      pick: ({ cell }) => {
        const target = this.bundleTarget(cell);
        return target ? { ...target, detail: leftAction(target.detail) } : null;
      },
      act: (target) => this.openBundle(target.ref),
    });
    this.interaction.register('fish', {
      priority: 12,
      pick: ({ cell }) => this.fishingTarget(cell),
      act: (target) => this.startFishing(target),
    });
    this.interaction.register('drink', {
      priority: 10,
      pick: ({ cell }) => this.drinkTarget(cell),
      act: (target) => this.startDrink(target),
    });
  }

  async setupPlayer() {
    this.playerSystem.inputBlocked = () => Boolean(this.intro) || this.dialog.open || this.sleepWindow.open || this.runeWindow.open || this.dying || Boolean(this.sleep) || Boolean(this.runeTrip) || this.reloadingSave || (this.chapterCard.open && !this.chapterCard.closing);
    this.playerSystem.moveBlocked = () => this.editor.active || Boolean(this.talk && this.talk.hold);
    this.playerSystem.walkable = (x, z, level) => this.isWalkableAt(x, z, level);
    this.playerSystem.stepLevel = (fromX, fromZ, level, toX, toZ) => this.stepLevel(fromX, fromZ, level, toX, toZ);
    this.playerSystem.bodyFree = (x, z, level, here, body) => !this.tollStops(x, z, level, here) && this.navigation.bodyFree(x, z, level, here, body);
    this.playerSystem.barredTo = (x, z) => this.tollSlide(x, z);
    this.playerStats.isPursued = () => Boolean(this.playerSystem.root) && this.creatureSystem.hunterNear(this.playerSystem.root.position, this.playerSystem.level || 0, Infinity);
    this.playerSystem.inCombat = () => Boolean(this.playerSystem.root) && this.creatureSystem.isPlayerInCombat(this.playerSystem.root.position);
    this.playerSystem.canSprint = () => this.playerStats.canSprint();
    this.playerSystem.loadPace = () => this.playerStats.mods.moveSpeed;
    this.playerSystem.loadPinned = () => this.loadStage === 'pinned';
    this.playerSystem.canRun = () => this.playerStats.mods.run > 0;
    this.playerSystem.canWalkWithBow = () => this.playerStats.stamina > 0;
    this.playerSystem.staminaShare = () => this.playerStats.stamina / this.playerStats.maxStamina;
    this.playerSystem.healthShare = () => this.playerStats.health / this.playerStats.maxHealth;
    this.playerSystem.survivalEffects = () => this.survival.effects;
    this.playerSystem.crouchAt = (position) => this.buildingSystem.lowRoofAt(position);
    this.playerSystem.wadeAt = (x, z) => {
      const depth = this.playerStepDepth(x, z);
      return Math.min(1, Math.max(0, (depth - WATER_STEP_DEPTH) / (WADE_DEPTH - WATER_STEP_DEPTH)));
    };
    this.playerSystem.speedScale = (x, z) => {
      const { speed } = this.storyTest;
      if (this.playerSystem.level !== 0 || this.terrainSystem.bridgeDeckAt(x, z) !== null) return speed;
      const depth = this.waterDepthNowAt(x, z);
      if (depth <= WATER_STEP_DEPTH) return speed;
      const wet = Math.min(1, depth / WADE_RAMP);
      return speed * (1 - (1 - WADE_SPEED) * wet);
    };
    this.playerSystem.decoSystem = this.decoSystem;
    this.creatureSystem.pointerLevel = () => this.viewLevel();
    this.creatureSystem.groundDistanceAt = (x, y) => {
      const ray = this.s.createPickingRay(x, y, null, this.cameraSystem.camera);
      const point = this.inputSystem.surfacePoint(ray);
      return point ? Vector3.Distance(ray.origin, point) : Infinity;
    };
    this.playerSystem.groundHeightAt = (x, z, level) => this.standHeightAt(x, z, level);
    this.playerSystem.waterSurfaceAt = (x, z) => this.waterSystem.surfaceHeightAt(x, z);
    this.playerSystem.onRung = () => this.playRung();
    this.playerSystem.onTeleport = (x, z) => this.cameraSystem.snapTo(x, z, this.playerSystem.root ? this.playerSystem.root.position.y : 0);
    this.playerSystem.onIntroChange = (lying) => {
      if (lying) this.prepareIntro();
      else this.audioSystem.play('wakeUp');
    };
    this.playerSystem.spawnCell = this.mapLayout.spawn;
    this.refreshHands('instant');
    this.playerSystem.onProgress = (done, total) => this.loader.floatProgress(done, total);
    this.playerSystem.onWornMesh = (mesh) => this.addShadowCaster(mesh);
    const root = await this.playerSystem.create();
    if (!root) return;
    for (const child of root.getChildMeshes()) this.addShadowCaster(child);
    this.cameraSystem.snapTo(root.position.x, root.position.z, root.position.y);
    this.rescuePlayerFromWater();
  }

  updateEditorCamera(dt) {
    const camera = this.s.activeCamera;
    const input = this.playerSystem ? this.playerSystem.moveInput : null;
    if (!camera || !input) return;
    const forward = this.playerSystem.cameraForward(camera);
    const rightX = forward.z;
    const rightZ = -forward.x;
    let dirX = 0;
    let dirZ = 0;
    if (input.forward) { dirX += forward.x; dirZ += forward.z; }
    if (input.back) { dirX -= forward.x; dirZ -= forward.z; }
    if (input.right) { dirX += rightX; dirZ += rightZ; }
    if (input.left) { dirX -= rightX; dirZ -= rightZ; }
    if (!dirX && !dirZ) return;
    const length = Math.hypot(dirX, dirZ) || 1;
    const step = (input.sprint ? EDITOR_CAM_SPRINT : EDITOR_CAM_SPEED) * dt;
    const target = this.cameraSystem.viewCenter();
    let x = target.x + (dirX / length) * step;
    let z = target.z + (dirZ / length) * step;
    const bounds = this.decoSystem.boundsOfCells ? this.decoSystem.boundsOfCells() : null;
    if (bounds) {
      const margin = CELL_SIZE + 2;
      x = Math.min(bounds.maxX * CELL_SIZE + margin, Math.max(bounds.minX * CELL_SIZE - margin, x));
      z = Math.min(bounds.maxZ * CELL_SIZE + margin, Math.max(bounds.minZ * CELL_SIZE - margin, z));
    }
    this.cameraSystem.snapTo(x, z, this.terrainSystem.walkHeightAt(x, z));
  }

  refreshWaterVisibility() {
    this.waterSystem.setVisible(!this.editor || this.editor.mode.waterShown !== false);
    this.fishSystem.show();
  }

  refreshReflectionExclusions() {
    const excluded = [];
    const shadows = this.decoSystem.contactShadow ? this.decoSystem.contactShadow.mesh : null;
    if (shadows) excluded.push(shadows);
    for (const school of this.fishSystem.schools) {
      if (school.mesh) excluded.push(school.mesh);
    }
    for (const mesh of this.smallAnimalMeshes()) {
      if (mesh && !mesh.isDisposed()) excluded.push(mesh);
    }
    for (const mesh of this.creatureSystem.meshes) {
      if (mesh && !mesh.isDisposed()) excluded.push(mesh);
    }
    const level = this.waterSystem.level;
    for (const anchor of this.decoSystem.nodes) {
      if (!anchor || anchor.isDisposed()) continue;
      const def = anchor.metadata ? anchor.metadata.def : null;
      const hidden = (def && def.noReflection) || (Number.isFinite(level) && anchor.position.y < level);
      if (!hidden) continue;
      excluded.push(...anchor.getChildMeshes());
    }
    this.waterSystem.setReflectionExclusions(excluded);
  }

  updatePlantContacts(dt) {
    const flora = this.floraSystem;
    const player = this.playerSystem;
    const view = this.viewCircle();
    if (view && !flora.hidden && !this.editor.active && player.level === 0) {
      const reach = (view.radius + 2) ** 2;
      const human = PLAYER_BODY.radius + 0.39;
      const touch = (node, radius) => {
        if (!node || !node.isEnabled()) return;
        const { x, z } = node.position;
        if ((x - view.x) ** 2 + (z - view.z) ** 2 > reach) return;
        if (this.terrainSystem.bridgeDeckAt(x, z) !== null || this.onBuildingDeck(x, z, 0)) return;
        flora.touchPlants(node, radius, WALK_SPEED * dt, MOVE_SPEED * dt);
      };
      if (!player.climb && !this.sleep && !this.runeTrip) touch(player.root, human);
      for (const group of [this.creatureSystem.creatures, this.creatureSystem.npcs]) {
        for (const actor of group) {
          if (actor.level !== 0 || actor.dead || actor.unseen || actor.buried) continue;
          touch(actor.holder, actor.type.npc ? human : Math.min(1, 0.33 + actor.bodyLength * 0.25));
        }
      }
    }
    this.decoSystem.updateBushes(dt, flora.contacts);
    flora.updateBends(dt);
  }

  viewCircle() {
    const camera = this.camera;
    const target = this.cameraSystem.target;
    if (!camera || !target) return null;
    const halfWidth = Math.abs(camera.orthoRight - camera.orthoLeft) / 2;
    const halfHeight = Math.abs(camera.orthoTop - camera.orthoBottom) / 2;
    return { x: target.x, z: target.z, radius: Math.hypot(halfWidth, halfHeight) };
  }

  renderWater(change = null) {
    const level = this.mapLayout && Number.isFinite(this.mapLayout.waterLevel) ? this.mapLayout.waterLevel : null;
    const quality = (this.options && this.options.quality) || 'high';
    const map = getMap(this.mapKey);
    const rgb = map && map.colors && map.colors.water ? map.colors.water : null;
    this.waterSystem.setSun(this.dayNightSystem ? this.dayNightSystem.sunLight : null);
    this.waterSystem.setDayness(this.waterDayness());
    this.waterSystem.setSkyTint(this.skySystem.tint());
    const { list, falls } = this.waterBodies();
    const mark = JSON.stringify([level, rgb, quality, list, falls]);
    if (!this.waterKeeps(change, mark)) {
      this.waterSystem.create(this.terrainSystem.groundCells, level, (x, z) => this.terrainSystem.heightAt(x, z), rgb, quality, list, falls);
    }
    this.waterMark = mark;
    this.swampFlies = [];
    for (const body of this.waterSystem.bodies) {
      for (const { cx, cz, level: y } of body.cells) {
        const x = cx * CELL_SIZE;
        const z = cz * CELL_SIZE;
        if (this.swampAt(x, z) > 0.45) this.swampFlies.push({ x, y, z });
      }
    }
    this.gatherFireflies();
    this.terrainSystem.setSeaDry(this.waterSystem.dryMap, this.waterSystem.dryArea);
    this.refreshBoulders();
    this.waveSpray.build(this.waterSystem);
    this.refreshWaterVisibility();
    this.refreshFish();
    this.refreshSmallAnimals();
    this.refreshReflectionExclusions();
    this.rescuePlayerFromWater();
  }

  updateWaveSpray() {
    const camera = this.s.activeCamera;
    if (!camera) return;
    this.waveSpray.update(camera.position.x, camera.position.z);
  }

  refreshFish() {
    const level = this.mapLayout && Number.isFinite(this.mapLayout.waterLevel) ? this.mapLayout.waterLevel : null;
    this.fishSystem.create(
      this.mapLayout,
      level,
      this.waterSystem,
      (x, z) => this.terrainSystem.heightAt(x, z),
      () => (this.playerSystem.root && !this.fishing.phase && !this.rodInHand() ? this.playerSystem.root.position : null),
    );
  }

  waterDayness() {
    const system = this.dayNightSystem;
    if (!system || !system.config) return 1;
    return system.dayness(system.getTime());
  }

  mapColor(mapKey, key) {
    const map = getMap(mapKey);
    if (!map || !map.colors[key]) return null;
    const c = map.colors[key];
    return new Color4(c[0], c[1], c[2], 1);
  }

  setupLighting() {
    const map = getMap(this.mapKey);
    const { sun, sky } = this.lighting.create(map.light, this.camera);
    this.refreshShadowDepth();
    const fogColor = this.lighting.createFog(map.fog);
    if (fogColor) this.dayNightSystem.fogColor = fogColor;
    this.dayNightSystem.create(map);
    this.dayNightSystem.attach(sun, sky);
    this.weatherSystem.configure(map.dayNight ? map.dayNight.dayLengthSeconds : null);
    this.setupRain();
    this.applyWeather();
    this.terrainSystem.onRebuilt = () => {
      this.cameraSystem.indexTerrain(this.terrainSystem.surfaces, MESH_WORLD);
      this.refreshCaveLighting();
    };
    this.refreshCaveLighting();
  }

  refreshCaveLighting() {
    if (!this.terrainSystem) return;
    const caveFaces = this.terrainSystem.caveWallFaces();
    this.caveDressSystem.create(caveFaces,
      (style, mossy, source) => this.terrainSystem.caveDressMaterial(style, source),
      (x, z, level) => this.terrainSystem.heightAt(x, z, level),
      this.terrainSystem.caveDebris(caveFaces));
    for (const pillar of this.terrainSystem.cavePillars?.values() || []) {
      const { cx, cz, level, radius } = pillar;
      if (radius) this.caveDressSystem.addCaveBarrier(level, cx * CELL_SIZE, cz * CELL_SIZE, 1, 0, 0, radius);
    }
    for (const { x, z, level, height, axis } of this.terrainSystem.crystals) {
      if (axis[1] < 1) continue;
      this.caveDressSystem.addCaveBarrier(level, x, z, 1, 0, 0, height * 0.21);
    }
    this.sightSystem.setBlockers(this.terrainSystem.liveSurfaces());
    this.fireLights.refreshCasters();
    this.revealSystem.setLightMap(this.terrainSystem.caveLightMap());
    const doors = this.caveDoorsAround();
    this.soundCave = null;
    this.soundEntrance = null;
    this.soundDoors = doors.filter(door => !door.sunk);
    this.sightSystem.exits = doors;
    this.caveFrameSystem.create(doors, (style, source) => this.terrainSystem.caveFrameMaterial(style, source));
    for (const mesh of this.caveFrameSystem.meshes()) this.addShadowCaster(mesh);
    const fallCells = this.waterfallCells();
    const housed = buildingCellKeys((this.mapFile || {}).buildings);
    const veins = new Set(((this.mapFile || {}).decorations || []).filter((entry) => getDecoration(entry.key)?.clearsWall).map(({ cx, cz }) => `${cx},${cz}`));
    const faces = this.terrainSystem.cliffFaces()
      .filter((face) => !housed.has(`${face.cx + face.dx},${face.cz + face.dz}`))
      .map((face) => ({
        ...face,
        shore: this.shoreLevelAt(face.cx + face.dx, face.cz + face.dz, face.foot),
        wet: fallCells.has(`${face.cx + face.dx},${face.cz + face.dz}`),
        dry: this.dryTopAt(face.cx, face.cz),
        bare: AROUND.some(([dx, dz]) => veins.has(`${face.cx + dx},${face.cz + dz}`)),
        calm: AROUND.some(([dx, dz]) => housed.has(`${face.cx + dx},${face.cz + dz}`)
          || this.terrainSystem.bridgeAt(face.x + dx * CELL_SIZE, face.z + dz * CELL_SIZE)),
      }));
    this.terrainSystem.wetWalls((cx, cz) => this.shoreLevelAt(cx, cz, this.terrainSystem.heightAtCell(cx, cz)));
    this.cliffDressSystem.create(faces, (style, mossy, source, wet) => this.terrainSystem.cliffDressMaterial(style, mossy, source, wet));
    this.wallFaces = [...caveFaces, ...faces];
    this.editor.syncFloorView();
  }

  shoreLevelAt(cx, cz, ground) {
    const level = this.waterLevelAtCell(cx, cz);
    return level !== null && ground < level ? level : undefined;
  }

  caveDoorsAround() {
    const housed = buildingCellKeys((this.mapFile || {}).buildings);
    return this.terrainSystem.caveDoors().map((door) => (
      housed.has(`${door.cx},${door.cz}`) || housed.has(`${door.cx + door.dx},${door.cz + door.dz}`) ? { ...door, sunk: true } : door
    ));
  }

  standHeightAt(x, z, level, fromY = this.playerSystem?.root?.position.y ?? Infinity) {
    const ground = this.terrainSystem.walkHeightAt(x, z, level);
    if ((level || 0) !== 0) return ground;
    const deck = this.buildingSystem.walkHeightAt(x, z, Math.max(fromY, ground));
    return deck === null ? ground : Math.max(ground, deck);
  }

  editorPlayerSpot(cell, level) {
    return (level === 0 && this.pointedFloor(cell)) || cell.point;
  }

  editorMovePlayer(cell, level) {
    const player = this.playerSystem;
    const point = this.editorPlayerSpot(cell, level);
    if (!player || !player.root || !point || !this.isWalkableAt(point.x, point.z, level)) return false;
    player.resetActions();
    player.apply({ x: point.x, y: point.y, z: point.z, level, facing: player.facing, weaponDrawn: player.weaponDrawn });
    return true;
  }

  rockHeightAt(x, z) {
    const { cx, cz } = worldToCellCoords(x, z);
    return this.navigation.hasCaveAt(cx, cz) ? -Infinity : this.terrainSystem.heightAt(x, z, 0);
  }

  onBuildingDeck(x, z, level) {
    return (level || 0) === 0 && this.standHeightAt(x, z, level) > this.terrainSystem.walkHeightAt(x, z, level) + DECK_ABOVE_GROUND;
  }

  pointedFloor(cell) {
    const ray = this.inputSystem.pointerRay();
    if (!ray || !cell.point) return null;
    const storey = this.editor.active ? this.editor.buildingView : null;
    const hit = this.buildingSystem.deckOnRay(ray.origin, ray.direction, storey, storey ? null : this.inputSystem.seesThrough);
    if (!hit || hit.t > Vector3.Distance(ray.origin, cell.point) + DECK_PICK_SLACK) return null;
    return hit;
  }

  coveredByFloor(entry) {
    if (!entry || entry.deck || levelOfEntry(entry) !== 0) return false;
    return this.decoSystem.underDeck(entry);
  }

  dryTopAt(cx, cz) {
    return this.terrainSystem.floorKeyAt(cx, cz) === DRY_CLIFF_FLOOR;
  }

  greenAnchors(anchors) {
    return (anchors || []).filter((anchor) => !this.dryTopAt(anchor.cx, anchor.cz));
  }

  refreshVines() {
    this.cliffVineSystem.create({
      edges: this.greenAnchors(this.terrainSystem.shelfAnchors),
      terraces: this.greenAnchors(this.cliffDressSystem.terraceAnchors),
      doors: this.caveDoorsAround().filter((door) => !door.sunk),
      walls: this.buildingSystem.vineAnchors(),
    });
  }

  sowAnchoredGrass() {
    this.floraSystem.addShelfGrass(this.shelfGrassAnchors());
    this.floraSystem.addGrassSpots(this.buildingSystem.grassSpots());
    this.floraSystem.addWildGrass(this.terrainSystem.groundCells);
    this.floraSystem.dropStale();
  }

  shelfGrassAnchors() {
    return this.greenAnchors([...(this.terrainSystem.shelfAnchors || []), ...this.cliffDressSystem.terraceAnchors])
      .filter((anchor) => !this.buildingSystem.keepsClear(anchor.x, anchor.z, SHELF_GRASS_CLEAR));
  }

  refreshShadowCasters() {
    this.lighting.syncSurfaces(this.terrainSystem.surfaces, this.shadowsOn());
    this.refreshShadowReach(true);
  }

  setupOptions() {
    this.optionsPanel.values = { ...this.options };
    this.applyOptions();
    this.optionsPanel.mount();
    this.optionsPanel.render();
    this.optionsPanel.onChange = (values) => {
      this.storeOptions(values);
      this.autoScale = 1;
      this.applyOptions();
    };
    this.optionsPanel.onToggle = (open) => this.holdGameForOptions(open);
    this.optionsPanel.onVolumeSet = (key) => { if (key === 'sfxVolume') this.audioSystem.play('miss'); };
    window.addEventListener('beforeunload', (event) => {
      if (!this.editor.mapDirty) return;
      event.preventDefault();
      event.returnValue = '';
    });
  }

  setupPauseScreen() {
    this.pauseScreen.onResume = () => this.togglePause();
    this.pauseScreen.onSave = () => this.openSaveSlots('save');
    this.pauseScreen.onLoad = () => this.openSaveSlots('load');
    this.pauseScreen.onOptions = () => this.optionsPanel.show();
    this.pauseScreen.onHelp = () => this.hud.toggleHelp();
    this.pauseScreen.onEditor = () => this.toggleEditorMode();
    this.pauseScreen.onMenu = () => this.askReturnToMenu();
    this.pauseScreen.mount();
    this.pauseScreen.setSpeed(this.simSystem.speed);
  }

  addShadowCaster(mesh, areaNode = null) {
    this.lighting.addCaster(mesh, this.shadowsOn(), areaNode);
  }

  shadowsOn() {
    return this.options.shadows !== 'off';
  }

  removeShadowCaster(mesh) {
    this.lighting.removeCaster(mesh);
  }

  applyOptions() {
    this.defaultMaxFPS = this.options.fpsCap > 0 ? this.options.fpsCap : undefined;
    const qualityScale = QUALITY_SCALES[this.options.quality] ?? 1;
    this.renderScale = qualityScale;
    this.waterSystem.reducedReflections = this.autoScale < 1;
    this.engine.setHardwareScalingLevel(1 / (qualityScale * this.autoScale));
    this.cameraSystem.applyOrtho();
    this.engine.maxFPS = this.paused ? 60 : this.defaultMaxFPS;
    this.refreshClock();
    this.lighting.setShadowDetail(this.options.shadows);
    this.refreshShadowDepth();
    this.sightSystem.setDetail(this.options.sight);
    this.refreshShadowReach(true);
    const highlights = this.options.highlights && !this.film;
    this.decoHighlight.setVisible(highlights);
    this.setSmallAnimalOutlines(highlights);
    this.creatureSystem.outlinesShown = !this.film;
    this.pickupSparkles.setEnabled(this.options.pickupSparkles && !this.film);
    this.applyUiOptions();
    this.vitalsBar.setVisible(this.options.playerBars !== 'head');
    this.gameCursor.setEnabled(this.options.customCursor);
    const densityChanged = this.floraSystem.density !== this.options.grass;
    if (densityChanged && this.grassModelList) this.rebuildGrass();
    this.applyReflections();
    if (this.isLoading) return;
    this.audioSystem.setMasterVolume(this.options.sfxVolume / 100);
    this.audioSystem.setAmbientVolume(this.options.ambientVolume / 100);
    this.audioSystem.setMusicVolume(this.options.musicVolume / 100);
    if (this.waterSystem.quality !== this.options.quality) this.withBusy('Přepočítávám vodu…', () => this.renderWater());
  }

  portraitLightOn() {
    const day = this.dayNightSystem;
    if (!day.sunLight || !day.light) return;
    this.portraitLight = {
      levels: this.s.lights.map((light) => [light, light.intensity]),
      sunDiffuse: day.sunLight.diffuse.clone(),
    };
    for (const light of this.s.lights) light.intensity = 0;
    day.sunLight.intensity = day.light.sunIntensity;
    if (day.sunDiffuse) day.sunLight.diffuse.copyFrom(day.sunDiffuse);
    if (day.skyLight) day.skyLight.intensity = day.light.hemiIntensity;
  }

  portraitLightOff() {
    const saved = this.portraitLight;
    if (!saved) return;
    this.portraitLight = null;
    for (const [light, intensity] of saved.levels) light.intensity = intensity;
    this.dayNightSystem.sunLight.diffuse.copyFrom(saved.sunDiffuse);
  }

  storeOptions(values) {
    this.options = { ...values };
    writeJSON(OPTIONS_STORAGE_KEY, values);
  }

  applyUiOptions() {
    this.hotbar.setVisibleSlots(fitHud((Number(this.options.uiScale) || 100) / 100));
    document.documentElement.style.setProperty('--panel-backdrop', String((Number(this.options.panelBackdrop) || 0) / 100));
  }

  autoTune(dt) {
    if (this.editor.active || this.isLoading || !this.options.autoTune || (this.options.fpsCap > 0 && this.options.fpsCap <= AUTOTUNE_LOW_FPS)) {
      this.autoWindowStart = 0;
      this.autoWindowFrames = 0;
      return;
    }
    this.autoWindowStart += dt * 1000;
    this.autoWindowFrames += 1;
    if (this.autoWindowStart < AUTOTUNE_WINDOW_MS) return;
    const fps = this.autoWindowFrames / (this.autoWindowStart / 1000);
    this.autoWindowStart = 0;
    this.autoWindowFrames = 0;
    let next = this.autoScale;
    if (fps < AUTOTUNE_LOW_FPS) next = Math.max(AUTOTUNE_MIN_SCALE, this.autoScale - AUTOTUNE_STEP);
    else if (fps > AUTOTUNE_HIGH_FPS) next = Math.min(1, this.autoScale + AUTOTUNE_STEP);
    if (Math.abs(next - this.autoScale) < 0.001) return;
    this.autoScale = next;
    this.applyOptions();
  }

  setupSimulation() {
    const map = getMap(this.mapKey);
    this.harvestSystem.configure(map && map.dayNight ? map.dayNight.dayLengthSeconds : null);
    this.creatureSystem.configure(map && map.dayNight ? map.dayNight.dayLengthSeconds : null);
    this.campfireSystem.configure(map && map.dayNight ? map.dayNight.dayLengthSeconds : null);
    this.simSystem.subscribe((tick) => {
      this.updateHarvestRespawns();
      this.playerStats.tickFreeze(tick);
      this.creatureSystem.tick(tick, this.simSystem.time);
      this.tickTalk();
      this.tickToll();
      this.tickBarks(tick);
      this.tickRemarks(tick);
      this.tickStory(tick);
      this.tickNewDay();
      if (this.playerSystem.bowWalkDrain) this.playerStats.spendStamina(this.playerSystem.bowWalkDrain * tick);
      this.playerStats.tick(tick, this.playerSystem.sprinting);
      this.tickSurvival(tick);
      this.tickExploration();
      this.tickPlaceName(tick);
    });
    this.refreshClock();
    this.hud.setClockSpeed(false, this.simSystem.speed);
  }

  refreshClock() {
    const cfg = this.dayNightSystem.config;
    const time = this.dayNightSystem.getTime();
    this.clockText = clockText(time);
    this.hud.setClockText(this.clockText);
    this.hud.setClockPhase(`${this.describeDayPhase(time, cfg)} · ${this.weatherSystem.name()}`);
    this.hud.setClockSpeed(this.paused || this.simSystem.halted, this.simSystem.speed);
    if (this.characterPanel.open) this.refreshCharacterPanel();
  }

  refreshAmbient(dt = 0) {
    const time = this.dayNightSystem.getTime();
    const value = this.dayNightSystem.config ? this.dayNightSystem.dayness(time) : 1;
    const settled = dt > 0 && Math.abs(time - this.ambientTime) < AMBIENT_TIME_STEP;
    if (settled) {
      this.updateIndoor(dt);
      return;
    }
    this.ambientTime = time;
    const light = getMap(this.mapKey).light;
    setNightLight(1 - value, light.sunIntensity + light.hemiIntensity);
    this.audioSystem.setDayness(value);
    this.floraSystem.setDayness(value);
    this.revealSystem.setDayness(value);
    const sun = this.dayNightSystem.sunLight;
    if (sun) this.floraSystem.setSunDirection(sun.direction.scale(-1));
    this.skySystem.setDayness(value, this.dayNightSystem.sunLight);
    this.waterSystem.setDayness(value);
    this.waterSystem.setSkyTint(this.skySystem.tint());
    if (this.playerSystem.torchFire) this.playerSystem.torchFire.setDayness(value);
    this.stationSystem.setDayness(value);
    this.campfireSystem.setDayness(value);
    this.updateIndoor(dt);
  }

  soundEntranceAt(position, level) {
    const { cx, cz } = worldToCellCoords(position.x, position.z);
    if (this.soundCave?.level !== level || !this.soundCave.cells.has(`${cx},${cz}`)) {
      const cells = caveRegion(this.terrainSystem.layout, level, cx, cz);
      const doors = this.soundDoors.filter(door => door.level === level && cells.has(`${door.cx},${door.cz}`));
      this.soundCave = { level, cells, doors };
    }
    let nearest = null;
    for (const door of this.soundCave.doors) {
      const x = (door.cx + door.dx / 2) * CELL_SIZE;
      const z = (door.cz + door.dz / 2) * CELL_SIZE;
      const distance = Math.hypot(x - position.x, z - position.z);
      if (!nearest || distance < nearest.distance) nearest = { x, y: door.ground, z, distance };
    }
    return nearest;
  }

  updateIndoor(dt) {
    const root = this.playerSystem ? this.playerSystem.root : null;
    const level = this.playerSystem ? this.playerSystem.level : 0;
    const under = root ? this.isUnderRoof(root.position.x, root.position.z, level) : false;
    const target = under ? 1 : 0;
    const step = Math.min(1, Math.max(0, dt) / INDOOR_FADE_SECONDS);
    this.indoor = (this.indoor || 0) + (target - (this.indoor || 0)) * step;
    if (Math.abs(target - this.indoor) < 0.001) this.indoor = target;
    const sheltered = Boolean(root) && level === 0 && !this.editor.active && this.buildingSystem.shelterAt(root.position) ? 1 : 0;
    this.sheltered = (this.sheltered || 0) + (sheltered - (this.sheltered || 0)) * step;
    if (Math.abs(sheltered - this.sheltered) < 0.001) this.sheltered = sheltered;
    const inCave = under && level < 0 && !this.editor.active;
    this.soundEntrance = inCave ? this.soundEntranceAt(root.position, level) : null;
    let depth = inCave ? 1 : 0;
    let direction = 0;
    if (this.soundEntrance) {
      const { x, z, distance } = this.soundEntrance;
      const view = this.camera.getViewMatrix().m;
      depth = Math.min(1, distance / (4 * CELL_SIZE));
      direction = ((x - root.position.x) * view[0] + (z - root.position.z) * view[8]) / Math.max(1, distance);
    }
    this.audioSystem.setShelter(this.indoor, this.sheltered, depth, direction, inCave && !this.soundEntrance);
    if (this.playerSystem && this.playerSystem.torchFire) this.playerSystem.torchFire.setIndoors(level < 0 || this.sheltered > 0.5);
  }

  updateReveal(dt) {
    const root = this.playerSystem ? this.playerSystem.root : null;
    const level = this.playerSystem ? this.playerSystem.level : 0;
    const spot = this.viewSpot();
    const view = this.editor.floorView();
    const under = Boolean(view) || (Boolean(root) && !this.editor.active && this.isUnderRoof(root.position.x, root.position.z, level));
    const bow = root && (level < 0 || under || this.revealSystem.isOpen()) ? this.playerSystem.bowMeshes() : [];
    if (view) {
      const floor = this.editor.mode.floorLevel;
      const own = [...this.terrainSystem.roofMeshes, ...this.ladderSystem.meshes(), ...this.decoSystem.caveDecoMeshes(floor), ...this.caveAnimalMeshes()];
      if (root && level === floor) own.push(...root.getChildMeshes(false), ...bow);
      own.push(...this.arrowSystem.shotMeshes(shot => shot.level === floor));
      for (const creature of this.creatureSystem.bodies()) {
        if ((creature.level || 0) === floor) own.push(...creature.meshes);
      }
      this.revealSystem.setKeptMeshes(own);
    } else if (under || this.revealSystem.isOpen()) {
      const viewer = { x: spot.x, y: spot.y, z: spot.z, level };
      const seen = ({ x, y, z }, floor) => this.navigation.seesAcrossFloors(viewer, { x, y, z, level: floor });
      const own = [...root.getChildMeshes(false), ...this.portraitSystem.meshes(), ...this.terrainSystem.roofMeshes, ...this.ladderSystem.meshes(), ...this.decoSystem.caveDecoInSight(seen), ...this.aimMarkMeshes(), ...this.creatureSystem.shotMeshes(), ...this.caveAnimalMeshes()];
      own.push(...bow, ...this.arrowSystem.shotMeshes(shot => seen(shot, shot.level)));
      for (const creature of this.creatureSystem.bodies()) {
        const floor = creature.level || 0;
        const y = this.creatureSystem.groundAt(creature.x, creature.z, floor, creature.y);
        if (seen({ x: creature.x, y, z: creature.z }, floor)) own.push(...creature.meshes);
      }
      this.revealSystem.setKeptMeshes(own);
    }
    this.revealSystem.setThroughMeshes(dt, this.throughMeshes());
    this.updateUndergroundMeshes(dt, root, level, bow);
    this.updateSight(dt, view, under);
    this.revealSystem.setCaveLevel(under && !view ? level : 0);
    const peeking = root && !view && !this.editor.active && !this.film?.flight && level === 0;
    const eye = this.camera ? this.camera.globalPosition : null;
    if (this.editor.active) this.revealSystem.setPeek(dt, view ? null : this.editorPeekPoint(), eye, EDITOR_PEEK_RADIUS);
    else this.revealSystem.setPeek(dt, this.warmingCave || (peeking ? spot : null), eye);
    this.revealSystem.setCanopy(dt, peeking ? spot : null);
    this.revealSystem.setCanopyAll(dt, this.editor.active ? this.editor.crownsHidden : Boolean(this.film?.flight?.hideCrowns));
    this.revealSystem.update(dt, under || Boolean(this.warmingCave), this.warmingCave || spot, this.camera, view, this.isLoading);
    this.terrainSystem.showCaveRing(this.revealSystem.isOpen());
  }

  editorPeekPoint() {
    if (!this.inputSystem || !this.inputSystem.pointerInside()) return null;
    const cell = this.inputSystem.cellAtPointer();
    if (!cell) return null;
    return (this.editor.buildingView && this.pointedFloor(cell)) || cell.point;
  }

  fireFocus() {
    const root = this.playerSystem ? this.playerSystem.root : null;
    if (root && !this.editor.active && !this.film?.flight) return { x: root.position.x, y: root.position.y, z: root.position.z, level: this.playerSystem.level };
    const target = this.camera ? this.camera.target : null;
    if (!target) return null;
    return { x: target.x, y: target.y, z: target.z, level: this.editor.active ? this.editor.mode.floorLevel || 0 : this.playerSystem?.level || 0 };
  }

  fireCastersNear(source) {
    const at = new Vector3(source.x, source.y, source.z);
    const near = (mesh) => {
      mesh.computeWorldMatrix(true);
      const { centerWorld, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
      return Vector3.Distance(centerWorld, at) <= source.range + radiusWorld;
    };
    const rock = this.terrainSystem.liveSurfaces().filter((mesh) => mesh.metadata && mesh.metadata.volume && near(mesh));
    const building = this.buildingSystem.meshes.filter((mesh) => !mesh.isDisposed() && near(mesh));
    return [...rock, ...building];
  }

  updateBuildingInside(dt) {
    const root = this.playerSystem ? this.playerSystem.root : null;
    const watching = root && !this.editor.active && this.playerSystem.level === 0;
    const eye = this.camera ? this.camera.globalPosition : null;
    const storey = this.editor.active ? this.editor.buildingView : null;
    const hidden = this.buildingSystem.updateInside(dt, watching ? root.position : null, eye, storey);
    if (!hidden) return;
    this.cliffVineSystem.hideGroups(hidden);
    this.refreshDeckDecorations();
  }

  refreshDeckDecorations() {
    this.decoSystem.showDeckDecorations((x, z, storey) => this.buildingSystem.storeyShownAt(x, z, storey));
  }

  updateUndergroundMeshes(dt, root, level, bow) {
    this.caveDecoTimer = (this.caveDecoTimer || 0) - dt;
    if (!this.caveDecoList || this.caveDecoTimer <= 0) {
      this.caveDecoTimer = CAVE_DECO_REFRESH_SECONDS;
      this.caveDecoList = this.decoSystem.caveDecoInSight(() => true);
    }
    const meshes = [...this.caveDecoList, ...this.ladderSystem.meshes(), ...this.caveAnimalMeshes()];
    if (root && level < 0) meshes.push(...root.getChildMeshes(false), ...bow);
    meshes.push(...this.arrowSystem.shotMeshes(shot => shot.level < 0));
    meshes.push(...this.creatureSystem.meshesBelowGround());
    this.revealSystem.setUndergroundMeshes(meshes);
  }

  updateSight(dt, view, under) {
    const root = this.playerSystem ? this.playerSystem.root : null;
    const watching = root && !view && !this.editor.active && (!this.film || this.playerSystem.level < 0);
    const spot = this.viewSpot();
    const eye = watching ? { x: spot.x, y: spot.y + PLAYER_EYE_HEIGHT, z: spot.z } : null;
    const doors = [];
    if (eye && under) {
      for (const station of this.stationSystem.stations) {
        if (station.use.blocksSight && !this.stationSystem.doorOpen(station.anchor.metadata.entry)) doors.push(...station.meshes);
      }
      for (const door of this.buildingSystem.doors) {
        if (door.secret && door.open === 0) doors.push(...door.node.getChildMeshes());
      }
    }
    this.sightSystem.setDoors(doors);
    this.sightSystem.update(dt, eye, Boolean(eye) && under, this.playerSystem?.level);
    this.revealSystem.setSight(this.sightSystem.view());
  }

  hoverDeco(cell) {
    this.decoHighlight.setHover(cell && this.cellInSight(cell) ? cell : null);
  }

  cellInSight(cell) {
    const root = this.playerSystem ? this.playerSystem.root : null;
    const sight = this.sightSystem.view();
    if (!root || !sight.active || sight.hide < 0.5) return true;
    const level = Number.isFinite(cell.level) ? cell.level : this.playerSystem.level;
    const spot = this.decoHighlight.spotAt(cell.cx, cell.cz, level, cell.point);
    const x = spot ? spot.x : cell.cx * CELL_SIZE;
    const z = spot ? spot.z : cell.cz * CELL_SIZE;
    const y = spot ? spot.y : this.terrainSystem.walkHeightAt(x, z, level);
    const eye = new Vector3(root.position.x, root.position.y + PLAYER_EYE_HEIGHT, root.position.z);
    return this.seesSpot(eye, x, y, z, level === 0 ? sight.exitView.w : sight.range);
  }

  pointedCell(cell) {
    const root = this.playerSystem.root;
    if (!cell || !root || this.editor.active) return cell;
    const { x, y, z } = root.position;
    const viewer = { x, y, z, level: this.playerSystem.level };
    for (const level of this.navigation.floorsInSight(x, z, viewer.level)) {
      const candidate = level === viewer.level ? cell : this.inputSystem.cellAtPointer(level);
      if (!candidate) continue;
      const spot = this.decoHighlight.spotAt(candidate.cx, candidate.cz, level, candidate.point);
      if (spot && this.navigation.seesAcrossFloors(viewer, { x: spot.x, y: spot.y, z: spot.z, level })) return { ...candidate, level };
    }
    return cell;
  }

  pointerNearDeco(node, entry) {
    const camera = this.s.activeCamera;
    if (this.editor.active || !camera || !node || !entry || node.isDisposed()) return true;
    const { min, max } = node.getHierarchyBoundingVectors(true, (mesh) => mesh.isEnabled() && mesh.isVisible !== false);
    if (min.x > max.x) return true;
    const half = CELL_SIZE / 2;
    const xs = [Math.min(min.x, entry.cx * CELL_SIZE - half), Math.max(max.x, entry.cx * CELL_SIZE + half)];
    const zs = [Math.min(min.z, entry.cz * CELL_SIZE - half), Math.max(max.z, entry.cz * CELL_SIZE + half)];
    const engine = this.s.getEngine();
    const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
    const transform = this.s.getTransformMatrix();
    const scale = 1 / engine.getHardwareScalingLevel();
    const margin = DECO_POINTER_MARGIN * scale;
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    for (const x of xs) {
      for (const y of [min.y, max.y]) {
        for (const z of zs) {
          const at = Vector3.Project(new Vector3(x, y, z), Matrix.IdentityReadOnly, transform, viewport);
          left = Math.min(left, at.x);
          right = Math.max(right, at.x);
          top = Math.min(top, at.y);
          bottom = Math.max(bottom, at.y);
        }
      }
    }
    const px = this.s.pointerX * scale;
    const py = this.s.pointerY * scale;
    return px >= left - margin && px <= right + margin && py >= top - margin && py <= bottom + margin;
  }

  playerOnSurface() {
    return !this.playerSystem || this.editor.active || this.playerSystem.level === 0;
  }

  isUnderRoof(x, z, level = 0) {
    return this.navigation.isUnderRoof(x, z, level);
  }

  describeDayPhase(time, cfg) {
    if (!cfg) return 'Bez denního cyklu';
    if (time < cfg.dawnTime || time > cfg.duskTime) return 'Noc';
    const t = (time - cfg.dawnTime) / (cfg.duskTime - cfg.dawnTime);
    if (t < 0.2) return 'Svitání';
    if (t > 0.8) return 'Soumrak';
    return 'Den';
  }

  setupHud() {
    this.titleTips.mount();
    this.hud.onSpeed = (speed) => this.setSimSpeed(speed);
    this.hud.onMenu = () => {
      if (this.loaded && !this.dying) this.togglePause();
    };
    this.hud.mount();
    this.actionSlots.mount(this.hotbar.mount());
    this.hotbar.onSelect = (key) => this.selectTool(key);
    this.hotbar.describe = (key) => this.barTipView(key);
    this.hotbar.onAssign = (index, toolKey) => this.assignBarSlot(index, toolKey);
    this.hotbar.onSwap = (from, to) => {
      this.heldItemSystem.swap(from, to);
      this.audioSystem.play('itemDrop');
    };
    this.hotbar.onClear = (index) => this.heldItemSystem.clear(index);
    this.hotbar.onGrab = () => this.audioSystem.play('itemGrab');
    this.hotbar.setSlots(this.heldItemSystem.bar);
    this.characterPanel.setBar(this.heldItemSystem.bar);
    this.hotbar.setSelected(this.activeBarKey());
    this.bagButton.onClick = () => this.toggleCharacterPanel('gear');
    this.bestiaryButton.onClick = () => this.toggleJournalWindow('bestiary');
    this.journalButton.onClick = () => this.toggleJournalWindow();
    this.skillsButton.onClick = () => this.toggleCharacterPanel('skills');
    this.mapButton.onClick = () => this.toggleMapWindow();
    this.craftButton.onClick = () => this.toggleCraftingWindow();
    this.craftingWindow.onCraft = (key, count) => this.craftRecipe(key, count);
    this.cookingWindow.onCraft = (key, count) => this.craftRecipe(key, count);
    this.craftingWindow.onRead = (keys) => this.readRecipes(keys);
    this.cookingWindow.onRead = (keys) => this.readRecipes(keys);
    this.craftingWindow.onStop = () => this.stopCrafting();
    this.cookingWindow.onStop = () => this.stopCrafting();
    this.cookingWindow.onClose = () => this.audioSystem.play('windowClose');
    this.cookingWindow.onFuel = (key) => this.feedCampfire(key);
    this.bagButton.mount();
    this.bestiaryButton.mount();
    this.journalButton.mount();
    this.skillsButton.mount();
    this.mapButton.mount();
    this.craftButton.mount();
    this.syncRecipeNews();
    this.refreshJournal();
    this.compassBar.mount();
    this.questTracker.mount();
    this.questTracker.onToggle = () => this.toggleQuestTracker();
    this.mapWindow.onPinClick = (cx, cz, reach) => this.clickMapPin(cx, cz, reach);
    this.mapWindow.onClose = () => {
      this.mapButton.setActive(false);
      this.audioSystem.play('windowClose');
    };
    this.journalWindow.onTab = () => {
      this.audioSystem.play('tabSwitch');
      this.refreshJournalWindow();
    };
    this.journalWindow.bestiary.onSeen = (kind) => this.markBestiarySeen(kind);
    this.journalWindow.bestiary.onRevealAll = (on) => this.setBestiaryRevealAll(on);
    this.journalWindow.onClose = () => {
      this.journalButton.setActive(false);
      this.bestiaryButton.setActive(false);
      this.audioSystem.play('windowClose');
    };
    this.wireStoryTest();
    this.readingWindow.onClose = () => this.audioSystem.play('windowClose');
    this.dialogueWindow.onChoose = (index) => this.chooseTalk(index);
    this.dialogueWindow.onClose = () => {
      this.audioSystem.play('windowClose');
      this.endTalk();
    };
    this.craftingWindow.onClose = () => {
      this.craftButton.setActive(false);
      this.audioSystem.play('windowClose');
    };
    this.characterPanel.onClose = () => {
      this.audioSystem.play('windowClose');
      this.syncCharacterTab();
    };
    this.characterPanel.onTab = () => {
      this.audioSystem.play('tabSwitch');
      this.syncCharacterTab();
    };
    this.characterPanel.onTurn = (angle) => this.portraitSystem.rotate(angle);
    this.characterPanel.onUnequip = (slot, index) => this.unequipSlot(slot, index);
    this.characterPanel.onMove = (from, to) => {
      if (!this.inventorySystem.move(from, to)) return;
      this.audioSystem.play('itemDrop');
      this.refreshInventory();
    };
    this.characterPanel.onClearBar = (index) => {
      this.heldItemSystem.clear(index);
      this.audioSystem.play('itemDrop');
    };
    this.characterPanel.onGrab = () => this.audioSystem.play('itemGrab');
    this.characterPanel.onDrop = (itemKey, whole) => this.askDropCount(itemKey, whole);
    this.lootWindow.onTake = (itemKey) => this.takeLoot(itemKey);
    this.lootWindow.onTakeAll = () => this.takeAllLoot();
    this.lootWindow.onClose = () => {
      this.closeLoot();
      this.shutInspectedBox();
    };
    this.lootWindow.describe = (itemKey, amount) => this.hoverItemView(itemKey, { amount });
    this.stashWindow.onMove = (side, itemKey, whole) => this.askStashCount(side, itemKey, whole);
    this.stashWindow.onClose = () => this.closeStash();
    this.stashWindow.onGrab = () => this.audioSystem.play('itemGrab');
    this.stashWindow.describe = (side, itemKey, amount, wear) => this.describeStashItem(side, itemKey, amount, wear);
    this.tradeWindow.onTrade = (side, itemKey, amount) => this.tradeItem(side, itemKey, amount);
    this.tradeWindow.onDropStack = (side, itemKey) => this.askTradeStack(side, itemKey);
    this.tradeWindow.onClose = () => this.closeTrade();
    this.tradeWindow.onGrab = () => this.audioSystem.play('itemGrab');
    this.characterPanel.onEquip = (itemKey, slot) => this.equipItem(itemKey, slot);
    this.characterPanel.onUse = (itemKey) => this.useBagItem(itemKey);
    this.characterPanel.onPreview = (itemKey) => this.previewStats(itemKey);
    this.characterPanel.onSpendPoints = (pending) => this.spendAttributePoints(pending);
    this.vitalsBar.setHealth(this.playerStats.health, this.playerStats.maxHealth);
    this.vitalsBar.setStamina(this.playerStats.stamina, this.playerStats.maxStamina);
    this.vitalsBar.setNeeds(this.survival.hunger, this.survival.thirst, this.survival.max, this.survival.hungerTop);
    this.applyEffects();
    this.creatureHealthBar.mount();
    this.log.mount();
    this.log.onChat = (text) => this.playerSay(text);
    this.toasts.onShow = ({ sound = 'notice' }) => this.audioSystem.play(sound);
    this.hoverHint.mount();
    this.deathScreen.onLoad = () => this.openSaveSlots('load');
    this.deathScreen.onMenu = () => this.askReturnToMenu();
    this.deathScreen.mount();
    this.refreshInventory();
    this.refreshClock();
    this.mountHudTips();
  }

  toggleCraftingWindow() {
    if (this.craftingWindow.open) {
      this.craftingWindow.close();
      return;
    }
    this.craftingWindow.show();
    this.refreshCrafting();
    this.audioSystem.play('windowOpen');
    this.craftButton.setActive(true);
  }

  closeOpenWindows() {
    let closed = false;
    if (this.characterPanel.open) {
      this.characterPanel.close();
      closed = true;
    }
    if (this.craftingWindow.open) {
      this.craftingWindow.close();
      closed = true;
    }
    if (this.cookingWindow.open) {
      this.cookingWindow.close();
      closed = true;
    }
    if (this.journalWindow.open) {
      this.journalWindow.close();
      closed = true;
    }
    if (this.readingWindow.open) {
      this.readingWindow.close();
      if (this.stashSource) return true;
      closed = true;
    }
    if (this.storyTestWindow.open) {
      this.storyTestWindow.close();
      closed = true;
    }
    if (this.talk) {
      this.endTalk();
      closed = true;
    }
    if (this.mapWindow.open) {
      this.mapWindow.close();
      closed = true;
    }
    if (this.lootWindow.open) {
      this.closeLoot();
      closed = true;
    }
    if (this.endLockpick()) closed = true;
    if (this.closeStash()) closed = true;
    if (this.dismissCreaturePanel()) closed = true;
    return closed;
  }

  receiveItems(yields) {
    for (const { itemKey, amount } of yields) {
      const fresh = this.inventorySystem.count(itemKey) === 0;
      this.inventorySystem.add(itemKey, amount);
      const tool = toolForItem(itemKey);
      if (fresh && tool) this.heldItemSystem.keep(tool);
    }
    this.discoverRecipes(yields.map(({ itemKey }) => itemKey));
    this.refreshInventory();
    this.logGain(yields);
    if (yields.some(({ itemKey }) => itemFood(itemKey) && itemFood(itemKey).hunger > 0)) this.questTrigger('food');
    if (yields.some(({ itemKey }) => itemFood(itemKey) && itemFood(itemKey).thirst > 0)) this.questTrigger('water');
  }

  logGain(yields) {
    for (const { itemKey, amount } of yields) {
      const def = ITEM_TYPES[itemKey];
      this.log.add(`+${amount} ${def ? def.displayName : itemKey}`, 'gain');
    }
  }

  ownsTool(key) {
    const tool = getTool(key);
    return Boolean(tool) && this.inventorySystem.count(tool.item) > 0;
  }

  ownsBarItem(key) {
    const entry = barEntry(key);
    return Boolean(entry) && this.ownedItemKeys().includes(entry.item) && this.usableCount(entry.item) > 0;
  }

  assignBarSlot(index, toolKey) {
    this.heldItemSystem.assign(index, toolKey);
    this.audioSystem.play('itemDrop');
  }

  selectTool(key) {
    if (this.playerSystem.climb) return;
    if (itemFood(key)) this.eatItem(key);
    else if (itemSpell(key)) this.readScroll(key);
    else if (itemFill(key)) this.fillAtWater();
    else if (itemTravel(key)) this.openRuneTravel();
    else if (!hotbarTool(key)) this.readyWeapon(key);
    else if (this.ownsTool(key)) {
      if (this.playerSystem.weaponDrawn) this.sheathWeapon();
      this.heldItemSystem.set(key);
    }
  }

  refreshInventory() {
    if (this.talk?.bank) this.showBridgeRepair();
    this.durability.fit((itemKey) => this.ownedCounts(itemKey));
    this.warmOwnedItems();
    this.characterPanel.updateInventory(this.inventorySystem, this.carriedLoad());
    this.refreshQuiverArrows();
    this.hotbar.setAvailable((key) => this.ownsBarItem(key));
    if (this.heldItemSystem.key && !this.ownsTool(this.heldItemSystem.key)) this.heldItemSystem.set(null);
    if (this.characterPanel.open) this.refreshCharacterPanel();
    this.refreshSkillsPage();
    this.refreshCrafting();
    this.refreshTrade();
    this.refreshStash();
    this.settleQuests();
  }

  onHeldItemChange() {
    this.refreshHands();
    this.gridSystem.hideHologram();
    this.setPointerCursorState();
  }

  setupInput() {
    this.inputSystem.suppressContextMenu(this.canvas);
    this.inputSystem.groundPredicate = (mesh) => mesh === this.terrainSystem.ground;
    this.inputSystem.groundHeightAt = (x, z, wanted = null) => {
      const plane = wanted === null ? this.editor.floorPlane(x, z, true) : null;
      if (plane !== null) return plane;
      const level = wanted !== null ? wanted : this.gatherSystem.levelOf();
      if (level !== 0 && !this.navigation.isWalkableAt(x, z, level)) return NO_FLOOR_PICK_HEIGHT;
      return this.standHeightAt(x, z, level, this.editor.active ? -Infinity : undefined);
    };
    this.inputSystem.fallbackHeightAt = (x, z) => this.editor.floorPlane(x, z);
    this.inputSystem.shouldPickByRay = () => this.editor.active && this.editor.mode.selectsArea;
    this.inputSystem.seesThrough = (x, y, z) => this.revealSystem.peekAt(x, y, z) >= PEEK_PICK_THROUGH;
    this.inputSystem.wallPieceOnRay = (ray, level, ground) => {
      if (this.editor.active) return null;
      return this.decoSystem.wallPieceOnRay(ray, level === null ? this.playerSystem.level : level, Vector3.Distance(ray.origin, ground));
    };
    this.inputSystem.attach(this.camera, this);
    this.inputSystem.onLeftDown = () => this.handleLeftDown();
    this.inputSystem.onHoverCell = (cell) => this.handleHover(cell);
    this.inputSystem.onCellRightClick = (cell) => this.handleCellRightClick(cell);
    this.inputSystem.onMiddleClick = () => {
      if (this.loaded && !this.intro && !this.editor.active && !this.dying) this.pinCreatureAtPointer();
    };
    this.inputSystem.onPaintStart = (cell) => this.handlePaintStart(cell);
    this.inputSystem.onPaintMove = (cell) => this.handlePaintMove(cell);
    this.inputSystem.onPaintEnd = () => this.handlePaintEnd();
    this.inputSystem.onZoom = (delta) => {
      if (this.intro && !this.editor.active) return;
      this.cameraSystem.zoomBy(delta);
      this.cameraSystem.applyOrtho();
      this.refreshShadowDepth();
    };
    this.registerInteractions();
  }

  setupSave() {
    this.playerSystem.walkableCells = () => this.terrainSystem.realCells || [];
    this.saveSystem.register('caveBridge', {
      serialize: () => this.terrainSystem.caveBridgeRepaired,
      defaults: () => this.terrainSystem.defaultBridgeState(),
      apply: value => this.terrainSystem.setCaveBridgeRepaired(value),
      order: 4,
    });
    this.saveSystem.register('player', {
      serialize: () => this.playerSystem.serialize(),
      defaults: () => this.playerSystem.defaultState(),
      apply: data => {
        const bridge = this.terrainSystem.caveBridge;
        if (bridge && data.level === bridge.plan.level) {
          const { cx, cz } = worldToCellCoords(data.x, data.z);
          if (floorCellAt(this.terrainSystem.layout, cx, cz, data.level)?.chasm && !this.isWalkableAt(data.x, data.z, data.level)) {
            const bank = bridge.banks[data.x < (bridge.plan.u0 + bridge.plan.u1) / 2 ? 0 : 1];
            data = { ...data, x: bank.cx * CELL_SIZE, z: bank.cz * CELL_SIZE, y: bank.liftY };
          }
        }
        this.playerSystem.apply(data);
      },
      order: 5,
    });
    this.registerSavedState(this.heldItemSystem, 'heldItem', 7);
    this.saveSystem.register('skills', {
      serialize: () => this.skills.serialize(),
      apply: (data) => {
        this.skills.apply(data);
        this.refreshSkills();
      },
      defaults: () => this.skills.defaultState(),
      order: 7,
    });
    this.registerSavedState(this.playerStats, 'playerStats', 8);
    this.registerSavedState(this.survival, 'survival', 9);
    this.registerSavedState(this.buildingSystem, 'doors', 11);
    this.registerSavedState(this.campfireSystem, 'campfires', 12);
    this.registerSavedState(this.stationSystem, 'stations', 12);
    this.saveSystem.register('loot', {
      serialize: () => this.lootSystem.serialize(),
      apply: (data) => {
        this.lootSystem.apply(data);
        this.syncLootHighlights();
      },
      defaults: () => this.lootSystem.defaultState(),
      order: 13,
    });
    this.registerSavedState(this.bundleSystem, 'bundles', 13);
    this.registerSavedState(this.fellingSystem, 'felling', 14);
    this.registerSavedState(this.harvestSystem, 'harvest', 15);
    this.registerSavedState(this.creatureSystem, 'creatures', 16);
    this.registerSavedState(this.bestiary, 'bestiary', 17);
    this.registerSavedState(this.fishing, 'fishing', 17);
    this.registerSavedState(this.lockpicking, 'lockpicking', 17);
    this.registerSavedState(this.exploration, 'exploration', 18);
    this.registerSavedState(this.runes, 'runes', 18);
    this.saveSystem.register('quests', {
      serialize: () => this.quests.serialize(),
      apply: (data) => {
        this.quests.apply(data);
        this.refreshJournal();
      },
      defaults: () => this.quests.defaultState(),
      order: 19,
    });
    this.registerSavedState(this.dayNightSystem, 'dayNight', 20);
    this.saveSystem.register('weather', {
      serialize: () => this.weatherSystem.serialize(),
      apply: (data) => {
        this.weatherSystem.apply(data);
        this.applyWeather();
      },
      defaults: () => this.weatherSystem.defaultState(),
      order: 20,
    });
    this.registerSavedState(this.dialogues, 'dialogues', 21);
    this.registerSavedState(this.remarks, 'remarks', 21);
    this.saveSystem.register('trade', {
      serialize: () => this.trade.serialize(),
      apply: (data) => {
        this.trade.apply(data);
        this.dawnClock = null;
      },
      defaults: () => this.trade.defaultState(),
      order: 21,
    });
    this.registerSavedState(this.simSystem, 'sim', 25);
    this.registerCampLife();
    this.registerStash();
    this.saveSystem.register('inventory', {
      serialize: () => this.inventorySystem.serialize(),
      apply: (data) => {
        this.inventorySystem.apply(data);
        this.refreshInventory();
      },
      defaults: () => this.inventorySystem.defaultState(),
      order: 6,
    });
    this.saveSystem.register('equipment', {
      serialize: () => this.equipmentSystem.serialize(),
      apply: (data) => {
        this.equipmentSystem.apply(data);
        this.refreshEquipment();
      },
      defaults: () => this.equipmentSystem.defaultState(),
      order: 9,
    });
    this.saveSystem.register('recipeBook', {
      serialize: () => this.recipeBook.serialize(),
      apply: (data) => {
        this.recipeBook.apply(data);
        this.recipeBook.notice(this.ownedItemKeys());
        this.syncRecipeNews();
        this.refreshCrafting();
      },
      defaults: () => this.recipeBook.defaultState(),
      order: 10,
    });
    this.saveSystem.register('durability', {
      serialize: () => this.durability.serialize(),
      apply: (data) => {
        this.durability.apply(data);
        this.refreshInventory();
      },
      defaults: () => this.durability.defaultState(),
      order: 10,
    });
  }

  registerSavedState(owner, key, order) {
    this.saveSystem.register(key, {
      serialize: () => owner.serialize(),
      apply: (data) => owner.apply(data),
      defaults: () => owner.defaultState(),
      order,
    });
  }

  registerHudEvents() {
    window.addEventListener('keydown', (evt) => this.handleKey(evt));
    window.addEventListener('blur', () => this.simSystem.resetAccumulator());
  }

  togglePause() {
    this.setPaused(!this.paused);
  }

  holdGame(on) {
    if (on ? this.paused || this.editor.active : !this.quietPause) return;
    this.quietPause = on;
    this.setPaused(on);
  }

  holdGameForOptions(open) {
    if (open) {
      if (this.paused) this.pauseScreen.hide();
      this.holdGame(true);
      return;
    }
    if (this.quietPause) {
      this.holdGame(false);
      return;
    }
    if (this.paused && !this.editor.active) this.pauseScreen.show();
  }

  setPaused(on) {
    const paused = Boolean(on);
    if (paused === this.paused) return;
    this.paused = paused;
    this.s.paused = paused;
    this.simSystem.setHalted(paused);
    this.engine.maxFPS = paused ? 60 : this.defaultMaxFPS;
    if (paused) {
      this.pauseScreen.setSpeed(this.simSystem.speed);
      if (!this.editor.active && !this.quietPause) this.pauseScreen.show();
      this.hoverHint.hide();
    } else {
      this.pauseScreen.hide();
      this.simSystem.resetAccumulator();
    }
    if (this.editor.hud) this.editor.hud.setPaused(paused);
    this.refreshClock();
  }

  setSimSpeed(speed) {
    this.simSystem.setSpeed(speed);
    this.pauseScreen.setSpeed(this.simSystem.speed);
    this.refreshClock();
  }

  toggleEditorMode() {
    const done = this.editor.toggle();
    if (this.editor.active) this.warmEditorIsland();
    return done;
  }

  syncZoomLimit() {
    this.cameraSystem.setMaxZoom(this.editor.active || this.film?.flight ? EDITOR_ZOOM_MAX : PLAYER_ZOOM_MAX);
    this.refreshShadowDepth();
  }

  refreshShadowDepth() {
    if (!this.camera) return;
    this.lighting.refreshDepth(this.camera, this.cameraSystem.viewDepthRange(), this.cameraSystem.zoom > PLAYER_ZOOM_MAX);
  }

  holdGameForEditor() {
    this.showBedMarks(true);
    if (this.paused) this.pauseScreen.hide();
    if (this.editor.hud) this.editor.hud.setPaused(this.paused);
  }

  releaseGameFromEditor() {
    this.showBedMarks(false);
    const root = this.playerSystem.root;
    if (root) this.cameraSystem.snapTo(root.position.x, root.position.z, root.position.y);
    if (!this.paused) return;
    this.pauseScreen.setSpeed(this.simSystem.speed);
    this.pauseScreen.show();
  }

  handleKey(evt) {
    if (!this.loaded) return;
    const typing = evt.target && (evt.target.tagName === 'INPUT' || evt.target.tagName === 'TEXTAREA' || evt.target.isContentEditable);
    if (this.introKey(evt)) return;
    if (this.chapterCard.open && !this.chapterCard.closing) {
      evt.preventDefault();
      if (!evt.repeat && !['Shift', 'Control', 'Alt', 'Meta'].includes(evt.key)) this.chapterCard.close();
      return;
    }
    if (this.sleep || this.runeTrip) {
      evt.preventDefault();
      return;
    }
    if (evt.key === 'F6' || (this.film && evt.key === 'Escape')) {
      evt.preventDefault();
      if (!evt.repeat) this.toggleFilm();
      return;
    }
    if (this.sleepWindow.handleKey(evt) || this.runeWindow.handleKey(evt)) {
      evt.preventDefault();
      return;
    }
    if (this.dialog.handleKey(evt)) {
      evt.preventDefault();
      return;
    }
    if (this.dialog.open) {
      if (!typing) evt.preventDefault();
      return;
    }
    if (this.dying) {
      if (evt.key !== 'Enter') evt.preventDefault();
      return;
    }
    if (evt.key === 'Escape' && this.saveSlots.open) {
      evt.preventDefault();
      this.saveSlots.close();
      return;
    }
    if (this.editor.active) {
      this.editor.handleKey(evt, typing);
      return;
    }
    if (this.optionsPanel.isOpen) {
      if (typing) return;
      evt.preventDefault();
      if (evt.key === 'Escape' || evt.key === 'o' || evt.key === 'O') this.optionsPanel.hide();
      return;
    }
    if ((evt.key === 'p' || evt.key === 'P') && !typing && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
      if (evt.repeat) return;
      evt.preventDefault();
      this.togglePause();
      return;
    }
    if (this.paused) {
      evt.preventDefault();
      if (evt.key === 'Escape' && !evt.repeat) this.togglePause();
      return;
    }
    if (this.picking && evt.key !== 'Escape' && evt.code !== 'Space') return;
    if (this.dialogueWindow.handleKey(evt)) {
      evt.preventDefault();
      return;
    }
    if (evt.key === 'Enter' && !typing && !evt.repeat && !this.dialogueWindow.open) {
      evt.preventDefault();
      this.playerSystem.releaseKeys();
      this.log.openChat();
      return;
    }
    if (evt.key === 'Escape') {
      evt.preventDefault();
      if (!this.closeOpenWindows() && !this.endFishing() && !this.cancelBolt() && !evt.repeat) this.togglePause();
      return;
    }
    if ((evt.key === 'o' || evt.key === 'O') && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      this.optionsPanel.toggle();
      return;
    }
    if (evt.key === 'F1') {
      evt.preventDefault();
      this.hud.toggleHelp();
      return;
    }
    if (evt.key === 'F2') {
      evt.preventDefault();
      this.toggleEditorMode();
      return;
    }
    if ((evt.key === 'i' || evt.key === 'I') && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      this.toggleCharacterPanel('gear');
      return;
    }
    if ((evt.key === 'c' || evt.key === 'C') && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      this.toggleCharacterPanel('stats');
      return;
    }
    if ((evt.key === 'b' || evt.key === 'B') && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      this.toggleJournalWindow('bestiary');
      return;
    }
    if ((evt.key === 'j' || evt.key === 'J') && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      this.toggleJournalWindow();
      return;
    }
    if ((evt.key === 'k' || evt.key === 'K') && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      this.toggleCharacterPanel('skills');
      return;
    }
    if ((evt.key === 'm' || evt.key === 'M') && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      this.toggleMapWindow();
      return;
    }
    if ((evt.key === 'v' || evt.key === 'V') && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      this.toggleCraftingWindow();
      return;
    }
    if (evt.key === 'g' || evt.key === 'G') {
      if (!evt.repeat) this.toggleGrid();
      evt.preventDefault();
      return;
    }
    if (evt.code === 'Space' && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      if (!evt.repeat) this.tryDodge();
      return;
    }
    if ((evt.key === 'x' || evt.key === 'X') && !typing) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey) return;
      evt.preventDefault();
      if (!evt.repeat) this.toggleWeapon();
      return;
    }
    if ((evt.key === 'n' || evt.key === 'N') && !evt.ctrlKey && !evt.metaKey && !evt.altKey && !typing) {
      if (!evt.repeat) {
        if (evt.shiftKey) this.nextWeather();
        else this.skipTime();
      }
      evt.preventDefault();
      return;
    }
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(evt.code);
    if (digit) {
      if (evt.ctrlKey || evt.metaKey || evt.altKey || typing) return;
      const index = (Number(digit[1]) + 9) % 10;
      const pointed = this.characterPanel.pointedBarItem();
      if (pointed) {
        evt.preventDefault();
        if (pointed.barKey && !evt.repeat) this.assignBarSlot(index, pointed.barKey);
        return;
      }
      const key = this.heldItemSystem.bar[index];
      if (!key) return;
      evt.preventDefault();
      if (this.playerSystem.climb) return;
      if (this.heldItemSystem.key === key && (!this.heldItemSystem.tool()?.offHand || this.playerSystem.offHandKey === key)) this.heldItemSystem.set(null);
      else this.selectTool(key);
      return;
    }
    if (evt.key === 'e' || evt.key === 'E') {
      if (evt.ctrlKey || evt.metaKey || evt.altKey || typing || !this.lootWindow.open) return;
      evt.preventDefault();
      if (!evt.repeat) this.takeAllLoot();
      return;
    }
    if (import.meta.env.DEV && evt.key === 'F3') {
      evt.preventDefault();
      if (evt.repeat) return;
      if (evt.shiftKey) this.toggleModelTags();
      else this.toggleStoryTest();
      return;
    }
    if (import.meta.env.DEV && evt.key === 'F4' && !typing) {
      evt.preventDefault();
      if (!evt.repeat) this.previewLockpick();
      return;
    }
    if (import.meta.env.DEV && evt.key === 'F8' && !typing) {
      evt.preventDefault();
      if (!evt.repeat) this.previewWeaponSkill(evt.shiftKey);
      return;
    }
    if (import.meta.env.DEV && evt.key === 'F10' && !typing) {
      evt.preventDefault();
      if (!evt.repeat) this.giveTestKit(evt.shiftKey);
      return;
    }
    if (evt.key === 'F5') {
      evt.preventDefault();
      this.doSave();
    }
    if (evt.key === 'F9') {
      evt.preventDefault();
      this.requestLoad();
    }
    if (evt.key === 'F7') {
      evt.preventDefault();
      this.toggleCollisionView();
    }
  }

  toggleCollisionView() {
    if (this.collisionView.active) {
      this.collisionView.hide();
      return;
    }
    const player = () => (this.playerSystem.root ? this.playerSystem.root.position : null);
    this.collisionView.show(this.buildingSystem.collisionShapes(), PLAYER_BODY.radius + PLAYER_BODY.margin, player);
  }

  toggleGrid() {
    return this.terrainSystem.toggleGrid();
  }

  skipTime() {
    const time = (this.dayNightSystem.getTime() + TIME_SKIP.hours / 24) % 1;
    this.dayNightSystem.setTime(time);
    this.refreshAmbient();
    this.refreshClock();
    this.hud.flashClock(`+${TIME_SKIP.hours} h → ${clockText(time)}`);
  }

  cellSurfaceAt(cx, cz) {
    const plane = this.editor.floorPlane(cx * CELL_SIZE, cz * CELL_SIZE);
    if (plane !== null) return plane;
    const deck = this.terrainSystem.bridgeDeckAt(cx * CELL_SIZE, cz * CELL_SIZE);
    if (deck !== null) return deck;
    return this.decorHidden ? this.terrainSystem.heightAt(cx * CELL_SIZE, cz * CELL_SIZE) : this.decoSystem.surfaceAt(cx, cz);
  }

  handleHover(cell) {
    this.hoverCell = cell;
    const pointedCell = this.editor.active && this.editor.mode.undergroundView ? null : this.pointedCell(cell);
    this.hoverDeco(pointedCell || null);
    if (!this.editor.active) {
      this.gridSystem.clearHoverCell();
      this.gridSystem.clearCreatureRadius();
      this.gridSystem.hideHologram();
      this.refreshHoverTooltip(pointedCell);
      return;
    }
    this.gridSystem.hideHologram();
    if (!cell) {
      this.editor.clearHoverReadout();
      return;
    }
    if (this.editor.mode.isWalkBrush) this.editor.hoverWalk();
    if (this.editor.mode.freePlacing) this.showFreePreview(cell);
    else {
      const preview = this.editor.mode.decoPreview(cell.cx, cell.cz);
      if (preview) this.gridSystem.showDecorPreview(preview.def, preview.items, cell.cx, cell.cz, this.cellSurfaceAt(cell.cx, cell.cz), 0, preview.key);
    }
    const mapMode = this.editor.mapMode;
    const hoverSpan = mapMode === 'height' ? this.editor.mode.heightStampSpan : mapMode === 'zone' ? this.editor.mode.brushSpan : 1;
    const hoverSurfaceAt = (cx, cz) => this.cellSurfaceAt(cx, cz);
    const erasing = Boolean(this.editor.mode.eraseKind) || this.editor.erasing;
    const underground = this.editor.mode.undergroundView;
    const onCaveFloor = underground && this.navigation.floorCells(this.editor.mode.floorLevel).has(cellKey(cell.cx, cell.cz));
    const playerSpot = this.editor.mode.isPlayerBrush ? this.editorPlayerSpot(cell, this.editor.mode.paintLevel) : null;
    if (playerSpot) this.gridSystem.showHoverSpot(playerSpot);
    else if (this.editor.mode.freePlacing || this.editor.mode.isWalkBrush || this.editor.mode.isInspectBrush) this.gridSystem.clearHoverCell();
    else if (underground && !onCaveFloor && mapMode === 'zone') this.gridSystem.clearHoverCell();
    else this.gridSystem.showHoverCell(cell.cx, cell.cz, hoverSurfaceAt, hoverSpan, erasing, onCaveFloor ? (x, z) => this.editor.floorPlane(x, z) : null);
    this.editor.syncCreatureRadius(cell);
    if (this.editor.mapMode === 'floors' || this.editor.mode.undergroundView) {
      this.editor.showFloorHoverReadout(cell);
      return;
    }
    if (this.editor.mapMode === 'area') {
      this.editor.showAreaPreview(this.editor.mode.getAreaSelection());
      if (this.editor.mode.hasAreaSelection) return;
      this.editor.showAreaHoverReadout(cell);
      return;
    }
    if (playerSpot) this.editor.showPlayerSpotReadout(playerSpot);
    else this.editor.showCellHoverReadout(cell);
  }

  editorPlaceSpot(cell) {
    if (!cell || !cell.point) return null;
    const level = this.editor.mode.paintLevel;
    const ray = level === 0 ? this.inputSystem.pointerRay() : null;
    let spot = null;
    if (ray) {
      let reach = Vector3.Distance(ray.origin, cell.point) + DECK_PICK_SLACK;
      const cutAway = this.inputSystem.seesThrough;
      const hit = this.buildingSystem.deckOnRay(ray.origin, ray.direction, this.editor.buildingView, cutAway);
      if (hit && hit.t <= reach) {
        spot = { x: hit.x, y: hit.y, z: hit.z, deck: hit.storey };
        reach = hit.t + DECK_PICK_SLACK;
      }
      const lifted = new Set(this.editor.mode.freeDraft.filter((item) => item.remove).map((item) => item.entry));
      const top = this.decoSystem.surfaceOnRay(ray.origin, ray.direction, lifted);
      if (top && top.t <= reach) return { x: top.x, y: top.y, z: top.z, deck: top.deck, surfaceY: top.y };
    }
    if (spot) return spot;
    const { x, z } = cell.point;
    return { x, y: this.terrainSystem.walkHeightAt(x, z, level), z, deck: null };
  }

  wallSpotAt(x, z, level) {
    return nearestWallSpot(this.wallFaces, x, z, level);
  }

  editorPointerRay() {
    return this.inputSystem.pointerRay();
  }

  buildingSpotOf(entry) {
    return this.buildingSystem.buildingSpot(entry);
  }

  previewBuildingMove(from, entry) {
    this.buildingSystem.previewMove(from, entry);
  }

  decoEntryHeight(entry) {
    return this.decoSystem.entryHeight(entry);
  }

  editorDeckUnder(x, z) {
    const found = this.buildingSystem.deckAt(x, z, this.editor.buildingView);
    return found ? found.storey : null;
  }

  showFreePreview(cell) {
    const mode = this.editor.mode;
    if (mode.buildingCarry) {
      if (mode.carryBuildingTo(cell.point)) this.previewBuildingMove(mode.buildingCarry.entry, mode.carriedBuilding());
      return;
    }
    const spot = this.editorPlaceSpot(cell);
    const erasing = this.editor.erasing && !mode.freeCarry && !mode.isMoveBrush;
    const picking = mode.isMoveBrush && !mode.freeCarry;
    const entry = erasing || picking ? mode.freeEraseAt(spot) : mode.freeEntry(spot);
    const def = entry ? getDecoration(entry.key) : null;
    if (!def) return;
    this.gridSystem.showDecorPreview(def, [decoPlacement(def, entry)], entry.cx, entry.cz, this.decoSystem.entryHeight(entry) + FREE_PREVIEW_LIFT, 0, entry.key);
    if (erasing) this.gridSystem.tintHologram(false);
  }

  showFreeDraft(draft) {
    const items = [];
    for (const { entry, remove } of draft || []) {
      const def = getDecoration(entry.key);
      if (!def) continue;
      const place = decoPlacement(def, entry);
      items.push({
        def,
        remove,
        x: entry.cx * CELL_SIZE + place.offsetX,
        y: this.decoSystem.entryHeight(entry) + FREE_PREVIEW_LIFT,
        z: entry.cz * CELL_SIZE + place.offsetZ,
        yaw: place.yaw,
        scale: place.scale,
      });
    }
    this.gridSystem.showDraftModels(items);
  }

  refreshHoverTooltip(cell) {
    if (this.creatureTooltipOn) return;
    if (!cell || !this.cellInSight(cell)) {
      this.tooltipPanel.hide();
      return;
    }
    const level = Number.isFinite(cell.level) ? cell.level : this.gatherSystem.levelOf();
    const ground = this.terrainSystem.walkHeightAt(cell.cx * CELL_SIZE, cell.cz * CELL_SIZE, level);
    const floorY = level === 0 ? this.pointedFloor(cell)?.y : null;
    const onFloor = Number.isFinite(floorY);
    const detail = `výška ${metersText(onFloor ? floorY : ground)}`;
    const at = cell.point ? { x: cell.point.x, y: onFloor ? floorY : cell.point.y, z: cell.point.z } : null;
    const deco = this.decoHighlight.labelAt(cell.cx, cell.cz, level, at);
    if (deco) {
      this.tooltipPanel.show(deco.label, detail);
      return;
    }
    const surfaceKey = this.playerOnSurface() && this.decoSystem.surfaceKeyAt ? this.decoSystem.surfaceKeyAt(cell.cx, cell.cz) : null;
    const surface = surfaceKey ? getDecoration(surfaceKey) : null;
    this.tooltipPanel.show(onFloor ? 'Podlaha' : surface ? surface.displayName : 'Země', detail);
  }

  handlePaintStart(cell) {
    if (!cell) return;
    if (this.editor.active) {
      this.editor.startPaint(cell);
      this.handleHover(cell);
      return;
    }
    this.handleCellClick(cell);
  }

  handlePaintMove(cell) {
    if (!cell) return;
    if (this.editor.active) {
      this.editor.movePaint(cell);
      this.handleHover(cell);
      return;
    }
  }

  handlePaintEnd() {
    if (this.editor.mode.selectsArea) this.editor.mode.finishAreaDrag();
    this.editor.endPaint();
  }

  isWalkableAt(x, z, level = 0) {
    return this.navigation.isWalkableAt(x, z, level);
  }

  stepLevel(fromX, fromZ, level, toX, toZ) {
    return this.navigation.stepLevel(fromX, fromZ, level, toX, toZ);
  }

  waterDepthAt(x, z) {
    return this.waterSystem ? this.waterSystem.depthAt(x, z) : 0;
  }

  waterDepthNowAt(x, z) {
    return this.waterSystem ? this.waterSystem.waveDepthAt(x, z) : 0;
  }

  rescuePlayerFromWater() {
    const player = this.playerSystem;
    if (!player || !player.ready || !player.root) return;
    const pos = player.root.position;
    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z) || player.level !== 0) return;
    if (this.terrainSystem && this.terrainSystem.bridgeDeckAt(pos.x, pos.z) !== null) return;
    if (this.onBuildingDeck(pos.x, pos.z, 0)) return;
    if (this.waterDepthAt(pos.x, pos.z) <= WADE_DEPTH) return;
    const best = this.navigation.nearestWalkable(pos.x, pos.z);
    if (best) player.apply({ x: best.x, z: best.z, facing: player.facing });
  }

  handleCellClick(cell) {
    if (!cell) return;
    if (!this.editor.active) return;
    this.editor.paintCell(cell.cx, cell.cz);
  }

  handleCellRightClick(cell) {
    if (!this.editor.active) {
      if (this.loaded && !this.paused && !this.boltThrow) this.cancelBolt();
      return;
    }
    if (!cell) return;
    this.editor.rightClickCell(cell);
    this.handleHover(cell);
  }

  markMapDirty() {
    return this.editor.markDirty();
  }

  refreshShadowReach(force = false) {
    this.lighting.refreshReach(this.viewCircle(), this.shadowsOn(), force, this.editorSaving);
  }


  onResize() {
    this.canvasRect = null;
    this.cameraSystem.onResize();
    this.applyUiOptions();
  }
}

Object.assign(GameScene.prototype, sceneWorldParts, sceneCombatParts, sceneGatheringParts, sceneStepsParts, sceneEquipmentParts, sceneCraftingParts, sceneFoodParts, scenePotionsParts, sceneProgressParts, sceneSurvivalParts, sceneSaveParts, sceneReloadParts, sceneMapParts, sceneSignsParts, sceneInspectParts, sceneCanopyParts, sceneQuestsParts, sceneRemarksParts, sceneIntroParts, sceneTalkParts, sceneTollParts, sceneBarksParts, sceneSeatsParts, sceneLadderParts, sceneSpellsParts, sceneBoltParts, sceneFishingParts, sceneLockpickParts, sceneAnglerParts, sceneCampLifeParts, sceneArcheryParts, sceneSkillsParts, sceneCharacterParts, sceneWeatherParts, sceneTorchParts, sceneTradeParts, sceneDurabilityParts, sceneDropParts, sceneNamedItemsParts, sceneStashParts, sceneSleepParts, sceneRunesParts, sceneHudTipsParts, sceneBleedParts, sceneEditorViewParts, sceneEditorWarmupParts, sceneIslandWarmupParts, sceneParticlesParts, sceneFilmParts, sceneStoryParts, sceneStoryTestParts, sceneSmallAnimalsParts);
