import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { ModalComponent } from '../modal/modal.component';
import { Subject, takeUntil } from 'rxjs';
import { SystemInfo as ISystemInfo } from 'src/app/generated/models';
import { LiveDataService } from 'src/app/services/live-data.service';
import { SystemApiService } from 'src/app/services/system.service';

interface Point {
  t: number;
  hr: number;
  vr: number;
  asic: number;
  power: number;
  err: number;
  jth: number;
  freq: number;
  volt: number;
  eraw?: number;
}

interface VmapEntry { freq: number; mv: number; }

const SAMPLE_MS = 10_000;
const MAX_RANGE_H = 3;
const STORAGE_KEY = 'axeos.enhanced.history.v1';
const AUTOTUNE_STATES = ['Off', 'Settling', 'Measuring', 'Hold', 'Fault'];

@Component({
  selector: 'app-enhanced-dashboard',
  templateUrl: './enhanced-dashboard.component.html',
  styleUrls: ['./enhanced-dashboard.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EnhancedDashboardComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private history: Point[] = [];
  private lastSample = 0;
  private lastPersist = 0;

  public info: ISystemInfo | null = null;
  public rangeHours = 1;
  public chartVisible = true;
  public perfChart: any = { datasets: [] };
  public tuneChart: any = { datasets: [] };
  public perfOptions: any = this.buildOptions('GH/s', '°C');
  public tuneOptions: any = this.buildOptions('MHz', 'Err % / J/TH');
  public vmap: VmapEntry[] = [];
  public vfail: VmapEntry[] = [];

  @ViewChild('restartModal') restartModal?: ModalComponent;

  constructor(
    private live: LiveDataService,
    private systemService: SystemApiService,
    private toastr: ToastrService,
    private cdr: ChangeDetectorRef
  ) {}

  public regChart: any = { datasets: [] };
  public regOptions: any = this.buildOptions('Errors %', 'GH/s');
  public regStats = { n: 0, minutes: 0, errAvg: 0, errMax: 0, hrAvg: 0 };

  get blockHashesLabel(): string {
    const h = this.info?.blockHashes ?? 0;
    if (h <= 0) return '-';
    const units = ['', 'k', 'M', 'G', 'T', 'P', 'E'];
    const e = Math.min(Math.floor(Math.log10(h) / 3), units.length - 1);
    return (h / Math.pow(1000, e)).toFixed(2) + ' ' + units[e] + 'H';
  }

  get ntimeLabel(): string {
    const t = this.info?.jobNtime;
    return t ? new Date(t * 1000).toLocaleString() : '-';
  }

  get clkApplied(): number {
    return this.info?.asicClkDelayApplied ?? 16;
  }

  onPoolChange(value: string) {
    this.systemService.updateSystem('', { useFallbackStratum: Number(value) }).subscribe({
      next: () => {
        if (this.restartModal) this.restartModal.isVisible = true;
      },
      error: () => this.toastr.error('Failed to change the pool')
    });
  }

  onClkDelayChange(value: string) {
    this.systemService.updateSystem('', { asicClkDelay: Number(value) }).subscribe({
      next: () => {
        if (this.restartModal) this.restartModal.isVisible = true;
        this.cdr.markForCheck();
      },
      error: () => this.toastr.error('Failed to save the ASIC register setting')
    });
  }

  private rebuildRegChart() {
    const bootT = Date.now() - (this.info?.uptimeSeconds ?? 0) * 1000;
    const now = Date.now();
    const pts = this.history.filter(p => p.t >= bootT && p.eraw !== undefined);
    const e = pts.map(p => p.eraw as number);
    const avg = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
    this.regStats = {
      n: pts.length,
      minutes: (now - bootT) / 60000,
      errAvg: avg(e),
      errMax: e.length ? Math.max(...e) : 0,
      hrAvg: avg(pts.map(p => p.hr)),
    };
    this.regOptions.scales.x.min = bootT;
    this.regOptions.scales.x.max = now;
    const line = (label: string, data: any[], color: string, axis: string, dash?: number[]) => ({
      label, data, borderColor: color, backgroundColor: color + '33', yAxisID: axis,
      pointRadius: 0, borderWidth: 2, tension: 0.25, borderDash: dash,
    });
    this.regChart = {
      datasets: [
        line('Errors %', pts.map(p => ({ x: p.t, y: p.eraw })), '#eab308', 'y'),
        line('Reference 1.38%', [{ x: bootT, y: 1.38 }, { x: now, y: 1.38 }], '#9ca3af', 'y', [6, 4]),
        line('Hashrate (GH/s)', pts.map(p => ({ x: p.t, y: p.hr })), '#3b82f6', 'y1'),
      ]
    };
  }

  onRegTuneChange(value: string) {
    this.systemService.updateSystem('', { asicRegTune: Number(value) }).subscribe({
      next: () => {
        if (this.restartModal) this.restartModal.isVisible = true;
        this.cdr.markForCheck();
      },
      error: () => this.toastr.error('Failed to save the ASIC register setting')
    });
  }

  restartNow() {
    if (this.restartModal) this.restartModal.isVisible = false;
    this.systemService.restart().subscribe({
      next: () => this.toastr.success('Restart command sent.'),
      error: () => this.toastr.error('Failed to restart device')
    });
  }

  restartLater() {
    if (this.restartModal) this.restartModal.isVisible = false;
    this.toastr.info('The setting will be applied at the next restart.');
  }

  ngOnInit() {
    this.restoreHistory();
    this.rebuildCharts();

    this.systemService.getStatistics(['hashrate'], ['asicTemp', 'vrTemp', 'errorPercentage'])
      .pipe(takeUntil(this.destroy$))
      .subscribe({ next: stats => this.mergeBackendStats(stats), error: () => {} });

    this.live.info$.pipe(takeUntil(this.destroy$)).subscribe(info => {
      this.info = info;
      this.vmap = this.parseMap(info.autotuneVmap);
      this.vfail = this.parseMap(info.autotuneVfail);
      this.sample(info);
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy() {
    this.persistHistory();
    this.destroy$.next();
    this.destroy$.complete();
  }

  public setRange(hours: number) {
    this.rangeHours = hours;
    this.rebuildCharts();
    this.cdr.markForCheck();
  }

  public toggleChart() {
    this.chartVisible = !this.chartVisible;
  }

  // --- derived values -------------------------------------------------------
  get jth(): number {
    const i = this.info;
    return i && i.hashRate > 0 ? i.power / (i.hashRate / 1000) : 0;
  }

  get rejectedPct(): number {
    const i = this.info;
    const total = i ? i.sharesAccepted + i.sharesRejected : 0;
    return total > 0 ? (i!.sharesRejected / total) * 100 : 0;
  }

  get hashPct(): number {
    const i = this.info;
    return i && i.expectedHashrate > 0 ? (i.hashRate / i.expectedHashrate) * 100 : 0;
  }

  get lossPct(): number {
    const i = this.info;
    const pending = i?.sharesPending ?? 0;
    const total = i ? i.sharesAccepted + i.sharesRejected + pending : 0;
    return total > 0 ? (pending / total) * 100 : 0;
  }

  public connectedFor(s: number | undefined): string {
    if (!s) return '--';
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
  }

  get lowestVoltage(): string {
    if (!this.vmap.length) return '-';
    const e = this.vmap.reduce((a, b) => (b.mv < a.mv ? b : a));
    return `${e.mv} mV @ ${e.freq} MHz`;
  }

  get autotuneLabel(): string {
    const i = this.info;
    if (!i || !i.autotune) return 'Off';
    return AUTOTUNE_STATES[i.autotuneState ?? 0] ?? 'Unknown';
  }

  get uartErrorTotal(): number {
    const i = this.info;
    return (i?.uartCrcErrors ?? 0) + (i?.uartPreambleErrors ?? 0) + (i?.uartLengthErrors ?? 0);
  }

  get uartErrorPct(): number {
    const ok = this.info?.uartFramesOk ?? 0;
    const total = ok + this.uartErrorTotal;
    return total > 0 ? (this.uartErrorTotal / total) * 100 : 0;
  }

  public gauge(value: number | undefined, max: number): string {
    const pct = Math.max(0, Math.min(100, ((value ?? 0) / max) * 100));
    return `conic-gradient(var(--color-primary) ${pct * 3.6}deg, rgba(255,255,255,.08) 0deg)`;
  }

  public tempClass(t: number | undefined): string {
    if (t === undefined) return '';
    return t >= 65 ? 'bad' : t >= 58 ? 'warn' : 'ok';
  }

  public uptime(s: number | undefined): string {
    if (!s) return '0m';
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return (d ? `${d}d ` : '') + (h || d ? `${h}h ` : '') + `${m}m`;
  }

  public diff(v: number | undefined): string {
    if (!v) return '0';
    const units = ['', 'k', 'M', 'G', 'T', 'P'];
    let i = 0;
    while (v >= 1000 && i < units.length - 1) { v /= 1000; i++; }
    return `${v.toFixed(v >= 100 ? 0 : 2)}${units[i]}`;
  }

  public ms(us: number | undefined): string {
    return us === undefined ? '-' : (us / 1000).toFixed(2);
  }

  // --- history --------------------------------------------------------------
  private sample(info: ISystemInfo) {
    const now = Date.now();
    if (info.hashRate === undefined || now - this.lastSample < SAMPLE_MS) return;
    this.lastSample = now;

    const jth = info.hashRate > 0 ? info.power / (info.hashRate / 1000) : 0;
    this.history.push({
      t: now,
      hr: info.hashRate,
      vr: info.vrTemp,
      asic: info.temp,
      power: info.power,
      err: info.autotuneErrorPct ?? info.errorPercentage ?? 0,
      jth: info.autotuneJth || jth,
      freq: info.frequency,
      volt: info.coreVoltage,
      eraw: info.errorPercentage ?? 0,
    });

    const cutoff = now - MAX_RANGE_H * 3600_000;
    while (this.history.length && this.history[0].t < cutoff) this.history.shift();

    this.rebuildCharts();
    if (now - this.lastPersist > 60_000) this.persistHistory();
  }

  private mergeBackendStats(stats: any) {
    const idxT = stats.labels.indexOf('timestamp');
    const idx = (k: string) => stats.labels.indexOf(k);
    if (idxT === -1 || !stats.statistics?.length) return;

    const base = Date.now() - stats.currentTimestamp;
    const first = this.history.length ? this.history[0].t : Number.MAX_SAFE_INTEGER;
    const get = (row: number[], k: string) => (idx(k) !== -1 ? row[idx(k)] : 0) ?? 0;

    const old: Point[] = stats.statistics
      .map((row: number[]) => ({
        t: base + row[idxT],
        hr: get(row, 'hashrate'),
        vr: get(row, 'vrTemp'),
        asic: get(row, 'asicTemp'),
        power: get(row, 'power'),
        err: get(row, 'errorPercentage'),
        jth: get(row, 'hashrate') > 0 ? get(row, 'power') / (get(row, 'hashrate') / 1000) : 0,
        freq: 0,
        volt: 0,
      }))
      .filter((p: Point) => p.t < first);

    this.history = [...old, ...this.history].sort((a, b) => a.t - b.t);
    this.rebuildCharts();
    this.cdr.markForCheck();
  }

  private persistHistory() {
    this.lastPersist = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.history.filter(p => p.freq > 0)));
    } catch { /* quota or private mode */ }
  }

  private restoreHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as Point[];
      const cutoff = Date.now() - MAX_RANGE_H * 3600_000;
      this.history = raw.filter(p => p && p.t >= cutoff);
    } catch {
      this.history = [];
    }
  }

  // --- charts ---------------------------------------------------------------
  private rebuildCharts() {
    this.rebuildRegChart();
    const since = Date.now() - this.rangeHours * 3600_000;
    const pts = this.history.filter(p => p.t >= since);
    const now = Date.now();
    for (const o of [this.perfOptions, this.tuneOptions]) {
      o.scales.x.min = since;
      o.scales.x.max = now;
    }
    const series = (key: keyof Point) => pts.map(p => ({ x: p.t, y: p[key] }));
    const ds = (label: string, key: keyof Point, color: string, axis: string, fill = false) => ({
      label, data: series(key), borderColor: color, backgroundColor: color + '33',
      yAxisID: axis, fill, pointRadius: 0, borderWidth: 2, tension: 0.25,
    });

    this.perfChart = {
      datasets: [
        ds('Hashrate (GH/s)', 'hr', '#3b82f6', 'y', true),
        ds('ASIC °C', 'asic', '#f97316', 'y1'),
        ds('VR °C', 'vr', '#ef4444', 'y1'),
      ]
    };
    this.tuneChart = {
      datasets: [
        ds('Frequency (MHz)', 'freq', '#a855f7', 'y'),
        ds('Errors %', 'err', '#eab308', 'y1'),
        ds('J/TH', 'jth', '#22c55e', 'y1'),
      ]
    };
  }

  private buildOptions(left: string, right: string) {
    const grid = { color: 'rgba(255,255,255,.06)' };
    const ticks = { color: 'rgba(255,255,255,.6)' };
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: 'rgba(255,255,255,.8)' } } },
      scales: {
        x: {
          type: 'linear', grid,
          afterBuildTicks: (axis: any) => {
            const n = 6;
            axis.ticks = Array.from({ length: n + 1 }, (_, k) => ({ value: axis.min + (axis.max - axis.min) * k / n }));
          },
          ticks: {
            ...ticks, maxTicksLimit: 8,
            callback: (v: number) => new Date(v).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        },
        y: { position: 'left', grid, ticks, title: { display: true, text: left, color: 'rgba(255,255,255,.6)' } },
        y1: { position: 'right', grid: { drawOnChartArea: false }, ticks, title: { display: true, text: right, color: 'rgba(255,255,255,.6)' } },
      }
    };
  }

  private parseMap(s: string | undefined): VmapEntry[] {
    if (!s) return [];
    return s.split(',')
      .map(e => e.trim().split(':'))
      .filter(a => a.length === 2 && !isNaN(+a[0]) && !isNaN(+a[1]))
      .map(a => ({ freq: +a[0], mv: +a[1] }))
      .sort((a, b) => a.freq - b.freq);
  }
}
