// Curated Muggu & Rangoli Contests + Daily Streak Arena Data

export const CONTEST_TYPES = [
  { id: 'all', labelKey: 'typeAll' },
  { id: 'hourly', labelKey: 'typeHourly' },
  { id: 'sankranthi', labelKey: 'typeSankranthi' },
  { id: 'daily', labelKey: 'typeDaily' }
];

export const INITIAL_CONTESTS = [
  {
    id: 'hourly-sprint',
    type: 'hourly',
    title: '3-Hourly Muggu Contest',
    titleTelugu: '3 గంటలకో ముగ్గు పోటీ',
    edition: '4 Shows a Day',
    theme: 'Judged 4 times daily — 9 AM, 12 PM, 3 PM & 6 PM',
    description: 'Four 3-hourly contest rounds every day, judged like movie-theater shows.',
    status: 'Active',
    deadline: null,
    totalPrize: '₹300',
    prizeDetails: '₹300 prize for each of the 4 daily 3-hourly rounds.',
    organizer: 'muggu Community',
    categories: ['Chukkala Muggu', 'Sikku / Melikalu', 'Digital Studio Art'],
    rules: [
      '4 contests every day (9 AM, 12 PM, 3 PM & 6 PM).',
      'Judged every 3 hours — ₹300 prize per round.',
      'Upload a real muggu photo or draw live on canvas.'
    ],
    showTimes: ['9 AM', '12 PM', '3 PM', '6 PM'],
    coverGradient: 'from-amber-500 via-orange-500 to-yellow-600',
    icon: 'Clock',
    entriesCount: 18
  },
  {
    id: 'sankranti-2026',
    type: 'sankranthi',
    title: 'Sankranthi Maha Muggu',
    titleTelugu: 'సంక్రాంతి మహా ముగ్గుల పోటీలు',
    edition: 'Annual State Festival',
    theme: 'Harvest, Sun God (Surya Bhagavan) & Gobbemmalu',
    description: '',
    status: 'Active',
    deadline: '2027-01-16T23:59:59',
    totalPrize: null,
    prizeTiers: [
      { rankKey: 'prize1st', amount: '₹10,000' },
      { rankKey: 'prize2nd', amount: '₹3,000' },
      { rankKey: 'prize3rd', amount: '₹1,000' }
    ],
    prizeDetails: '',
    organizer: 'Andhra-Telangana Heritage Arts Council',
    categories: ['Chukkala Muggu', 'Sikku / Melikalu', 'Ratham / Chariot', 'Freehand Color Rangoli'],
    rules: [
      'Take 2 photos: 1 halfway, 1 finished.',
      'Draw on canvas entries are accepted.'
    ],
    coverGradient: 'from-amber-600 via-orange-600 to-red-700',
    icon: 'Sun',
    entriesCount: 38
  },
  {
    id: 'daily-streak',
    type: 'daily',
    isDailyStreak: true,
    title: 'Daily Streak — Morning Muggu',
    titleTelugu: 'రోజువారీ ముగ్గు స్ట్రీక్',
    edition: 'Everyday Ritual & Feed',
    theme: 'Share your daily doorstep or digital muggu and keep your streak alive',
    description: 'Post your everyday muggu to the community feed without formal contest rules and build your daily streak.',
    status: 'Active',
    deadline: null,
    totalPrize: 'Streak Badge',
    prizeDetails: 'Build 7, 14 & 30-day streaks to earn featured Weekly Streak Star recognition.',
    organizer: 'muggu Community',
    categories: ['Daily Streak', 'Chukkala Muggu', 'Sikku / Melikalu', 'Freehand Color Rangoli', 'Digital Studio Art'],
    rules: [
      'Share any daily courtyard photo or digital muggu drawing.',
      'One post per day keeps your Daily Streak flame alive.',
      'Appears in the community Feed under Daily Streak.'
    ],
    coverGradient: 'from-amber-500 via-yellow-500 to-orange-500',
    icon: 'Flame',
    entriesCount: 64
  }
];

export const ENTRY_IMAGE_MAP = {
  'entry-0': '/src/assets/images/muggu_daily_morning_1797315567830.jpg',
  'entry-1': '/assets/aistudio/Gemini_Generated_Image_ajf1zjajf1zjajf1_3d7bdbc2.png',
  'entry-2': '/src/assets/images/muggu_lotus_courtyard_1797315566025.jpg',
  'entry-3': '/src/assets/images/muggu_sankranti_ratham_1797315565042.jpg',
  'entry-4': '/src/assets/images/muggu_sikku_knot_1797315570498.jpg',
  'entry-5': '/src/assets/images/muggu_sankranti_ratham_1797315565042.jpg'
};

