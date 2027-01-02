import { describe, expect, it } from 'vitest';
import {
  buildChapterCutscene,
  buildSuratClimaxCutscene,
  buildTwistCutscene,
  createPendingTwistSchedule,
  renderPixelPortraitSvg,
  selectDelayedRoadTwist,
} from '../cutscenes';
import { createDefaultSave, exportSaveCode, importSaveCode, migrateSaveV3toV4 } from '../save';
import {
  applyRoadDilemmaOption,
  awardTupoPoints,
  chooseEndingPath,
  completeStoryQuest,
  computeOrderTupoPoints,
  evaluateChapterProgression,
  getActiveHotspotForTime,
  getAvailableStoryQuests,
  getUnreadStoryCount,
  isPointInHotspot,
  pickRoadDilemma,
  resetDailyStoryTrackers,
  ROAD_DILEMMAS,
} from '../story';

describe('Tupo daily incentive & Zona Gacor hotspot', () => {
  it('computes Tupo points per order type and pays each milestone tier once', () => {
    expect(computeOrderTupoPoints('package', 'reguler', false)).toBe(1);
    expect(computeOrderTupoPoints('package', 'makanan', false)).toBe(2);
    expect(computeOrderTupoPoints('terminal_express', 'reguler', false)).toBe(2);
    expect(computeOrderTupoPoints('batch', 'reguler', false)).toBe(3);
    expect(computeOrderTupoPoints('heavy_cargo', 'pecah_belah', false)).toBe(3);
    expect(computeOrderTupoPoints('story_quest', 'reguler', false)).toBe(3);

    const save = createDefaultSave();
    const startCash = save.cash;
    save.rating = 4.6;

    const r1 = awardTupoPoints(save, 5);
    expect(r1.newlyClaimed.map((t) => t.tier)).toEqual([1]);
    expect(r1.totalBonusCash).toBe(15000);
    expect(save.cash).toBe(startCash + 15000);

    // Calling again below 10 must not re-pay tier 1.
    const r2 = awardTupoPoints(save, 3);
    expect(r2.newlyClaimed).toHaveLength(0);
    expect(save.story.dailyTupoPoints).toBe(8);

    // Crossing 16 unlocks Perak (+30k) and Emas (+55k & +0.12 rating).
    const r3 = awardTupoPoints(save, 8);
    expect(r3.newlyClaimed.map((t) => t.tier)).toEqual([2, 3]);
    expect(r3.totalBonusCash).toBe(85000);
    expect(save.rating).toBeCloseTo(4.72, 2);
    expect(r3.nextTier).toBeNull();

    resetDailyStoryTrackers(save);
    expect(save.story.dailyTupoPoints).toBe(0);
    expect(save.story.dailyTupoClaimedTier).toBe(0);
  });

  it('rotates Zona Gacor by hour and weekend schedule', () => {
    const morning = getActiveHotspotForTime(9.0, 0);
    const noon = getActiveHotspotForTime(12.5, 1);
    const evening = getActiveHotspotForTime(16.0, 2);
    const night = getActiveHotspotForTime(20.0, 3);
    const weekendAfternoon = getActiveHotspotForTime(17.0, 5);
    const overtime = getActiveHotspotForTime(22.5, 4);

    expect(morning.id).toBe('hot_pagi_sekolah');
    expect(noon.id).toBe('hot_siang_material');
    expect(evening.id).toBe('hot_sore_terminal');
    expect(night.id).toBe('hot_malam_kuliner');
    expect(weekendAfternoon.id).toBe('hot_weekend_kopdar');
    expect(overtime.id).toBe('hot_lembur');

    expect(isPointInHotspot(morning.x, morning.z, morning)).toBe(true);
    expect(isPointInHotspot(morning.x + 120, morning.z + 120, morning)).toBe(false);
  });
});

