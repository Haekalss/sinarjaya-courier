import { describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  exportSaveCode,
  importSaveCode,
  migrateSaveV3toV4,
  sanitizeCourierName,
} from '../save';

describe('save migration & portable transfer codes', () => {
  it('migrates partial legacy v3 save safely without undefined fields', () => {
    const migrated = migrateSaveV3toV4({
      cash: 82500.7,
      dayIndex: -1,
      rating: 9.5,
      debtRemaining: 120000,
      upgrades: { ban: 9, knalpot: 2, helm: -4, suspensi: 1, tas: 0, mesin: 3 },
      profile: {
        name: '  <Raka>  ',
        gender: 'cewe',
        bikeModel: 'bebek',
        bikeColor: 'invalid-color',
        jacketColor: '#285e96',
        configured: true,
      },
      settings: {
        muted: true,
        musicVolume: 0.45,
        sfxVolume: 1.5,
        bloom: true,
        quality: 'tinggi',
        cameraMode: 'fpv',
        cozyMode: true,
        showTouchControls: false,
        joystickSide: 'right',
        mobileControlMode: 'two_hand' as unknown as 'pedal',
        reducedMotion: false,
        fixedWeather: 'senja',
      },
    });

    expect(migrated.version).toBe(4);
    expect(migrated.cash).toBe(82501);
    expect(migrated.dayIndex).toBe(6);
    expect(migrated.rating).toBe(5);
    expect(migrated.upgrades.ban).toBe(3);
    expect(migrated.upgrades.helm).toBe(0);
    expect(migrated.profile.name).toBe('Raka');
    expect(migrated.profile.bikeColor).toBe('#2b7a62');
    expect(migrated.ownedBikes).toContain('bebek');
    expect(migrated.settings.mobileControlMode).toBe('pedal');
    expect(migrated.settings.musicVolume).toBe(0.65);
    expect(migrated.debtItems.reduce((s, d) => s + d.remainingAmount, 0)).toBe(120000);
  });

  it('sanitizes courier names cleanly', () => {
    expect(sanitizeCourierName('<script>Budi</script>')).toBe('scriptBudi/script');
    expect(sanitizeCourierName('   ', 'Default')).toBe('Default');
    expect(sanitizeCourierName('NamaYangTerlaluPanjangSekali').length).toBe(18);
  });

  it('roundtrips exportSaveCode -> importSaveCode with UTF-8 names & validates checksum', () => {
    const save = createDefaultSave();
    save.cash = 245000;
    save.profile.name = 'Kang Dédè';
    save.profile.configured = true;
    save.upgrades.knalpot = 3;
    save.badges.push('Pejuang Cicilan 5G');

    const code = exportSaveCode(save);
    expect(code.startsWith('SNJ4:')).toBe(true);

    const parsed = importSaveCode(code);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.cash).toBe(245000);
      expect(parsed.data.profile.name).toBe('Kang Dédè');
      expect(parsed.data.upgrades.knalpot).toBe(3);
      expect(parsed.data.badges).toContain('Pejuang Cicilan 5G');
    }

    // Tampered checksum or payload must be rejected cleanly.
    const tampered = code.slice(0, -2) + 'XX';
    expect(importSaveCode(tampered).ok).toBe(false);
    expect(importSaveCode('INVALID:12345678:abc').ok).toBe(false);
  });

  it('preserves active liveSession coordinates, clock hour, and pin across migration & export', () => {
    const save = createDefaultSave();
    save.profile.configured = true;
    save.liveSession = {
      active: true,
      hour: 15.75,
      scooterX: -12.4,
      scooterZ: 28.6,
      scooterYaw: 1.57,
      onFoot: false,
      footX: -12.4,
      footZ: 28.6,
      footYaw: 1.57,
      onFlyover: false,
      deliveredToday: 4,
      earnedToday: 78000,
      overtimeActive: false,
      restAdvisoryShown: false,
      manualPin: { label: 'SPBU Sinarjaya', x: -40.8, z: -48.8 },
    };

    const code = exportSaveCode(save);
    const parsed = importSaveCode(code);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.liveSession?.active).toBe(true);
      expect(parsed.data.liveSession?.hour).toBe(15.75);
      expect(parsed.data.liveSession?.scooterX).toBe(-12.4);
      expect(parsed.data.liveSession?.scooterZ).toBe(28.6);
      expect(parsed.data.liveSession?.deliveredToday).toBe(4);
      expect(parsed.data.liveSession?.manualPin?.label).toBe('SPBU Sinarjaya');
    }
  });
});
