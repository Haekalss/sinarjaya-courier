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
      upgrades: { ban: 9, knalpot: 2, helm: -4, suspensi: 1, tas: 0, mesin: 3 } as unknown as ReturnType<typeof createDefaultSave>['upgrades'],
      profile: {
        name: '  <Raka>  ',
        gender: 'cewe',
        bikeModel: 'bebek',
        bikeColor: 'invalid-color',
        jacketColor: '#285e96',
        configured: true,
      } as unknown as ReturnType<typeof createDefaultSave>['profile'],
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
    expect(migrated.upgrades.lampu).toBe(0);
    expect(migrated.upgrades.tangki).toBe(0);
    expect(migrated.profile.name).toBe('Raka');
    expect(migrated.profile.bikeColor).toBe('#2b7a62');
    expect(migrated.profile.helmetStyle).toBe('standar');
    expect(migrated.profile.helmetColor).toBe('#e89b3c');
    expect(migrated.profile.jacketStyle).toBe('ojol');
    expect(migrated.ownedBikes).toContain('bebek');
    expect(migrated.ownedHelmetStyles).toContain('standar');
    expect(migrated.ownedJacketStyles).toContain('ojol');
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

  it('roundtrips new bike models, helmet/jacket styles, helmet color & lampu/tangki upgrades', () => {
    const save = createDefaultSave();
    save.profile.bikeModel = 'sport';
    save.profile.bikeColor = '#d8a324';
    save.profile.helmetStyle = 'fullface';
    save.profile.helmetColor = '#b83a32';
    save.profile.jacketStyle = 'racing';
    save.profile.jacketColor = '#272e3a';
    save.ownedBikes.push('nmax', 'trail', 'sport');
    save.ownedHelmetStyles.push('bogo', 'fullface', 'trail');
    save.ownedJacketStyles.push('bomber', 'parka', 'racing');
    save.upgrades.lampu = 3;
    save.upgrades.tangki = 2;

    const code = exportSaveCode(save);
    const parsed = importSaveCode(code);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.profile.bikeModel).toBe('sport');
      expect(parsed.data.profile.helmetStyle).toBe('fullface');
      expect(parsed.data.profile.helmetColor).toBe('#b83a32');
      expect(parsed.data.profile.jacketStyle).toBe('racing');
      expect(parsed.data.ownedBikes).toEqual(expect.arrayContaining(['vespa', 'nmax', 'trail', 'sport']));
      expect(parsed.data.ownedHelmetStyles).toEqual(expect.arrayContaining(['standar', 'bogo', 'fullface', 'trail']));
      expect(parsed.data.ownedJacketStyles).toEqual(expect.arrayContaining(['ojol', 'bomber', 'parka', 'racing']));
      expect(parsed.data.upgrades.lampu).toBe(3);
      expect(parsed.data.upgrades.tangki).toBe(2);
    }
  });
});
