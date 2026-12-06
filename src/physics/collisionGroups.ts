// Rapier interaction groups: high 16 bits = memberships, low 16 = filter.
// The arcade chassis already has a locked vertical axis and explicit lateral
// grip/braking. Ground contact at its exactly tangent wheel colliders would
// redundantly constrain it and can create artificial static friction.
const floor = 1 << 0;
const obstacle = 1 << 1;
const cargo = 1 << 2;
const chassis = 1 << 3;
const carriage = 1 << 4;
const containment = 1 << 5;

function groups(member: number, filter: number): number {
  return ((member << 16) | filter) >>> 0;
}

export const collisionGroups = {
  floor: groups(floor, cargo | carriage),
  obstacle: groups(obstacle, cargo | chassis | carriage),
  cargo: groups(cargo, floor | obstacle | cargo | chassis | carriage | containment),
  chassis: groups(chassis, obstacle | cargo),
  carriage: groups(carriage, floor | obstacle | cargo),
  containment: groups(containment, cargo),
} as const;

// Mirrors Rapier's bilateral membership/filter check for contract tests.
export function groupsInteract(a: number, b: number): boolean {
  return Boolean(((a >>> 16) & (b & 0xffff)) && ((b >>> 16) & (a & 0xffff)));
}