export const INITIAL_ENTRIES = [
  {
    id: 'entry-0',
    contestId: 'daily-streak',
    isDailyStreak: true,
    streakDay: 14,
    title: 'Morning Doorstep 5-Dot Star Muggu',
    titleTelugu: 'ఉదయపు వాకిలి చుక్కల ముగ్గు',
    artistName: 'Lakshmi Narasimhan',
    location: 'Guntur, AP',
    category: 'Daily Streak',
    dotSpec: '5 to 1 Diamond',
    imageUrl: ENTRY_IMAGE_MAP['entry-0'],
    description: 'Drawn right after sunrise with fine rice flour, turmeric, and kumkum at the main threshold to keep a 14-day morning streak alive.',
    materialsUsed: 'Rice flour, turmeric, kumkum, clay diya',
    votes: 63,
    isWinner: null,
    createdAt: '2026-12-14T06:25:00'
  },
  {
    id: 'entry-1',
    contestId: 'hourly-sprint',
    title: "Amma's Vintage Brahma Mudi - 5 to 1 Sikku",
    titleTelugu: 'అమ్మ దాచిన బ్రహ్మముడి మెలిక ముగ్గు',
    artistName: 'Smt. Sarada Devi & Sai Krishna',
    location: 'Rajahmundry, Andhra Pradesh',
    category: 'Sikku / Melikalu',
    dotSpec: '5 to 1 Interlaced (Sandhu Chukkalu)',
    imageUrl: ENTRY_IMAGE_MAP['entry-1'],
    description: 'Recreated from a cherished handwritten notebook scrap handed down through generations. A continuous fluid loop that weaves through a 5-to-1 diamond interlaced dot grid with perfect bilateral harmony.',
    materialsUsed: 'Rice powder (Biyyapu Pindi), Geru / Kaavi border',
    votes: 142,
    juryScore: {
      symmetry: 9.6,
      precision: 9.4,
      colorHarmony: 8.8,
      creativity: 9.5,
      total: 37.3,
      notes: 'Authentic heritage knot. Fluid continuous looping with classic vintage provenance.'
    },
    isWinner: 'Gold Trophy Winner',
    createdAt: '2026-12-12T10:15:00'
  },
  {
    id: 'entry-2',
    contestId: 'sankranti-2026',
    title: 'Asta Lakshmi Lotus Chukkala Muggu',
    titleTelugu: 'అష్టలక్ష్మి కమలాల చుక్కల ముగ్గు',
    artistName: 'Pravallika Rao',
    location: 'Vijayawada, AP',
    category: 'Chukkala Muggu',
    dotSpec: '15 x 15 Straight Grid (Ner Chukkalu)',
    imageUrl: ENTRY_IMAGE_MAP['entry-2'],
    description: 'An intricate 8-fold symmetrical lotus mandala drawn on a swept stone courtyard floor with marigold petals and brass oil lamps at the perimeter.',
    materialsUsed: 'Coarse rice flour, marigold petals, kumkum, turmeric',
    votes: 98,
    juryScore: {
      symmetry: 9.2,
      precision: 9.0,
      colorHarmony: 9.6,
      creativity: 8.9,
      total: 36.7,
      notes: 'Exceptional center symmetry and vibrant petal placement.'
    },
    isWinner: null,
    createdAt: '2026-12-12T14:30:00'
  },
  {
    id: 'entry-3',
    contestId: 'sankranti-2026',
    title: 'Suryodayam - Royal Sankranti Ratham',
    titleTelugu: 'సూర్యోదయం - సంక్రాంతి రథం ముగ్గు',
    artistName: 'Padma & Lavanya K.',
    location: 'Warangal, Telangana',
    category: 'Ratham / Chariot',
    dotSpec: '21 to 1 Interlaced (Sandhu Chukkalu)',
    imageUrl: ENTRY_IMAGE_MAP['entry-3'],
    description: 'A grand chariot flanked by ceremonial ropes, twin dotted wheels, and flying pennants symbolizing Surya Bhagavan crossing into Makara Rasi.',
    materialsUsed: 'Rice flour, bright Kaavi, vermilion, powdered brick',
    votes: 115,
    juryScore: {
      symmetry: 9.1,
      precision: 9.3,
      colorHarmony: 9.0,
      creativity: 9.4,
      total: 36.8,
      notes: 'Magnificent chariot ropes and wheel details.'
    },
    isWinner: null,
    createdAt: '2026-12-11T09:40:00'
  },
  {
    id: 'entry-4',
    contestId: 'hourly-sprint',
    title: 'Navagraha 9-Dot Continuous Endless Loop',
    titleTelugu: 'నవగ్రహ అఖండ మెలిక ముగ్గు',
    artistName: 'Bhavani Sankaran',
    location: 'Chennai / Hyderabad',
    category: 'Sikku / Melikalu',
    dotSpec: '7 to 1 Interlaced Knot',
    imageUrl: ENTRY_IMAGE_MAP['entry-4'],
    description: 'Drawn in a single continuous stroke without lifting the hand, featuring interlaced cornerstones and kaavi terracotta borders.',
    materialsUsed: 'Raw rice flour and terracotta Kaavi wash',
    votes: 84,
    juryScore: {
      symmetry: 9.5,
      precision: 9.2,
      colorHarmony: 8.7,
      creativity: 9.1,
      total: 36.5,
      notes: 'Mathematical mastery in loop continuity.'
    },
    isWinner: null,
    createdAt: '2026-12-10T16:20:00'
  },
  {
    id: 'entry-5',
    contestId: 'sankranti-2026',
    title: 'Tirumala Garuda Ratham with Gobbemma',
    titleTelugu: 'తిరుమల గరుడ రథం మరియు గొబ్బెమ్మలు',
    artistName: 'K. Meenakshi',
    location: 'Tirupati, AP',
    category: 'Ratham / Chariot',
    dotSpec: '11 x 11 Straight Grid',
    imageUrl: ENTRY_IMAGE_MAP['entry-5'],
    description: 'Chariot muggu decorated for Dhanurmasam mornings with bold red terracotta accents and dotted wheels.',
    materialsUsed: 'Natural rice flour, Kaavi, turmeric',
    votes: 76,
    juryScore: {
      symmetry: 8.9,
      precision: 8.8,
      colorHarmony: 9.3,
      creativity: 9.0,
      total: 36.0,
      notes: 'Rich cultural essence and festival authenticity.'
    },
    isWinner: 'Silver Medalist',
    createdAt: '2026-12-09T11:00:00'
  }
];

export const MUGGU_CATEGORIES = [
  'Daily Streak',
  'Chukkala Muggu',
  'Sikku / Melikalu',
  'Ratham / Chariot',
  'Freehand Color Rangoli',
  'Digital Studio Art'
];