describe('5-Chapter story progression, quests, dilemmas & ending', () => {
  it('completes story quests, unlocks VIP contacts & advances chapters cleanly', () => {
    const save = createDefaultSave();
    expect(save.story.chapter).toBe(1);
    expect(getAvailableStoryQuests(save).length).toBe(2);
    expect(getUnreadStoryCount(save)).toBe(2);

    const q1 = completeStoryQuest(save, 'quest_ibu_obat');
    expect(q1.quest?.id).toBe('quest_ibu_obat');
    expect(q1.unlockedVip).toBe('ibu_kontrakan');
    expect(q1.advancedChapter?.chapter).toBe(2);
    expect(save.story.chapter).toBe(2);
    expect(save.badges).toContain('Anak Kos Kesayangan');
    expect(save.story.vipContacts).toContain('ibu_kontrakan');

    completeStoryQuest(save, 'quest_hendra_kopi');
    const q3 = completeStoryQuest(save, 'quest_tati_rantang');
    expect(q3.advancedChapter?.chapter).toBe(3);

    completeStoryQuest(save, 'quest_ujang_kunci');
    const q5 = completeStoryQuest(save, 'quest_terminal_vip');
    expect(q5.advancedChapter?.chapter).toBe(4);

    const qFinal = completeStoryQuest(save, 'quest_misteri_surat');
    expect(qFinal.advancedChapter?.chapter).toBe(5);
    expect(save.story.chapter).toBe(5);

    const ending = chooseEndingPath(save, 'pangkalan_mandiri');
    expect(ending.badge).toBe('Bos Pangkalan RT 04');
    expect(save.unlockedPerks).toContain('pangkalan_mandiri');
    expect(save.story.endingChoice).toBe('pangkalan_mandiri');
  });

  it('picks contextual road dilemmas and applies option effects safely', () => {
    const save = createDefaultSave();
    save.cash = 20000;
    save.stamina = 70;
    save.fuel = 80;

    const rainDilemma = pickRoadDilemma(save, false, true);
    expect(rainDilemma.id).toBe('dil_hujan_nenek');

    const res = applyRoadDilemmaOption(save, rainDilemma, 'A');
    expect(save.story.seenDilemmaIds).toContain('dil_hujan_nenek');
    expect(save.story.solidarityCount).toBe(1);
    expect(save.stamina).toBe(90);
    expect(save.cash).toBe(25000);
    expect(res.unlockedVip).toBe('ibu_kontrakan');

    const weekendDilemma = pickRoadDilemma(save, true, false);
    expect(weekendDilemma.id).toBe('dil_kopdar_weekend');

    // Marking all dilemmas seen resets pool gracefully instead of throwing.
    save.story.seenDilemmaIds = ROAD_DILEMMAS.map((d) => d.id);
    const recycled = pickRoadDilemma(save, false, false, () => 0);
    expect(recycled).toBeTruthy();
  });

  it('evaluates chapter unlock by delivery count and preserves story across save migration & transfer', () => {
    const save = createDefaultSave();
    save.totalDelivered = 5;
    expect(evaluateChapterProgression(save)?.chapter).toBe(2);

    completeStoryQuest(save, 'quest_ibu_obat');
    save.story.chapter = 5;
    chooseEndingPath(save, 'legenda_aspal');

    const code = exportSaveCode(save);
    const loaded = importSaveCode(code);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.data.story.chapter).toBe(5);
      expect(loaded.data.story.endingChoice).toBe('legenda_aspal');
      expect(loaded.data.story.completedQuestIds).toContain('quest_ibu_obat');
      expect(loaded.data.unlockedPerks).toContain('legenda_aspal');
    }

    // Legacy save without story object initializes cleanly.
    const legacy = migrateSaveV3toV4({ cash: 50000 });
    expect(legacy.story.chapter).toBe(1);
    expect(legacy.story.completedQuestIds).toEqual([]);
    expect(legacy.story.seenCutsceneIds).toEqual([]);
    expect(legacy.story.pendingTwist).toBeNull();
  });

  it('builds slice-of-life cutscenes, pixel portraits & delayed road twist schedules', () => {
    const save = createDefaultSave();
    const cowoSvg = renderPixelPortraitSvg('player', save.profile, 'warm');
    save.profile.gender = 'cewe';
    const ceweSvg = renderPixelPortraitSvg('player', save.profile, 'shock');
    expect(cowoSvg).toContain('shape-rendering="crispEdges"');
    expect(ceweSvg).toContain('#facc15'); // shock exclamation pixel
    expect(cowoSvg).not.toBe(ceweSvg);

    expect(buildChapterCutscene(2, 'Bima')?.beats.length).toBeGreaterThanOrEqual(3);
    expect(buildChapterCutscene(3, 'Bima')?.id).toBe('cs_chapter_3_bengkel');
    expect(buildChapterCutscene(4, 'Bima')?.id).toBe('cs_chapter_4_surat');
    expect(buildChapterCutscene(5, 'Bima')?.id).toBe('cs_chapter_5_senja');
    expect(buildSuratClimaxCutscene('Bima').beats.length).toBe(3);

    const twist = selectDelayedRoadTwist(save);
    expect(twist.id).toBe('twist_nabrak_tikungan');
    const sched = createPendingTwistSchedule(twist.id, () => 0.5);
    expect(sched.remainingSec).toBeGreaterThanOrEqual(16);
    expect(sched.remainingSec).toBeLessThanOrEqual(32);
    expect(sched.remainingDeliveries).toBeLessThanOrEqual(1);
    const fastSched = createPendingTwistSchedule(twist.id, () => 0.5, true);
    expect(fastSched.remainingSec).toBeGreaterThanOrEqual(10);
    expect(fastSched.remainingDeliveries).toBe(0);

    const accidentScene = buildTwistCutscene(twist, 'Bima', 'Arteri Melati Barat');
    expect(accidentScene.mood).toBe('accident');
    expect(accidentScene.beats.some((b) => b.cameraImpact && b.bikeTilted)).toBe(true);

    // Save export/import preserves pendingTwist and seenCutsceneIds
    save.story.pendingTwist = sched;
    save.story.seenCutsceneIds.push('cs_chapter_2_warung');
    const roundtrip = importSaveCode(exportSaveCode(save));
    expect(roundtrip.ok).toBe(true);
    if (roundtrip.ok) {
      expect(roundtrip.data.story.pendingTwist?.twistId).toBe('twist_nabrak_tikungan');
      expect(roundtrip.data.story.seenCutsceneIds).toContain('cs_chapter_2_warung');
    }
  });
});
