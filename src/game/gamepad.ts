export interface GamepadCallbacks {
  onAnalogDrive: (x: number, y: number, directIso: boolean, brake: number) => void;
  onDrift: (pressed: boolean) => void;
  onAcceptOrInteract: () => void;
  onMount: () => void;
  onHorn: () => void;
  onCamera: () => void;
  onMap: () => void;
  onPause: () => void;
  onConnectionChange: (connected: boolean, label: string) => void;
}

// Plug-and-play HTML5 Gamepad controller (Xbox, PlayStation, Backbone, Razer Kishi, Bluetooth pads).
export class SinarjayaGamepadController {
  private active = false;
  private rafId = 0;
  private prevButtons: boolean[] = [];
  private hadAnalogInput = false;
  private readonly cb: GamepadCallbacks;

  constructor(cb: GamepadCallbacks) {
    this.cb = cb;
    window.addEventListener('gamepadconnected', this.handleConnect);
    window.addEventListener('gamepaddisconnected', this.handleDisconnect);
    this.startPolling();
  }

  private handleConnect = (e: GamepadEvent): void => {
    this.active = true;
    const shortName = e.gamepad.id.split('(')[0].trim().slice(0, 28) || 'Controller';
    this.cb.onConnectionChange(true, shortName);
  };

  private handleDisconnect = (): void => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const stillAny = Array.from(pads).some((p) => Boolean(p && p.connected));
    if (!stillAny) {
      this.active = false;
      this.prevButtons = [];
      if (this.hadAnalogInput) {
        this.hadAnalogInput = false;
        this.cb.onAnalogDrive(0, 0, false, 0);
        this.cb.onDrift(false);
      }
      this.cb.onConnectionChange(false, '');
    }
  };

  private startPolling(): void {
    const tick = () => {
      this.pollOnce();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private shapeAxis(raw: number, dead = 0.16): number {
    const a = Math.abs(raw);
    if (a <= dead) return 0;
    return Math.sign(raw) * ((a - dead) / (1 - dead));
  }

  private pollOnce(): void {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        pad = p;
        break;
      }
    }
    if (!pad) return;
    if (!this.active) this.active = true;

    const btn = (idx: number): boolean => Boolean(pad!.buttons[idx]?.pressed);
    const val = (idx: number): number => pad!.buttons[idx]?.value ?? 0;
    const justPressed = (idx: number): boolean => btn(idx) && !this.prevButtons[idx];

    const lx = this.shapeAxis(pad.axes[0] ?? 0);
    const ly = -this.shapeAxis(pad.axes[1] ?? 0); // Up = +1
    const dpadX = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
    const dpadY = (btn(12) ? 1 : 0) - (btn(13) ? 1 : 0);
    const gasTrigger = val(7); // RT / R2
    const brakeTrigger = val(6); // LT / L2

    const steerX = Math.abs(lx) > 0.01 ? lx : dpadX;
    const triggerActive = gasTrigger > 0.08 || brakeTrigger > 0.08;
    const driveY = triggerActive
      ? Math.max(-1, Math.min(1, gasTrigger - brakeTrigger))
      : Math.abs(ly) > 0.01
        ? ly
        : dpadY;

    // Using RT/LT uses arcade pedal driving; pure left-stick driving uses intuitive 360-degree direct ISO steering!
    const useDirectIso = !triggerActive && Math.hypot(steerX, driveY) > 0.08;
    const hasInput = Math.hypot(steerX, driveY) > 0.02 || brakeTrigger > 0.08 || btn(1);

    if (hasInput || this.hadAnalogInput) {
      this.cb.onAnalogDrive(steerX, driveY, useDirectIso, brakeTrigger);
      this.cb.onDrift(btn(1)); // B / Circle
      this.hadAnalogInput = hasInput;
    }

    if (justPressed(0)) this.cb.onAcceptOrInteract(); // A / Cross
    if (justPressed(2)) this.cb.onMount(); // X / Square
    if (justPressed(3)) this.cb.onHorn(); // Y / Triangle
    if (justPressed(4)) this.cb.onCamera(); // LB / L1
    if (justPressed(5) || justPressed(8)) this.cb.onMap(); // RB / Back
    if (justPressed(9)) this.cb.onPause(); // Start / Options

    this.prevButtons = pad.buttons.map((b) => Boolean(b?.pressed));
  }

  public dispose(): void {
    window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('gamepadconnected', this.handleConnect);
    window.removeEventListener('gamepaddisconnected', this.handleDisconnect);
  }
}
