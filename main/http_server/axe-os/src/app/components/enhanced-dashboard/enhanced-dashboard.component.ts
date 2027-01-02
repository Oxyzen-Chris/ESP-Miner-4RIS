import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { ModalComponent } from '../modal/modal.component';
import { Subject, forkJoin, of, takeUntil, timer } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SystemInfo as ISystemInfo, SystemHistory } from 'src/app/generated/models';
import { I18nService } from 'src/app/i18n/i18n.service';
import { LiveDataService } from 'src/app/services/live-data.service';
import { SystemApiService } from 'src/app/services/system.service';
import { BestShareProof, CoinbaseTx, Template, buildCoinbase, buildProof, parseCoinbase } from 'src/app/utils/btc-proof';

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
  exp?: number;
}

export interface FleetRow {
  host: string;
  online: boolean;
  name: string;
  version: string;
  freq: number;
  volt: number;
  hr: number;
  hr1h: number;
  asic: number;
  vr: number;
  power: number;
  err: number;
  hunt: boolean;
  status: '' | 'warn' | 'bad';
}

const FLEET_KEY = 'axeos.fleet.v1';
const FLEET_SCANNED_KEY = 'axeos.fleet.scanned.v1';
const FLEET_POLL_MS = 10_000;

interface VmapEntry { freq: number; mv: number; }
export interface HealthAlert { level: 'bad' | 'warn'; msg: string; }
interface PoolEventView { time: number; label: string; level: 'ok' | 'warn' | 'bad'; }

