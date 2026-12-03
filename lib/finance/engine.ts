import type {
  Expense,
  FinanceState,
  FinancialProjection,
  IncomeEvent,
  ProjectionPoint,
  SafeWeeklyBreakdown,
  UpcomingEvent
} from "@/types/finance";
import { addDays, asDate, eachWeek, expandRecurringDates, toISODate, weeksBetween } from "./dates";
import { budgetImpact, spendingSinceBalance, weekProgress } from "./spending";

interface CashEvent {
  id: string;
  date: string;
  name: string;
  amount: number;
  kind: "income" | "expense";
  required: boolean;
  category: UpcomingEvent["category"];
}

/** Semester health is "On Track" when the plan ends at least this far above the goal. */
export const HEALTH_CUSHION = 750;

function withinWindow(date: string, start: string, end: string) {
  const value = asDate(date).getTime();
  return value >= asDate(start).getTime() && value <= asDate(end).getTime();
}

function incomeEvents(income: IncomeEvent, windowStart: string, windowEnd: string): CashEvent[] {
  if (!income.guaranteed) return [];

  if (!income.recurring) {
    if (!withinWindow(income.startDate, windowStart, windowEnd)) return [];
    return [
      {
        id: income.id,
        date: income.startDate,
        name: income.name,
        amount: income.amount,
        kind: "income",
        required: false,
        category: "Income"
      }
    ];
  }

  const endDate = income.endDate ?? windowEnd;
  return expandRecurringDates(income.startDate, endDate, income.frequency ?? "monthly", windowStart, windowEnd).map(
    (date, index) => ({
      id: `${income.id}-${index}`,
      date,
      name: income.name,
      amount: income.amount,
      kind: "income" as const,
      required: false,
      category: "Income" as const
    })
  );
}

function expenseEvents(expense: Expense, windowStart: string, windowEnd: string): CashEvent[] {
  if (!expense.recurring) {
    if (!withinWindow(expense.startDate, windowStart, windowEnd)) return [];
    return [
      {
        id: expense.id,
        date: expense.startDate,
        name: expense.name,
        amount: -expense.amount,
        kind: "expense",
        required: expense.required,
        category: expense.category
      }
    ];
  }

  const endDate = expense.endDate ?? windowEnd;
  return expandRecurringDates(expense.startDate, endDate, expense.frequency ?? "monthly", windowStart, windowEnd).map(
    (date, index) => ({
      id: `${expense.id}-${index}`,
      date,
      name: expense.name,
      amount: -expense.amount,
      kind: "expense" as const,
      required: expense.required,
      category: expense.category
    })
  );
}

export function listFutureEvents(state: FinanceState): CashEvent[] {
  const { currentDate, endDate } = state.semester;
  const events = [
    ...state.incomes.flatMap((income) => incomeEvents(income, currentDate, endDate)),
    ...state.expenses.flatMap((expense) => expenseEvents(expense, currentDate, endDate))
  ];

  return events.sort((a, b) => asDate(a.date).getTime() - asDate(b.date).getTime());
}

/** When checking was entered. Demo plans and plans from before this was tracked count it as of today. */
function balanceDate(state: FinanceState) {
  const { asOf } = state.cash;
  return asOf && asOf < state.semester.currentDate ? asOf : state.semester.currentDate;
}

/** Planned income and expenses from the day checking was entered up to yesterday. They've happened since, so they're applied to it. */
function eventsSinceBalance(state: FinanceState) {
  const since = balanceDate(state);
  if (since >= state.semester.currentDate) return { income: 0, expenses: 0 };
  const yesterday = toISODate(addDays(asDate(state.semester.currentDate), -1));
  const events = [
    ...state.incomes.flatMap((income) => incomeEvents(income, since, yesterday)),
    ...state.expenses.flatMap((expense) => expenseEvents(expense, since, yesterday))
  ];
  const total = (kind: CashEvent["kind"]) =>
    Math.abs(events.filter((event) => event.kind === kind).reduce((sum, event) => sum + event.amount, 0));
  return { income: total("income"), expenses: total("expense") };
}

/** Checking today: the balance entered, plus planned income and expenses since then, minus logged spending since then. */
export function currentCash(state: FinanceState, impact = budgetImpact(state)) {
  const since = eventsSinceBalance(state);
  return state.cash.checking + since.income - since.expenses - spendingSinceBalance(state, impact);
}

function summarizeSafeWeekly(state: FinanceState, events: CashEvent[], impact: Map<string, number>): SafeWeeklyBreakdown {
  const loggedSpending = spendingSinceBalance(state, impact);
  const since = eventsSinceBalance(state);
  const currentCash = state.cash.checking + since.income - since.expenses - loggedSpending;
  const expectedRemainingIncome = events
    .filter((event) => event.kind === "income")
    .reduce((sum, event) => sum + event.amount, 0);
  const requiredRemainingExpenses = Math.abs(
    events.filter((event) => event.kind === "expense" && event.required).reduce((sum, event) => sum + event.amount, 0)
  );
  const discretionaryAlreadyPlanned = Math.abs(
    events.filter((event) => event.kind === "expense" && !event.required).reduce((sum, event) => sum + event.amount, 0)
  );
  const targetEndingBuffer = state.cash.targetEndingBuffer;
  const weeksRemaining = weeksBetween(state.semester.currentDate, state.semester.endDate);
  const availableForDiscretionary =
    currentCash + expectedRemainingIncome - requiredRemainingExpenses - targetEndingBuffer - discretionaryAlreadyPlanned;

  return {
    enteredCash: state.cash.checking,
    balanceDate: balanceDate(state),
    incomeSinceBalance: since.income,
    expensesSinceBalance: since.expenses,
    loggedSpending,
    currentCash,
    expectedRemainingIncome,
    requiredRemainingExpenses,
    targetEndingBuffer,
    discretionaryAlreadyPlanned,
    availableForDiscretionary,
    weeksRemaining,
    safeWeeklySpending: Math.max(0, availableForDiscretionary / weeksRemaining)
  };
}

