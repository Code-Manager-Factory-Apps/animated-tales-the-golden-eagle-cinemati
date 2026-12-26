import { EAGLE_STORY } from './eagle.js';

export const STORY = EAGLE_STORY;
export const N = STORY.chapters.length;
export const SAVE = 'animated-tales:eagle:v1';

export const CAM = {
  oath: { pos: [1, 1.66, 4], target: [0, 1.43, 0] },
  face: { pos: [0.32, 1.66, 1.48], target: [0, 1.57, 0] },
  field: { pos: [-3, 2.4, 6], target: [0, 1, -1] },
  river: { pos: [3, 1.8, 5], target: [0, 1, -2] },
  tent: { pos: [-1, 1.52, 3], target: [0, 1.32, 0] },
};

export const MAT = {
  skin: 0xb77955,
  shadow: 0x794634,
  iron: 0x727578,
  brass: 0xb58a43,
  wool: 0x862d24,
  hide: 0x523329,
};

const shotDetails = [
  ['The Oath of Bronze', 'oath', 'Viminacium parade ground', 'A recruit answers the sacramentum beside the eagle standard', 'rain', 'rain', 'dusk'],
  ['The Wet Trench', 'field', 'North rampart ditch', 'A tent group cuts a waterlogged trench through winter clay', 'rain', 'camp', 'sundown'],
  ['The First Watch', 'river', 'Willow ford watchtower', 'A silent skiff emerges from the river fog below the tower', 'river', 'wind', 'midnight'],
  ['Iron at the Ford', 'field', 'Ister gravel bank', 'A shield line collides with riders in the shallows', 'battle', 'battle', 'daybreak'],
  ['The Quartermaster’s Scales', 'tent', 'Viminacium stone granary', 'A soldier confronts a quartermaster over altered barley tallies', 'camp', 'camp', 'high summer'],
  ['The Broken Shield-Wall', 'field', 'Carpi ravine', 'A broken column reforms beneath a ridge of burning logs', 'battle', 'battle', 'autumn noon'],
  ['The Vine-Staff', 'face', 'Third-century barracks street', 'A newly appointed optio inspects a veteran in the morning ranks', 'camp', 'camp', 'morning'],
  ['The Tribune’s Supper', 'tent', 'Gallus’s stone quarters', 'A wax muster-roll lies between an optio and a tribune', 'camp', 'camp', 'winter night'],
  ['The Salt-Marsh Ambush', 'field', 'Tisza marsh causeway', 'A burning timber wagon blocks a causeway under arrow fire', 'battle', 'battle', 'spring morning'],
  ['The Mutiny of the Ninth Cohort', 'field', 'Singidunum Eagle shrine', 'Torch-bearing soldiers surround the shrine and wine cellar', 'battle', 'battle', 'winter dusk'],
  ['Before the Eagle', 'oath', 'Viminacium Eagle shrine', 'The legion gathers before the standard for a reckoning', 'camp', 'wind', 'overcast morning'],
  ['The Siege of Drubeta', 'field', 'Drubeta timber walls', 'Siege engines and shielded cohorts close on a frontier fort', 'battle', 'battle', 'smoke-grey noon'],
  ['The Envoy from Rome', 'tent', 'Legate’s command pavilion', 'A Palatine envoy delivers a sealed imperial dispatch', 'camp', 'wind', 'late afternoon'],
  ['The Night of the Red Snow', 'river', 'Ister winter bank', 'A midnight alarm catches the century beneath red-lit snowfall', 'battle', 'wind', 'midnight'],
  ['The Crossing of the Frozen Ister', 'river', 'Frozen Ister crossing', 'A legion advances across cracking river ice in a blizzard', 'battle', 'wind', 'pre-dawn'],
  ['The Field of Eagles', 'field', 'Northern frontier battlefield', 'The eagle standard rises as opposing battle lines meet', 'battle', 'battle', 'grey dawn'],
  ['The General’s Tent', 'tent', 'Imperial campaign headquarters', 'A general weighs the veteran’s report beside a campaign map', 'camp', 'wind', 'evening'],
  ['The Final Standard', 'oath', 'Frontier standard ground', 'The final standard is raised before the veteran’s last choice', 'triumph', 'triumph', 'golden hour'],
];

export const SHOTS = shotDetails.map(([title, camera, place, action, weather, sound, hour], i) => ({
  i,
  id: title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  title,
  camera,
  place,
  action,
  weather,
  hour,
  sound,
}));
