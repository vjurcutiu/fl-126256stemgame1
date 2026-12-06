// C01 presentation metadata only. C02 introduces the typed asset catalog;
// C03 replaces disabled concept cards with real, mount-validated assets.
export const workshopCategories = [
  { id: 'wheels', label: 'Wheels', options: [
    { name: 'Workhorse', subtitle: 'Classic wheels' },
    { name: 'Mud Munchers', subtitle: 'Chunky treads' },
    { name: 'Neon Rollers', subtitle: 'Sci-fi rims' },
  ] },
  { id: 'forks', label: 'Forks', options: [
    { name: 'Steel Twins', subtitle: 'Classic forks' },
    { name: 'Robo Claws', subtitle: 'Robot-inspired' },
    { name: 'Brick Lifts', subtitle: 'Toy-block style' },
  ] },
  { id: 'cabin', label: 'Cabin', options: [
    { name: 'Workshop Cage', subtitle: 'Classic cabin' },
    { name: 'Bubble Pilot', subtitle: 'Rounded cockpit' },
    { name: 'Bot Head', subtitle: 'Friendly robot' },
  ] },
  { id: 'body', label: 'Body', options: [
    { name: 'Yard Worker', subtitle: 'Classic body' },
    { name: 'Block Builder', subtitle: 'Toy-block panels' },
    { name: 'Space Tug', subtitle: 'Futuristic shell' },
  ] },
  { id: 'rear', label: 'Rear', options: [
    { name: 'Counterweight', subtitle: 'Classic rear' },
    { name: 'Power Cell', subtitle: 'Battery housing' },
    { name: 'Turbo Buddy', subtitle: 'Decorative boosters' },
  ] },
] as const;

export type WorkshopCategoryId = typeof workshopCategories[number]['id'];