function buildTimeline(state: FinanceState, events: CashEvent[], startingCash: number): ProjectionPoint[] {
  const weekDates = eachWeek(state.semester.currentDate, state.semester.endDate);
  let balance = startingCash;
  let eventIndex = 0;
  const sorted = [...events].sort((a, b) => asDate(a.date).getTime() - asDate(b.date).getTime());

  return weekDates.map((date) => {
    const weekEnd = asDate(date).getTime();
    const labels: string[] = [];

    while (eventIndex < sorted.length && asDate(sorted[eventIndex].date).getTime() <= weekEnd) {
      balance += sorted[eventIndex].amount;
      labels.push(sorted[eventIndex].name);
      eventIndex += 1;
    }

    return {
      date,
      label: date.slice(5),
      balance: Math.round(balance),
      events: labels
    };
  });
}

export function buildProjection(state: FinanceState): FinancialProjection {
  const events = listFutureEvents(state);
  const impact = budgetImpact(state);
  const safeWeekly = summarizeSafeWeekly(state, events, impact);
  const timeline = buildTimeline(state, events, safeWeekly.currentCash);
  const projectedEndingBalance = Math.round(safeWeekly.currentCash + events.reduce((sum, event) => sum + event.amount, 0));
  const expectedRemainingIncome = safeWeekly.expectedRemainingIncome;
  const requiredRemainingExpenses = safeWeekly.requiredRemainingExpenses;
  const discretionaryRemainingExpenses = safeWeekly.discretionaryAlreadyPlanned;
  const lowestProjectedBalance = Math.min(...timeline.map((point) => point.balance), safeWeekly.currentCash);
  const upcomingEvents = events.map((event) => ({
    id: event.id,
    date: event.date,
    name: event.name,
    amount: Math.abs(event.amount),
    kind: event.kind,
    category: event.category,
    required: event.required
  }));

  const buffer = state.cash.targetEndingBuffer;
  const semesterHealth =
    projectedEndingBalance >= buffer + HEALTH_CUSHION ? "On Track" : projectedEndingBalance >= buffer ? "Tight" : "At Risk";

  return {
    timeline,
    projectedEndingBalance,
    safeWeekly,
    expectedRemainingIncome,
    requiredRemainingExpenses,
    discretionaryRemainingExpenses,
    lowestProjectedBalance,
    upcomingEvents,
    semesterHealth,
    thisWeek: weekProgress(state, safeWeekly.availableForDiscretionary, safeWeekly.weeksRemaining, impact)
  };
}

export interface PlanItemTotal {
  /** Payments that fall between today and the end of the semester; only these are counted. */
  count: number;
  /** Sum of those payments, always positive. */
  total: number;
  /** Payments dated before today. They already happened, so checking already reflects them. */
  pastCount: number;
  /** Where the item sits relative to the counted window, for explaining an item that isn't counted. */
  timing: "upcoming" | "past" | "after-semester";
}

type PlanItem = Pick<Expense, "startDate" | "endDate" | "recurring" | "frequency">;

function pastPayments(item: PlanItem, currentDate: string, endDate: string) {
  if (!item.recurring) return item.startDate < currentDate ? 1 : 0;
  const yesterday = toISODate(addDays(asDate(currentDate), -1));
  return expandRecurringDates(item.startDate, item.endDate ?? endDate, item.frequency ?? "monthly", item.startDate, yesterday).length;
}

/** What each income and expense contributes to the rest of the semester, keyed by item id. */
export function planItemTotals(state: FinanceState): Record<string, PlanItemTotal> {
  const { currentDate, endDate } = state.semester;
  const totals: Record<string, PlanItemTotal> = {};
  const add = (id: string, item: PlanItem, events: CashEvent[]) => {
    const pastCount = pastPayments(item, currentDate, endDate);
    totals[id] = {
      count: events.length,
      total: events.reduce((sum, event) => sum + Math.abs(event.amount), 0),
      pastCount,
      timing: events.length > 0 ? "upcoming" : pastCount > 0 ? "past" : "after-semester"
    };
  };

  state.incomes.forEach((income) => add(income.id, income, incomeEvents(income, currentDate, endDate)));
  state.expenses.forEach((expense) => add(expense.id, expense, expenseEvents(expense, currentDate, endDate)));
  return totals;
}

export function cloneState(state: FinanceState): FinanceState {
  return structuredClone(state);
}

export function todayForState(state: FinanceState) {
  return toISODate(asDate(state.semester.currentDate));
}
