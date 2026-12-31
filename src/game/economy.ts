import type { DebtItem, PlotTwistEvent, SaveData } from '../types';
import { PLOT_TWIST_DECK, SCOOTER_PHYSICS } from './constants';

export interface RentPaymentResult {
  paid: number;
  remainingRent: number;
}

export interface DebtPaymentResult {
  paid: number;
  remainingDebt: number;
  triggeredTwist: boolean;
}

export interface KasbonChargeResult {
  ok: boolean;
  usedKasbon: boolean;
  paidCash: number;
  kasbonAdded: number;
}

export function appendDebtItem(
  save: SaveData,
  title: string,
  creditor: string,
  amount: number,
  category: DebtItem['category'],
  idSuffix?: string
): DebtItem | null {
  const cleanAmt = Math.max(0, Math.round(amount));
  if (cleanAmt <= 0) return null;
  const item: DebtItem = {
    id: `debt_${idSuffix ?? `${Date.now()}_${Math.floor(Math.random() * 999)}`}`,
    title,
    creditor,
    originalAmount: cleanAmt,
    remainingAmount: cleanAmt,
    category,
  };
  save.debtItems.push(item);
  save.debtRemaining = save.debtItems.reduce((s, d) => s + d.remainingAmount, 0);
  save.debtCycleTotal = Math.max(save.debtCycleTotal, save.debtRemaining);
  return item;
}

export function applyRentPayment(save: SaveData, requestedAmount: number): RentPaymentResult {
  const remaining = Math.max(0, SCOOTER_PHYSICS.weeklyRentCost - save.rentPaid);
  if (remaining <= 0) return { paid: 0, remainingRent: 0 };
  const pay = Math.min(Math.max(0, Math.round(requestedAmount)), remaining, save.cash);
  if (pay <= 0) return { paid: 0, remainingRent: remaining };
  save.cash -= pay;
  save.rentPaid += pay;
  return {
    paid: pay,
    remainingRent: Math.max(0, SCOOTER_PHYSICS.weeklyRentCost - save.rentPaid),
  };
}

export function applyDebtPayment(save: SaveData, requestedAmount: number): DebtPaymentResult {
  if (save.debtRemaining <= 0) {
    return { paid: 0, remainingDebt: 0, triggeredTwist: false };
  }
  const pay = Math.min(Math.max(0, Math.round(requestedAmount)), save.debtRemaining, save.cash);
  if (pay <= 0) {
    return { paid: 0, remainingDebt: save.debtRemaining, triggeredTwist: false };
  }

  save.cash -= pay;
  let leftToApply = pay;
  for (const item of save.debtItems) {
    if (leftToApply <= 0) break;
    if (item.remainingAmount <= 0) continue;
    const take = Math.min(item.remainingAmount, leftToApply);
    item.remainingAmount -= take;
    leftToApply -= take;
  }
  save.debtRemaining = save.debtItems.reduce((s, d) => s + d.remainingAmount, 0);
  const threshold = Math.max(20000, Math.round(save.debtCycleTotal * 0.1));
  return {
    paid: pay,
    remainingDebt: save.debtRemaining,
    triggeredTwist: save.debtRemaining <= threshold,
  };
}

export function applyChargeOrKasbon(
  save: SaveData,
  cost: number,
  allowKasbon: boolean,
  label: string
): KasbonChargeResult {
  const cleanCost = Math.max(0, Math.round(cost));
  if (save.cash >= cleanCost) {
    save.cash -= cleanCost;
    return { ok: true, usedKasbon: false, paidCash: cleanCost, kasbonAdded: 0 };
  }
  if (!allowKasbon) {
    return { ok: false, usedKasbon: false, paidCash: 0, kasbonAdded: 0 };
  }
  const kasbonTotal = Math.round(cleanCost * (1 + SCOOTER_PHYSICS.kasbonInterestRate));
  appendDebtItem(save, `Kasbon ${label}`, `${label} (Bunga 10%)`, kasbonTotal, 'kasbon');
  return { ok: true, usedKasbon: true, paidCash: 0, kasbonAdded: kasbonTotal };
}

export function selectNextPlotTwist(save: SaveData, rand = Math.random): PlotTwistEvent {
  let available = PLOT_TWIST_DECK.filter((t) => !save.usedTwistIds.includes(t.id));
  if (available.length === 0) {
    save.usedTwistIds = [];
    available = [...PLOT_TWIST_DECK];
  }
  const idx = Math.min(available.length - 1, Math.floor(Math.max(0, Math.min(0.9999, rand())) * available.length));
  return available[idx];
}

export function applyPlotTwistDecision(save: SaveData, twist: PlotTwistEvent, accept: boolean): boolean {
  if (!accept && save.settings.cozyMode) {
    return false;
  }
  if (!save.usedTwistIds.includes(twist.id)) {
    save.usedTwistIds.push(twist.id);
  }
  appendDebtItem(save, twist.title, twist.creditor, twist.debtAdded, 'kejadian');
  save.debtCycleTotal = save.debtRemaining;
  save.hustleChapter += 1;
  if (!save.badges.includes(twist.badge)) {
    save.badges.push(twist.badge);
  }
  if (!save.unlockedPerks.includes(twist.perkId)) {
    save.unlockedPerks.push(twist.perkId);
  }
  return true;
}
