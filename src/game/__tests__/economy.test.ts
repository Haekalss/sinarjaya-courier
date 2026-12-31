import { describe, expect, it } from 'vitest';
import {
  applyChargeOrKasbon,
  applyDebtPayment,
  applyPlotTwistDecision,
  applyRentPayment,
  selectNextPlotTwist,
} from '../economy';
import { createDefaultSave } from '../save';

describe('economy ledger & plot twist rules', () => {
  it('pays rent installments capped to remaining weekly rent and cash', () => {
    const save = createDefaultSave();
    save.cash = 100000;
    const first = applyRentPayment(save, 50000);
    expect(first.paid).toBe(50000);
    expect(save.cash).toBe(50000);
    expect(save.rentPaid).toBe(50000);

    const second = applyRentPayment(save, 150000);
    expect(second.paid).toBe(50000);
    expect(save.cash).toBe(0);
    expect(second.remainingRent).toBe(50000);
  });

  it('applies debt payment waterfall across itemized ledger and triggers twist at <= 10%', () => {
    const save = createDefaultSave();
    save.cash = 500000;

    // Initial debt is 350,000 across [200k, 100k, 50k]. Paying 220k clears item 0 + 20k of item 1.
    const r1 = applyDebtPayment(save, 220000);
    expect(r1.paid).toBe(220000);
    expect(r1.remainingDebt).toBe(130000);
    expect(r1.triggeredTwist).toBe(false);
    expect(save.debtItems[0].remainingAmount).toBe(0);
    expect(save.debtItems[1].remainingAmount).toBe(80000);

    // Paying another 100k leaves 30k <= 35k (10% of 350k) -> triggers plot twist.
    const r2 = applyDebtPayment(save, 100000);
    expect(r2.remainingDebt).toBe(30000);
    expect(r2.triggeredTwist).toBe(true);
  });

  it('records 10% interest on kasbon when cash is insufficient', () => {
    const save = createDefaultSave();
    save.cash = 2000;
    const beforeDebt = save.debtRemaining;

    expect(applyChargeOrKasbon(save, 12000, false, 'Servis').ok).toBe(false);

    const kasbon = applyChargeOrKasbon(save, 12000, true, 'Servis');
    expect(kasbon.ok).toBe(true);
    expect(kasbon.usedKasbon).toBe(true);
    expect(kasbon.kasbonAdded).toBe(13200);
    expect(save.debtRemaining).toBe(beforeDebt + 13200);
  });

  it('cycles plot twists without repeats and unlocks permanent perks', () => {
    const save = createDefaultSave();
    const twist = selectNextPlotTwist(save, () => 0);
    const applied = applyPlotTwistDecision(save, twist, true);
    expect(applied).toBe(true);
    expect(save.usedTwistIds).toContain(twist.id);
    expect(save.unlockedPerks).toContain(twist.perkId);
    expect(save.badges).toContain(twist.badge);
    expect(save.hustleChapter).toBe(2);

    const next = selectNextPlotTwist(save, () => 0);
    expect(next.id).not.toBe(twist.id);
  });
});
