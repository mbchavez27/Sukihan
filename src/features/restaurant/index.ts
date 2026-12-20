export * from "./state/game-state";
export { parseSave } from "./state/save.schema";
export * from "./domain/stages";
export * from "./domain/decor";
export * from "./domain/restaurant.domain";
export { planDay, closeDay } from "./domain/day.domain";
export * from "./domain/shop.domain";
export { topProblem, type Problem, type ProblemFix, type ProblemId } from "./domain/problems.domain";
export { GOALS, TROPHIES, currentGoal, actOneComplete, claimGoals, claimTrophies, type Goal, type Trophy, type TrophyId } from "./domain/goals.domain";
export { MAX_SPOONS, SPOON_GUIDE, SPOON_NEEDS, bookInspector, spoonCheck, type SpoonBar, type SpoonCheck } from "./domain/spoons.domain";
export {
  ALL_CITIES, MAX_TRAINING, REGION_UNLOCKS, branchRoyalty, brandTarget, franchiseCost, franchiseStatus, franchiseUnlocked, hasBranch,
  openFranchise, regionOpen, totalRoyalties, trainFranchisees, trainingCost, type FranchiseStatus,
} from "./domain/franchise.domain";
export { BRANCH_QUIT_HAPPINESS, STAR_FLOOR, STRIKES_TO_LOSE, daysLeft, lossOf, type Loss, type LossReason } from "./domain/losing.domain";
