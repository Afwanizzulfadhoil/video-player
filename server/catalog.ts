import { VideoItem } from '../src/shared/types.ts';

export const VIDEO_CATALOG: VideoItem[] = [
  {
    id: 'vid-whispering-canopy',
    title: 'Whispering Canopy',
    director: 'Soren Lindqvist',
    year: 2024,
    durationSec: 596,
    durationLabel: '09:56',
    category: 'Animation',
    rating: 'G',
    isAdult: false,
    advisory: 'All ages',
    synopsis:
      'An enchanted woodland tale following curious forest creatures as golden morning light awakens an ancient oak sanctuary.',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    thumbnailUrl: '/src/assets/images/thumb_forest_animation_1796717617563.jpg',
    posterPalette: {
      bgFrom: '#16281E',
      bgTo: '#0A120E',
      accent: '#EAB308',
      code: 'KV-01',
    },
    chapters: [
      { timeSec: 0, label: 'Dawn in the Clearing' },
      { timeSec: 140, label: 'Woodland Visitors' },
      { timeSec: 360, label: 'Canopy Chase' },
    ],
  },
  {
    id: 'vid-pelagic-bioluminescence',
    title: 'Pelagic Bioluminescence',
    director: 'Dr. Maya Takahashi',
    year: 2025,
    durationSec: 653,
    durationLabel: '10:53',
    category: 'Nature',
    rating: 'G',
    isAdult: false,
    advisory: 'All ages · Educational',
    synopsis:
      'Submersible field recordings descending 900 meters into sunlit pelagic canyons where drifting jellyfish illuminate the water column.',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    thumbnailUrl: '/src/assets/images/thumb_ocean_odyssey_1796717618245.jpg',
    posterPalette: {
      bgFrom: '#0F243D',
      bgTo: '#070E19',
      accent: '#38BDF8',
      code: 'KV-02',
    },
    chapters: [
      { timeSec: 0, label: 'Sunlight Zone Descent' },
      { timeSec: 190, label: 'Twilight Canyon' },
      { timeSec: 420, label: 'Living Light' },
    ],
  },
  {
    id: 'vid-summit-above-clouds',
    title: 'Summit Above the Clouds',
    director: 'Elena Vance',
    year: 2025,
    durationSec: 15,
    durationLabel: '00:15',
    category: 'Nature',
    rating: 'PG',
    isAdult: false,
    advisory: 'Mild alpine peril',
    synopsis:
      'A high-altitude photographic expedition traversing jagged granite ridges above a sea of morning cloud inversion.',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    thumbnailUrl: '/src/assets/images/thumb_alpine_ascent_1796717616054.jpg',
    posterPalette: {
      bgFrom: '#2C2118',
      bgTo: '#0E0B09',
      accent: '#F59E0B',
      code: 'KV-03',
    },
    chapters: [
      { timeSec: 0, label: 'First Light on Ridge' },
      { timeSec: 7, label: 'Cloud Sea Crossing' },
    ],
  },
  {
    id: 'vid-solaris-horizon',
    title: 'Solaris Horizon: Station One',
    director: 'Kenji Watanabe',
    year: 2025,
    durationSec: 15,
    durationLabel: '00:15',
    category: 'Sci-Fi',
    rating: 'PG',
    isAdult: false,
    advisory: 'Mild sci-fi action',
    synopsis:
      'Aboard the first centrifugal research ring in low Earth orbit, crews prepare docking maneuvers before orbital sunrise.',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    thumbnailUrl: '/src/assets/images/thumb_orbital_station_1796717616645.jpg',
    posterPalette: {
      bgFrom: '#131C30',
      bgTo: '#070A12',
      accent: '#60A5FA',
      code: 'KV-04',
    },
    chapters: [
      { timeSec: 0, label: 'Orbital Sunrise' },
      { timeSec: 8, label: 'Ring Stabilization' },
    ],
  },
  {
    id: 'vid-coastal-monolith',
    title: 'Coastal Monolith: Concrete & Cedar',
    director: 'Henrik Solberg',
    year: 2024,
    durationSec: 15,
    durationLabel: '00:15',
    category: 'Architecture',
    rating: 'G',
    isAdult: false,
    advisory: 'All ages',
    synopsis:
      'An architectural monograph examining cantilevered board-formed concrete and warm cedar joinery along North Atlantic cliffs.',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
    thumbnailUrl:
      '/src/assets/images/thumb_architectural_glass_1796717617792.jpg',
    posterPalette: {
      bgFrom: '#222126',
      bgTo: '#0B0B0D',
      accent: '#D97706',
      code: 'KV-05',
    },
    chapters: [
      { timeSec: 0, label: 'Cliffside Approach' },
      { timeSec: 7, label: 'Dusk Hearth' },
    ],
  },
  {
    id: 'vid-midnight-shinjuku',
    title: 'Midnight Rain in Shinjuku',
    director: 'Akira Morimoto',
    year: 2025,
    durationSec: 888,
    durationLabel: '14:48',
    category: 'Mature',
    rating: '18+',
    isAdult: true,
    advisory: '18+ Mature noir themes · Strong intensity',
    synopsis:
      'An adult neo-noir thriller tracing a private investigator through rain-soaked back alleys after a classified reel disappears.',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    thumbnailUrl: '/src/assets/images/thumb_neon_cyber_noir_1796717617148.jpg',
    posterPalette: {
      bgFrom: '#2F1119',
      bgTo: '#090608',
      accent: '#E11D48',
      code: 'KV-06',
    },
    chapters: [
      { timeSec: 0, label: 'Rain on Neon' },
      { timeSec: 260, label: 'The Alleyway Drop' },
      { timeSec: 590, label: 'Final Confrontation' },
    ],
  },
  {
    id: 'vid-tears-of-steel',
    title: 'Tears of Steel: Amsterdam 2099',
    director: 'Ian Hubert',
    year: 2024,
    durationSec: 734,
    durationLabel: '12:14',
    category: 'Sci-Fi',
    rating: 'PG-13',
    isAdult: false,
    advisory: 'Sci-fi combat · Intense sequences',
    synopsis:
      'Forty years after a cybernetic uprising in Amsterdam, a team of engineers attempts one final memory reconstruction inside the Oude Kerk.',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    posterPalette: {
      bgFrom: '#1D222B',
      bgTo: '#0A0B0F',
      accent: '#F43F5E',
      code: 'KV-07',
    },
    chapters: [
      { timeSec: 0, label: 'The Bridge Memory' },
      { timeSec: 240, label: 'Neural Lock' },
      { timeSec: 510, label: 'Oude Kerk Stand' },
    ],
  },
  {
    id: 'vid-highland-ridge',
    title: 'Highland Ridge Expedition',
    director: 'Claire Beaumont',
    year: 2023,
    durationSec: 15,
    durationLabel: '00:15',
    category: 'Nature',
    rating: 'PG-13',
    isAdult: false,
    advisory: 'Extreme terrain · Mild language',
    synopsis:
      'Wilderness endurance cinematographers track storm fronts across volcanic basalt plateaus in late autumn.',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    posterPalette: {
      bgFrom: '#291D16',
      bgTo: '#0C0908',
      accent: '#FB923C',
      code: 'KV-08',
    },
    chapters: [
      { timeSec: 0, label: 'Basalt Plateau' },
      { timeSec: 8, label: 'Storm Front' },
    ],
  },
  {
    id: 'vid-after-hours-velvet',
    title: 'After Hours: Velvet Noir',
    director: 'Mateo Navarro',
    year: 2025,
    durationSec: 15,
    durationLabel: '00:15',
    category: 'Mature',
    rating: '18+',
    isAdult: true,
    advisory: '18+ Adult drama · Restricted themes',
    synopsis:
      'A late-night chamber drama set inside an underground jazz lounge as rival art collectors negotiate over a forged masterwork.',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    posterPalette: {
      bgFrom: '#2C121D',
      bgTo: '#090609',
      accent: '#E11D48',
      code: 'KV-09',
    },
    chapters: [
      { timeSec: 0, label: 'Midnight Set' },
      { timeSec: 8, label: 'Velvet Ledger' },
    ],
  },
];
