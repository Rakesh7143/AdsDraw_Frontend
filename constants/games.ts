// Mini-game catalog: names, artwork colours and how-to text shown in the app.
// Rules, stages and coin rewards come from the server (CODE/app/games.py); the slugs must match.

export type GameMeta = {
  slug: string;
  name: string;
  tagline: string;
  /** MaterialCommunityIcons name */
  icon: string;
  colors: [string, string];
  howTo: string[];
  maps?: { key: string; label: string; colors: [string, string] }[];
};

export const GAMES: GameMeta[] = [
  {
    slug: 'dune-drift-derby',
    name: 'Dune Drift Derby',
    tagline: 'Buggy race · 3 maps · beat 5 rivals',
    icon: 'car-sports',
    colors: ['#FF8A1E', '#E0352B'],
    howTo: [
      'Hold the left or right side of the screen to steer.',
      'Drive over blue pads for a speed boost.',
      'Leaving the road or bumping a rival slows you down.',
      'Finish the 2-lap race in 1st place to win.',
    ],
    maps: [
      { key: 'coral-coast', label: 'Coral Coast', colors: ['#1E9BFF', '#F3D98F'] },
      { key: 'ember-canyon', label: 'Ember Canyon', colors: ['#E2543C', '#FFC66B'] },
      { key: 'midnight-bay', label: 'Midnight Bay', colors: ['#1B1454', '#FF3DF0'] },
    ],
  },
  {
    slug: 'throttle-trail',
    name: 'Throttle Trail',
    tagline: 'Bike run · dodge highway traffic',
    icon: 'motorbike',
    colors: ['#FF4D6D', '#7A1FA2'],
    howTo: [
      'Hold the left or right side of the screen to steer.',
      'Your speed keeps climbing, so plan your gaps early.',
      'Squeeze past a car for a "close call" bonus.',
      'You have 3 lives. Reach the checkpoint distance to win.',
    ],
  },
  {
    slug: 'sixer-storm',
    name: 'Sixer Storm',
    tagline: 'Cricket chase · beat the clock',
    icon: 'cricket',
    colors: ['#1F9A4A', '#0B4F6C'],
    howTo: [
      'Tap to swing when the ball reaches the bat.',
      'Watch the ring close: perfect timing is a SIX, good timing a FOUR.',
      'Slower balls are there to fool you. Miss a straight one and you are bowled.',
      'Chase the target before 60 seconds or 3 wickets run out.',
    ],
  },
  {
    slug: 'feather-glide',
    name: 'Feather Glide',
    tagline: 'Bird flight · thread the rock gates',
    icon: 'bird',
    colors: ['#2F9BFF', '#FFB000'],
    howTo: [
      'Tap to flap. Let go to glide down.',
      'Fly through the gap between the rock spires.',
      'Blue feathers are worth extra points.',
      'Clear every gate to win.',
    ],
  },
  {
    slug: 'hoop-blitz',
    name: 'Hoop Blitz',
    tagline: 'Basketball · 45-second shootout',
    icon: 'basketball',
    colors: ['#F47A1C', '#5B21B6'],
    howTo: [
      'Swipe up from the ball to shoot. A longer swipe is a harder throw.',
      'The hoop moves, so aim where it is going.',
      'A clean swish scores 3, any other basket 2.',
      'Beat the target score before the buzzer.',
    ],
  },
  {
    slug: 'block-summit',
    name: 'Block Summit',
    tagline: 'Tower stacking · perfect your timing',
    icon: 'office-building',
    colors: ['#35C2FF', '#3B5BDB'],
    howTo: [
      'Tap to drop the sliding block onto the tower.',
      'Anything hanging over the edge is cut off.',
      'A perfect drop keeps the full width.',
      'Reach the goal height without missing the tower.',
    ],
  },
  {
    slug: 'star-sweep',
    name: 'Star Sweep',
    tagline: 'Space shooter · clear every wave',
    icon: 'rocket-launch',
    colors: ['#7C3AED', '#0B1038'],
    howTo: [
      'Drag to move your ship. It fires by itself.',
      'Destroy asteroids and drones, and dodge drone fire.',
      'Green x2 drops give a double shot for a few seconds.',
      'You have 3 lives. Clear all the waves to win.',
    ],
  },
];

export const gameMeta = (slug: string) => GAMES.find((g) => g.slug === slug);
