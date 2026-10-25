export type MeaningfulDetailCounts = {
  profiles: number;
  relatedPeople: number;
  lifeEvents: number;
  preferences: number;
  followUps: number;
};

export function hasMeaningfulDetailCounts(counts: MeaningfulDetailCounts): boolean {
  return Object.values(counts).some((count) => count > 0);
}