const MAX_CHART_POINTS = 480;
const MAX_RESTORED_POINTS = 2000; // 3 h at one sample every 10 s is 1080
const LONG_REFRESH_MS = 60_000;
const POOL_EVENT_LABELS: Record<number, [string, 'ok' | 'warn' | 'bad']> = {
  1: ['Connected to the primary pool', 'ok'],
  2: ['Connected to the fallback pool', 'warn'],
  3: ['Switched to the fallback pool', 'warn'],
  4: ['Switched back to the primary pool', 'ok'],
  5: ['All pools unreachable: mining paused', 'bad'],
  6: ['Pool reachable again: mining resumed', 'ok'],
  7: ['Fallback pool failed, trying the primary', 'bad'],
};
const AUTOTUNE_REASONS = ['-', 'Stable', 'Marginal errors', 'Unstable (errors / hashrate)', 'UART link errors', 'Hard limit', 'Thermal prediction', 'Undervolt search'];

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
  public readonly ranges = [
    { h: 1, label: '1H' }, { h: 2, label: '2H' }, { h: 3, label: '3H' }, { h: 24, label: '24H' }, { h: 168, label: '7D' },
  ];
  public longLoading = false;
  public coinbase: CoinbaseTx | null = null;
  public coinbaseHex = '';
  public coinbaseError = '';
  public coinbaseTpl: Template | null = null;
  public proof: BestShareProof | null = null;
  public proofError = '';
  public proofRaw: any = null;
  private lastBestSeen = -1;
  public healthScore = 100;
  public healthAlerts: HealthAlert[] = [];
  public poolEvents: PoolEventView[] = [];
  private longHistory: Point[] = [];
  private lastLongLoad = 0;
  public chartVisible = true;
  public perfChart: any = { datasets: [] };
  public tuneChart: any = { datasets: [] };
  public perfOptions: any = this.buildOptions('GH/s', '°C');
  public tuneOptions: any = this.buildOptions('MHz', 'Err % / J/TH');
  public vmap: VmapEntry[] = [];
  public vfail: VmapEntry[] = [];

  public fleetHosts: string[] = this.loadFleetHosts();
  public fleet: FleetRow[] = [];

  private loadFleetHosts(): string[] {
    let stored: string[] | null = null;
    try {
      const a = JSON.parse(localStorage.getItem(FLEET_KEY) ?? 'null');
      if (Array.isArray(a) && a.length) stored = a.map(String);
    } catch { /* ignore */ }
    // first use in this browser: discover the miners of the local network automatically
    if (!localStorage.getItem(FLEET_SCANNED_KEY)) queueMicrotask(() => this.scanFleet());
    return stored ?? [location.host];
  }

  setFleet(value: string) {
    const hosts = value.split(/[\s,;]+/).map(h => h.replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim()).filter(h => h);
    this.fleetHosts = Array.from(new Set(hosts.length ? hosts : [location.host]));
    localStorage.setItem(FLEET_KEY, JSON.stringify(this.fleetHosts));
    this.pollFleet();
  }

  public fleetScanning = false;
  public fleetScanFound = -1;

  // Probes the /24 of this device for other miners (same discovery idea as the Swarm page) and merges them into the list
  async scanFleet() {
    if (this.fleetScanning) return;
    const own = (this.info as any)?.ipv4 ?? (this.info as any)?.hostip ?? '';
    const isIp = (s: string) => /^\d+\.\d+\.\d+\.\d+$/.test(s);
    const base = isIp(location.hostname) ? location.hostname : isIp(own) ? own : '';
    if (!base) {
      this.toastr.warning('Cannot determine the local subnet: open this page by IP address');
      return;
    }
    const prefix = base.split('.').slice(0, 3).join('.');
    this.fleetScanning = true;
    this.fleetScanFound = 0;
    this.cdr.markForCheck();
    const found: string[] = [];
    const queue = Array.from({ length: 254 }, (_, i) => `${prefix}.${i + 1}`);
    const probe = async (ip: string) => {
      const ac = new AbortController();
      const to = setTimeout(() => ac.abort(), 2500);
      try {
        const r = await fetch(`${location.protocol}//${ip}/api/system/info`, { signal: ac.signal });
        const j: any = await r.json();
        if (j && j.ASICModel && j.hashRate !== undefined) found.push(ip);
      } catch { /* no miner here */ } finally { clearTimeout(to); }
    };
    const worker = async () => { for (let ip = queue.shift(); ip; ip = queue.shift()) await probe(ip); };
    await Promise.all(Array.from({ length: 64 }, worker));
    const added = found.filter(ip => !this.fleetHosts.includes(ip));
    const merged = Array.from(new Set([...this.fleetHosts, ...found]))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    this.fleetHosts = merged.length ? merged : [location.host];
    localStorage.setItem(FLEET_KEY, JSON.stringify(this.fleetHosts));
    localStorage.setItem(FLEET_SCANNED_KEY, '1');
    this.fleetScanFound = found.length;
    this.fleetScanning = false;
    if (added.length) this.toastr.success(`${added.length} miner(s) added to the fleet`);
    this.pollFleet();
  }

  private async fetchFleetRow(host: string): Promise<FleetRow> {
    const ac = new AbortController();
    const to = setTimeout(() => ac.abort(), 4000);
    try {
      const r = await fetch(`${location.protocol}//${host}/api/system/info`, { signal: ac.signal });
      const j: any = await r.json();
      const temp = Number(j.temp ?? 0), vr = Number(j.vrTemp ?? 0), err = Number(j.errorPercentage ?? 0);
      return {
        host, online: true, name: String(j.hostname ?? ''), version: String(j.version ?? ''),
        freq: Number(j.targetFrequency ?? j.frequency ?? 0), volt: Number(j.coreVoltage ?? 0),
        hr: Number(j.hashRate ?? 0), hr1h: Number(j.hashRate_1h ?? 0) || Number(j.hashRate ?? 0),
        asic: temp, vr, power: Number(j.power ?? 0), err, hunt: j.autotuneHunt === 1,
        status: temp >= 70 || vr >= 85 ? 'bad' : err >= 3 || vr >= 80 ? 'warn' : ''
      };
    } catch {
      return { host, online: false, name: '', version: '', freq: 0, volt: 0, hr: 0, hr1h: 0, asic: 0, vr: 0, power: 0, err: 0, hunt: false, status: 'bad' };
    } finally {
      clearTimeout(to);
    }
  }

  private async pollFleet() {
    const rows = await Promise.all(this.fleetHosts.map(h => this.fetchFleetRow(h)));
    this.fleet = rows;
    this.netDiffFleet = this.info?.networkDifficulty ?? this.netDiffFleet;
    this.cdr.markForCheck();
  }

  private netDiffFleet = 0;

  // Odds are additive: each ASIC draws independently, so the fleet odds are those of the summed hashrate
  get fleetTotals(): { online: number; total: number; hr: number; hr1h: number; power: number; jth: number;
    odds: { meanYears: number; day: number; month: number; year: number } | null } {
    const on = this.fleet.filter(r => r.online);
    const hr = on.reduce((a, r) => a + r.hr, 0);
    const hr1h = on.reduce((a, r) => a + r.hr1h, 0);
    const power = on.reduce((a, r) => a + r.power, 0);
    const d = this.netDiffFleet;
    let odds = null;
    if (hr1h > 0 && d > 0) {
      const meanS = (d * 4294967296) / (hr1h * 1e9);
      const p = (s: number) => -Math.expm1(-s / meanS) * 100;
      odds = { meanYears: meanS / 31557600, day: p(86400), month: p(2629800), year: p(31557600) };
    }
    return { online: on.length, total: this.fleet.length, hr, hr1h, power, jth: hr > 0 ? power / (hr / 1000) : 0, odds };
  }

  @ViewChild('restartModal') restartModal?: ModalComponent;

  constructor(
    private live: LiveDataService,
    private systemService: SystemApiService,
    private toastr: ToastrService,
    private cdr: ChangeDetectorRef,
    private i18n: I18nService
  ) {}

  public effChart: any = { datasets: [] };
  public effOptions: any = this.buildOptions('GH/s', 'Measured / expected %');
  public thermChart: any = { datasets: [] };
  public thermOptions: any = this.buildScatterOptions();
  public effAvg = 0;
  public statsError = false;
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
    return t ? new Date(t * 1000).toLocaleString(this.i18n.locale) : '-';
  }

  get clkApplied(): number {
    return this.info?.asicClkDelayApplied ?? 16;
  }

  // v3.1.22: block odds are proportional to hashrate only (best diff is not progress)
  get blockOdds(): { meanYears: number; day: number; month: number; year: number; netShare: number } | null {
    const hr = (this.info?.hashRate_1h || this.info?.hashRate || 0) * 1e9;
    const d = this.info?.networkDifficulty ?? 0;
    if (hr <= 0 || d <= 0) return null;
    const meanS = (d * 4294967296) / hr;
    const p = (s: number) => -Math.expm1(-s / meanS);
    return {
      meanYears: meanS / 31557600,
      day: p(86400) * 100,
      month: p(2629800) * 100,
      year: p(31557600) * 100,
      netShare: (hr / ((d * 4294967296) / 600)) * 1e9
    };
  }

  get yearsLabel(): string {
    return this.i18n.locale.startsWith('en') ? 'years' : this.i18n.locale.startsWith('fr') ? 'ans' : this.i18n.locale.startsWith('es') ? 'años' : 'anos';
  }

  oneIn(pct: number): string {
    return pct > 0 ? Math.round(100 / pct).toLocaleString(this.i18n.locale) : '-';
  }

  onAutotuneChange(value: string) {
    this.systemService.updateSystem('', { autotune: Number(value) }).subscribe({
      next: () => this.toastr.success(Number(value) === 1 ? 'Autotune enabled' : 'Autotune disabled'),
      error: () => this.toastr.error('Failed to save the autotune setting')
    });
  }

  onAutoShareDiffChange(value: string) {
    this.systemService.updateSystem('', { autoShareDiff: Number(value) }).subscribe({
      next: () => this.toastr.success(Number(value) === 1 ? 'Automatic share difficulty enabled' : 'Automatic share difficulty disabled'),
      error: () => this.toastr.error('Failed to save the automatic share difficulty')
    });
  }

  onHuntChange(value: string) {
    this.systemService.updateSystem('', { autotuneHunt: Number(value) }).subscribe({
      next: () => this.toastr.success(Number(value) === 1 ? 'Block hunt mode enabled' : 'Block hunt mode disabled'),
      error: () => this.toastr.error('Failed to save the block hunt mode')
    });
  }

  onHuntMaxChange(value: string) {
    const f = Math.round(Number(value));
    if (!Number.isFinite(f) || f < 690 || f > 900) {
      this.toastr.error('Hunt ceiling must be between 690 and 900 MHz');
      return;
    }
    this.systemService.updateSystem('', { autotuneHuntMaxFreq: f }).subscribe({
      next: () => this.toastr.success('Hunt ceiling saved'),
      error: () => this.toastr.error('Failed to save the hunt ceiling')
    });
  }

  get stableRef(): { f: number; v: number; t: number; vr: number; p: number; ghs: number; jth: number; date: string } | null {
    const a = (this.info?.autotuneRef ?? '').split(',').map(Number);
    if (a.length < 7 || a.slice(0, 7).some(x => !Number.isFinite(x)) || !a[0]) return null;
    return { f: a[0], v: a[1], t: a[2], vr: a[3], p: a[4], ghs: a[5], jth: a[6],
      date: a[7] > 1e9 ? new Date(a[7] * 1000).toLocaleString(this.i18n.locale) : '' };
  }

  restoreRef() {
    const r = this.stableRef;
    if (!r) return;
    this.systemService.updateSystem('', { frequency: r.f, coreVoltage: r.v, autotuneHuntMaxFreq: r.f }).subscribe({
      next: () => this.toastr.success('Stable reference restored'),
      error: () => this.toastr.error('Failed to restore the stable reference')
    });
  }

  public readonly huntTemps = [60, 61, 62, 63, 64, 65, 66];

  onHuntTempChange(value: string) {
    const t = Math.round(Number(value));
    if (!this.huntTemps.includes(t)) return;
    this.systemService.updateSystem('', { autotuneHuntTemp: t }).subscribe({
      next: () => this.toastr.success('Hunt ASIC limit saved'),
      error: () => this.toastr.error('Failed to save the hunt ASIC limit')
    });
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
    timer(0, FLEET_POLL_MS).pipe(takeUntil(this.destroy$)).subscribe(() => this.pollFleet());
    this.restoreHistory();
    this.rebuildCharts();

    this.systemService.getStatistics(['hashrate'], ['asicTemp', 'vrTemp', 'errorPercentage'])
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: stats => { this.statsError = false; this.mergeBackendStats(stats); },
        error: () => { this.statsError = true; this.cdr.markForCheck(); }
      });

    this.live.info$.pipe(takeUntil(this.destroy$)).subscribe(info => {
      this.info = info;
      this.vmap = this.parseMap(info.autotuneVmap);
      this.vfail = this.parseMap(info.autotuneVfail);
      this.updateHealth(info);
      this.updatePoolEvents(info);
      this.sample(info);
      if (info.bestSessionDiff !== this.lastBestSeen) {
        this.lastBestSeen = info.bestSessionDiff;
        this.loadProof();
      }      if (this.rangeHours > MAX_RANGE_H && Date.now() - this.lastLongLoad > LONG_REFRESH_MS) this.loadLongHistory();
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
    if (hours > MAX_RANGE_H) {
      this.longHistory = [];
      this.loadLongHistory();
    }
    this.rebuildCharts();
    this.cdr.markForCheck();
  }

  // Coinbase decoding and best-share verification run in the browser from raw data served by the device
  public loadProof() {
    this.systemService.getProof().pipe(takeUntil(this.destroy$)).subscribe({
      next: p => {
        this.proofRaw = p;
        this.decodeCoinbase(p?.template);
        this.proofError = '';
        try {
          this.proof = p?.best ? buildProof(p.best) : null;
        } catch (e) {
          this.proof = null;
          this.proofError = String(e);
        }
        this.cdr.markForCheck();
      },
      error: () => { this.proofError = 'Proof data unavailable'; this.cdr.markForCheck(); }
    });
  }

  private decodeCoinbase(t: Template | undefined) {
    this.coinbase = null;
    this.coinbaseTpl = t ?? null;
    this.coinbaseError = '';
    if (!t) return;
    try {
      const raw = buildCoinbase(t, '00'.repeat(t.extranonce2Len));
      this.coinbaseHex = Array.from(raw, b => b.toString(16).padStart(2, '0')).join('');
      this.coinbase = parseCoinbase(raw);
    } catch (e) {
      this.coinbaseError = String(e);
    }
  }

  get versionBitsHex(): string {
    return ((this.proofRaw?.best?.versionBits ?? 0) >>> 0).toString(16).padStart(8, '0');
  }

  public isUserOutput(address: string): boolean {
    const user = (this.info?.stratumUser ?? '').split('.')[0];
    return !!address && address === user;
  }

  public btc(sats: bigint): string {
    const s = sats.toString().padStart(9, '0');
    return s.slice(0, -8) + '.' + s.slice(-8);
  }

  public toggleChart() {
    this.chartVisible = !this.chartVisible;
    if (this.chartVisible) this.rebuildCharts();
  }

  // 24 h / 7 d come from the device (RAM history, averaged); they restart empty after a reboot
  private loadLongHistory() {
    this.lastLongLoad = Date.now();
    this.longLoading = true;
    const range = this.rangeHours > 24 ? '7d' : '24h';
    this.systemService.getHistory(range).pipe(takeUntil(this.destroy$)).subscribe({
      next: h => {
        this.longHistory = this.parseHistory(h);
        this.longLoading = false;
        this.rebuildCharts();
        this.cdr.markForCheck();
      },
      error: () => {
        this.longLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private parseHistory(h: SystemHistory): Point[] {
    const f = (k: string) => h.fields.indexOf(k);
    const [iT, iHr, iTemp, iVr, iP, iErr, iF, iV] = ['t', 'hr', 'temp', 'vr', 'power', 'err', 'freq', 'volt'].map(f);
    const base = Date.now() - h.now * 1000;
    return h.data
      .filter(r => r.length >= h.fields.length)
      .map(r => ({
        t: base + r[iT] * 1000,
        hr: r[iHr], asic: r[iTemp], vr: r[iVr], power: r[iP], err: r[iErr], freq: r[iF], volt: r[iV],
        jth: r[iHr] > 0 ? r[iP] / (r[iHr] / 1000) : 0,
      }));
  }

  // --- health score -----------------------------------------------------------
  private updateHealth(i: ISystemInfo) {
    const alerts: HealthAlert[] = [];
    let score = 100;
    const hit = (level: 'bad' | 'warn', msg: string, penalty: number) => { alerts.push({ level, msg }); score -= penalty; };
    if (i.overheat_mode === 1) hit('bad', 'Overheat mode active', 40);
    if (i.power_fault) hit('bad', 'Power fault', 40);
    if (i.hardware_fault) hit('bad', 'Hardware fault', 40);
    if (i.temp >= 65) hit('bad', 'ASIC temperature too high', 25);
    else if (i.temp >= 60) hit('warn', 'ASIC temperature high', 8);
    if (i.vrTemp >= 85) hit('bad', 'VR temperature too high', 20);
    else if (i.vrTemp >= 75) hit('warn', 'VR temperature high', 5);
    const rej = this.rejectedPct;
    if (rej > 2) hit('bad', 'Rejected shares above 2%', 20);
    else if (rej > 0.5) hit('warn', 'Rejected shares above 0.5%', 6);
    if (i.errorPercentage > 3) hit('bad', 'ASIC errors above 3%', 20);
    else if (i.errorPercentage > 1.8) hit('warn', 'ASIC errors above 1.8%', 8);
    if (this.uartErrorPct > 0.1) hit('bad', 'UART link errors above 0.1%', 10);
    else if (this.uartErrorPct > 0.01) hit('warn', 'UART link errors detected', 3);
    if (i.miningPaused) hit('warn', 'Mining paused', 30);
    else if (!((i.poolConnectedSeconds ?? 0) > 0 || i.responseTime > 0)) hit('bad', 'Pool not connected', 30);
    else if (i.isUsingFallbackStratum) hit('warn', 'Running on the fallback pool', 10);
    if (i.uptimeSeconds > 600) {
      if (this.hashPct > 0 && this.hashPct < 85) hit('bad', 'Hashrate below 85% of expected', 15);
      else if (this.hashPct > 0 && this.hashPct < 92) hit('warn', 'Hashrate below 92% of expected', 5);
    }
    if (i.autotune && i.autotuneState === 4) hit('warn', 'Autotune in fault state', 10);
    this.healthScore = Math.max(0, Math.round(score));
    this.healthAlerts = alerts;
  }

  get healthClass(): string {
    return this.healthScore >= 85 ? 'ok' : this.healthScore >= 60 ? 'warn' : 'bad';
  }

  get autotuneReason(): string {
    return AUTOTUNE_REASONS[this.info?.autotuneReasonCode ?? 0] ?? '-';
  }

  // --- pool timeline ----------------------------------------------------------
  private updatePoolEvents(i: ISystemInfo) {
    const ev = i.poolEvents ?? [];
    const boot = Date.now() - i.uptimeSeconds * 1000;
    this.poolEvents = ev.slice().reverse().map(e => {
      const [label, level] = POOL_EVENT_LABELS[e.e] ?? ['Unknown event', 'warn'];
      return { time: boot + e.t * 1000, label, level };
    });
  }

  public clock(t: number): string {
    const d = new Date(t);
    const sameDay = d.toDateString() === new Date().toDateString();
    return sameDay
      ? d.toLocaleTimeString(this.i18n.locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : d.toLocaleString(this.i18n.locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  // --- diagnostic export ------------------------------------------------------
  public exportDiagnostics() {
    const strip = (o: any) => {
      const out = { ...o };
      for (const k of ['ssid', 'ipv4', 'ipv6', 'macAddr', 'stratumUser', 'fallbackStratumUser', 'hostname', 'fullHostname',
        'mdnsHostname', 'wifiStatus', 'wifiRSSI', 'stratumCert', 'fallbackStratumCert', 'stratumPassword', 'fallbackStratumPassword']) {
        delete out[k];
      }
      if (Array.isArray(out.pools)) {
        out.pools = out.pools.map((p: any) => {
          const q = { ...p };
          for (const k of ['user', 'pass', 'password', 'cert']) delete q[k];
          return q;
        });
      }
      return out;
    };
    forkJoin({
      info: this.systemService.getInfo().pipe(catchError(() => of(this.info))),
      asic: this.systemService.getAsicSettings().pipe(catchError(() => of(null))),
      history24h: this.systemService.getHistory('24h').pipe(catchError(() => of(null))),
    }).subscribe(({ info, asic, history24h }) => {
      const report = {
        generatedAt: new Date().toISOString(),
        info: info ? strip(info) : null,
        asic,
        history24h,
        browserHistory: this.history.slice(-360),
      };
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `axeos-diagnostic-${info?.version ?? 'unknown'}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      this.toastr.success('Diagnostic exported (personal data removed)');
    });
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
      // actualFrequency follows autotune climbs; frequency is only the persisted (validated) value
      freq: info.actualFrequency ? Math.round(info.actualFrequency) : (info.targetFrequency ?? info.frequency),
      volt: info.coreVoltage,
      eraw: info.errorPercentage ?? 0,
      exp: info.expectedHashrate,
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

    const cutoff = Date.now() - MAX_RANGE_H * 3600_000;
    this.history = [...old.filter(p => p.t >= cutoff), ...this.history].sort((a, b) => a.t - b.t);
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
      const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      const cutoff = Date.now() - MAX_RANGE_H * 3600_000;
      this.history = Array.isArray(raw)
        ? (raw as Point[])
            .filter(p => p && typeof p === 'object' && typeof p.t === 'number' && typeof p.hr === 'number' && p.t >= cutoff &&
              Number.isFinite(p.hr) && typeof p.asic === 'number' && typeof p.vr === 'number')
            .slice(-MAX_RESTORED_POINTS)
        : [];
    } catch {
      this.history = [];
    }
  }

  // --- charts ---------------------------------------------------------------
  private rebuildCharts() {
    this.rebuildRegChart();
    const since = Date.now() - this.rangeHours * 3600_000;
    const source = this.rangeHours > MAX_RANGE_H ? this.longHistory : this.history;
    const pts = this.decimate(source.filter(p => p.t >= since));
    const now = Date.now();
    const long = this.rangeHours > 24;
    const fmt = long
      ? (v: number) => new Date(v).toLocaleString(this.i18n.locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
      : (v: number) => new Date(v).toLocaleTimeString(this.i18n.locale, { hour: '2-digit', minute: '2-digit' });
    this.perfOptions.scales.x.ticks.callback = fmt;
    this.tuneOptions.scales.x.ticks.callback = fmt;
    for (const o of [this.perfOptions, this.tuneOptions]) {
      o.scales.x.min = since;
      o.scales.x.max = now;
    }
    const series = (key: keyof Point) => pts.map(p => ({ x: p.t, y: p[key] }));
    const ds = (label: string, key: keyof Point, color: string, axis: string, fill = false) => ({
      label, data: series(key), borderColor: color, backgroundColor: color + '33',
      yAxisID: axis, fill, pointRadius: 0, borderWidth: 2, tension: 0.25,
    });

    if (this.chartVisible) this.perfChart = {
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
    this.rebuildEfficiencyCharts(pts, since, now, fmt);
  }

  // v3.1.23: effective vs expected hashrate, and ASIC/VR temperature against frequency
  private rebuildEfficiencyCharts(pts: Point[], since: number, now: number, fmt: (v: number) => string) {
    const withExp = pts.filter(p => (p.exp ?? 0) > 0 && p.hr > 0);
    const ratio = withExp.map(p => ({ x: p.t, y: (p.hr / (p.exp as number)) * 100 }));
    this.effAvg = ratio.length ? ratio.reduce((s, r) => s + r.y, 0) / ratio.length : 0;
    this.effOptions.scales.x.min = since;
    this.effOptions.scales.x.max = now;
    this.effOptions.scales.x.ticks.callback = fmt;
    const line = (label: string, data: any[], color: string, axis: string, dash?: number[]) => ({
      label: this.i18n.t(label), data, borderColor: color, backgroundColor: color + '33', yAxisID: axis,
      pointRadius: 0, borderWidth: 2, tension: 0.25, borderDash: dash,
    });
    this.effChart = {
      datasets: [
        line('Measured (GH/s)', withExp.map(p => ({ x: p.t, y: p.hr })), '#3b82f6', 'y'),
        line('Expected (GH/s)', withExp.map(p => ({ x: p.t, y: p.exp })), '#9ca3af', 'y', [6, 4]),
        line('Measured / expected %', ratio, '#22c55e', 'y1'),
      ]
    };
    const hot = pts.filter(p => p.freq > 0 && p.asic > 0);
    const dot = (label: string, key: 'asic' | 'vr', color: string) => ({
      label, data: hot.map(p => ({ x: p.freq, y: p[key] })), borderColor: color, backgroundColor: color + '88',
      showLine: false, pointRadius: 2, pointHoverRadius: 4,
    });
    this.thermChart = { datasets: [dot('ASIC °C', 'asic', '#f97316'), dot('VR °C', 'vr', '#ef4444')] };
  }

  private buildScatterOptions() {
    const grid = { color: 'rgba(255,255,255,.06)' };
    const ticks = { color: 'rgba(255,255,255,.6)' };
    const title = (text: string) => ({ display: true, text, color: 'rgba(255,255,255,.6)' });
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'nearest', intersect: false },
      plugins: { legend: { labels: { color: 'rgba(255,255,255,.8)' } } },
      scales: {
        x: { type: 'linear', grid, ticks, title: title('MHz') },
        y: { position: 'left', grid, ticks, title: title('°C') },
      }
    };
  }

  // Keep charts cheap: bucket-average down to MAX_CHART_POINTS points
  private decimate(pts: Point[]): Point[] {
    if (pts.length <= MAX_CHART_POINTS) return pts;
    const size = Math.ceil(pts.length / MAX_CHART_POINTS);
    const out: Point[] = [];
    for (let k = 0; k < pts.length; k += size) {
      const b = pts.slice(k, k + size);
      const avg = (key: keyof Point) => b.reduce((s, p) => s + ((p[key] as number) ?? 0), 0) / b.length;
      out.push({
        t: b[b.length - 1].t, hr: avg('hr'), vr: avg('vr'), asic: avg('asic'), power: avg('power'),
        err: avg('err'), jth: avg('jth'), freq: avg('freq'), volt: avg('volt'), exp: avg('exp'),
      });
    }
    return out;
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
