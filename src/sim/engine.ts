import {
  DAYS_PER_SEASON,
  DAYS_PER_YEAR,
  DAY_DURATION_SECONDS_1X,
  FIXED_DT,
  SEASON_ORDER,
  type SeasonId,
  type SimSpeed,
} from '../data/worldConfig';

export interface CalendarState {
  readonly year: number;
  readonly season: SeasonId;
  readonly seasonIndex: number;
  readonly dayInSeason: number;
  readonly dayOfYear: number;
  readonly dayProgress: number;
  readonly totalDaysElapsed: number;
}

export interface EngineSnapshot {
  readonly calendar: CalendarState;
  readonly speed: SimSpeed;
  readonly isPaused: boolean;
  readonly totalSimSeconds: number;
}

const MAX_FRAME_DT = 0.1;
const TICKS_PER_SECOND = Math.round(1 / FIXED_DT);
const TICKS_PER_DAY = DAY_DURATION_SECONDS_1X * TICKS_PER_SECOND;
const ACCUM_EPSILON = 1e-9;

export class SimulationEngine {
  private accumulator = 0;
  private totalTicks = 0;
  private speed: SimSpeed = 1;
  private lastNonZeroSpeed: Exclude<SimSpeed, 0> = 1;

  public constructor(initialSpeed: SimSpeed = 1) {
    this.setSpeed(initialSpeed);
  }

  public getSpeed(): SimSpeed {
    return this.speed;
  }

  public setSpeed(nextSpeed: SimSpeed): void {
    this.speed = nextSpeed;
    if (nextSpeed !== 0) {
      this.lastNonZeroSpeed = nextSpeed;
    }
  }

  public togglePause(): SimSpeed {
    if (this.speed === 0) {
      this.speed = this.lastNonZeroSpeed;
    } else {
      this.speed = 0;
    }
    return this.speed;
  }

  public reset(): void {
    this.accumulator = 0;
    this.totalTicks = 0;
    this.speed = 1;
    this.lastNonZeroSpeed = 1;
  }

  public advanceDays(days: number): EngineSnapshot {
    if (days > 0) {
      this.totalTicks += Math.round(days * TICKS_PER_DAY);
    }
    return this.getSnapshot();
  }

  public step(rawDtSeconds: number): boolean {
    if (this.speed === 0 || !Number.isFinite(rawDtSeconds) || rawDtSeconds <= 0) {
      return false;
    }

    const clampedDt = Math.min(rawDtSeconds, MAX_FRAME_DT);
    this.accumulator += clampedDt * this.speed;

    let stepped = false;
    while (this.accumulator + ACCUM_EPSILON >= FIXED_DT) {
      this.fixedTick();
      this.accumulator = Math.max(0, this.accumulator - FIXED_DT);
      stepped = true;
    }
    return stepped;
  }

  private fixedTick(): void {
    this.totalTicks += 1;
  }

  public getCalendar(): CalendarState {
    const totalDaysElapsed = Math.floor(this.totalTicks / TICKS_PER_DAY);
    const ticksIntoDay = this.totalTicks % TICKS_PER_DAY;
    const dayProgress = ticksIntoDay / TICKS_PER_DAY;

    const year = Math.floor(totalDaysElapsed / DAYS_PER_YEAR) + 1;
    const dayOfYearZeroBased = totalDaysElapsed % DAYS_PER_YEAR;
    const seasonIndex = Math.floor(dayOfYearZeroBased / DAYS_PER_SEASON);
    const season = SEASON_ORDER[seasonIndex] ?? 'spring';
    const dayInSeason = (dayOfYearZeroBased % DAYS_PER_SEASON) + 1;

    return {
      year,
      season,
      seasonIndex,
      dayInSeason,
      dayOfYear: dayOfYearZeroBased + 1,
      dayProgress,
      totalDaysElapsed,
    };
  }

  public getSnapshot(): EngineSnapshot {
    return {
      calendar: this.getCalendar(),
      speed: this.speed,
      isPaused: this.speed === 0,
      totalSimSeconds: this.totalTicks / TICKS_PER_SECOND,
    };
  }
}
