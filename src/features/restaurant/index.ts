export * from "./state/game-state";
export { parseSave } from "./state/save.schema";
export { parseDayInProgress, serializeDay, type DayInProgress } from "./state/day-in-progress";
export * from "./domain/stages";
export * from "./domain/floor.domain";
export * from "./domain/decor";
export * from "./domain/restaurant.domain";
export { planDay, closeDay } from "./domain/day.domain";
export * from "./domain/shop.domain";
export { DEALS_PER_DAY, dailyDeals, hasAffordableDeal, takeDeal, type Deal } from "./domain/deals.domain";
export { topProblem, type Problem, type ProblemFix, type ProblemId } from "./domain/problems.domain";
export { GOALS, TROPHIES, currentGoal, actOneComplete, claimGoals, claimTrophies, type Goal, type Trophy, type TrophyId } from "./domain/goals.domain";
export { MAX_SPOONS, SPOON_GUIDE, SPOON_NEEDS, bookInspector, spoonCheck, type SpoonBar, type SpoonCheck } from "./domain/spoons.domain";
export {
  ALL_CITIES, MAX_TRAINING, REGION_UNLOCKS, branchRoyalty, brandTarget, franchiseCost, franchiseStatus, franchiseUnlocked, hasBranch,
  openFranchise, regionOpen, totalRoyalties, trainFranchisees, trainingCost, type FranchiseStatus,
} from "./domain/franchise.domain";
export { BRANCH_QUIT_HAPPINESS, STAR_FLOOR, STRIKES_TO_LOSE, daysLeft, lossOf, type Loss, type LossReason } from "./domain/losing.domain";
export { autoPrep, expectedTomorrow, rollForecast, specialBoost, suggestedPlates, type Prep } from "./domain/prep.domain";
export { REQUEST_INFO, addHosting, type Hosting, autoHandle, planRequests, serviceMoney, settleRequests, type RequestInfo, type RequestKind, type ServiceRequest } from "./domain/requests.domain";
export { MAX_SKILL, TIRED, callBack, chefClassCost, isTired, onDuty, restChef, syncChefs, trainChef, workingStoves } from "./domain/chefs.domain";
export { PALENGKE_COST, PALENGKE_TASTE, PRICE_LEVELS, platesAvailable } from "./domain/prep.domain";
export { UPGRADES, floorHelp, getUpgrade, hasUpgrade, isUpgradeId, type FloorHelp, type Upgrade, type UpgradeId } from "./domain/upgrades.domain";
export { DINNER_RUSH, HOLIDAY_BOOST, LUNCH_RUSH, PAYDAY_BOOST, WEEKEND_BOOST, dateOf, dayDemandFactor, dayNote, monthName, partySizes, rushAt, rushTime, type DayKind, type GameDate, type Rush } from "./domain/calendar.domain";
