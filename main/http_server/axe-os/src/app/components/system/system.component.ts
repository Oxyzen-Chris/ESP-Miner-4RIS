import { Component, ElementRef, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { Observable, Subject, combineLatest, shareReplay, first, takeUntil, map } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { getHttpErrorMessage } from 'src/app/utils/error-handler';
import { ToastrService } from 'ngx-toastr';
import { SystemApiService } from 'src/app/services/system.service';
import { LiveDataService } from 'src/app/services/live-data.service';
import { LoadingService } from 'src/app/services/loading.service';
import { DateAgoPipe } from 'src/app/pipes/date-ago.pipe';
import { ByteSuffixPipe } from 'src/app/pipes/byte-suffix.pipe';
import { SystemInfo as ISystemInfo, SystemAsic as ISystemASIC, GenericResponse, } from 'src/app/generated/models';
import { I18nService } from 'src/app/i18n/i18n.service';

type TableRow = {
  label: string;
  value: string;
  class?: string;
  valueClass?: string;
  color?: string;
  isSensitiveData?: boolean;
  tooltip?: string;
}

type CombinedData = {
  info: ISystemInfo,
  asic: ISystemASIC
};

@Component({
    selector: 'app-system',
    templateUrl: './system.component.html',
    standalone: false
})
export class SystemComponent implements OnInit, OnDestroy {
  public systemRows$: Observable<TableRow[]>;
  public isConnected$: Observable<boolean>;

  public lcdText = '';
  public lcdFontSize = 28;
  public lcdScrollText = '';
  public lcdScrollEnabled = 0;
  public readonly lcdFontSizes = [16, 20, 24, 28];
  private lcdCanvas?: ElementRef<HTMLCanvasElement>;
  private lcdLoaded = false;

  @ViewChild('lcdCanvas') set lcdCanvasRef(ref: ElementRef<HTMLCanvasElement> | undefined) {
    this.lcdCanvas = ref;
    if (ref) setTimeout(() => this.drawLcd());
  }

  private destroy$ = new Subject<void>();
  private destroyed = false;

  constructor(
    private systemService: SystemApiService,
    private liveDataService: LiveDataService,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    private i18n: I18nService,
  ) {
    this.isConnected$ = this.liveDataService.connected$;
    
    const info$ = this.liveDataService.info$;
    const asic$ = this.systemService.getAsicSettings().pipe(
      shareReplay({ refCount: true, bufferSize: 1 })
    );

    const combinedData$ = combineLatest([info$, asic$]).pipe(
      map(([info, asic]) => ({ info, asic }))
    );

    this.systemRows$ = combinedData$.pipe(
      map(data => this.getSystemRows(data))
    );
  }

  ngOnInit() {
    this.liveDataService.info$.pipe(first(), takeUntil(this.destroy$)).subscribe(info => {
      if (this.lcdLoaded) return;
      this.lcdLoaded = true;
      this.lcdText = info.lcdText ?? '4RiS Mine';
      this.lcdFontSize = info.lcdFontSize ?? 28;
      this.lcdScrollText = info.lcdScrollText ?? '';
      this.lcdScrollEnabled = info.lcdScrollEnabled ?? 0;
      this.drawLcd();
    });
    this.systemRows$
      .pipe(first(), this.loadingService.lockUIUntilComplete(), takeUntil(this.destroy$))
      .subscribe();
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.destroy$.next();
    this.destroy$.complete();
  }

  trackByRowLabel(index: number, row: TableRow): string {
    return row.label;
  }

  getWifiRssiColor(rssi: number): string {
    if (rssi > -50) return 'text-green-500';
    if (rssi <= -50 && rssi > -60) return 'text-blue-500';
    if (rssi <= -60 && rssi > -70) return 'text-orange-500';

    return 'text-red-500';
  }

  getWifiRssiTooltip(rssi: number): string {
    if (rssi > -50) return 'Excellent';
    if (rssi <= -50 && rssi > -60) return 'Good';
    if (rssi <= -60 && rssi > -70) return 'Fair';

    return 'Weak';
  }

  getSystemRows(data: CombinedData): TableRow[] {
    const rows: TableRow[] = [
      { label: 'Device Model', value: data.asic.deviceModel || 'Other', color: data.asic.swarmColor || 'gray' },
      { label: 'Board Version', value: data.info.boardVersion },
      { label: 'ASIC Type', value: (data.asic.asicCount > 1 ? data.asic.asicCount + 'x ' : ' ') + data.asic.ASICModel, class: 'pb-6' },
      { label: 'Uptime', value: DateAgoPipe.transform(data.info.uptimeSeconds) },
      { label: 'Total Uptime', value: DateAgoPipe.transform(data.info.totalUptimeSeconds || 0) },
      { label: 'Total Log2 Work', value: (data.info.totalLog2Work || 0).toFixed(6) },
      { label: 'Total Hashes', value: new Intl.NumberFormat(this.i18n.locale, { maximumFractionDigits: 0 }).format(data.info.totalHashes || 0)},
      { label: 'Reset Reason', value: data.info.resetReason, class: 'pb-6' },
      { label: 'Wi-Fi SSID', value: data.info.ssid, isSensitiveData: true },
      { label: 'Wi-Fi Status', value: data.info.wifiStatus },
      { label: 'Wi-Fi RSSI', value: data.info.wifiRSSI + ' dBm', valueClass: this.getWifiRssiColor(data.info.wifiRSSI), tooltip: this.getWifiRssiTooltip(data.info.wifiRSSI) },
      { label: 'Wi-Fi IPv4', value: data.info.ipv4},
      { label: 'Wi-Fi IPv6', value: data.info.ipv6, class: 'pb-6', isSensitiveData: true},
      { label: 'MAC Address', value: data.info.macAddr, class: 'pb-6', isSensitiveData: true },
      { label: 'CPU Usage', value: data.info.cpuUsage.toFixed(1) + '%'},
      { label: 'Free Heap Memory', value: ByteSuffixPipe.transform(data.info.freeHeap)},
      { label: '• Internal', value: ByteSuffixPipe.transform(data.info.freeHeapInternal)},
      { label: '• Spiram', value: ByteSuffixPipe.transform(data.info.freeHeapSpiram) },
      { label: '• Min Free (All Time)', value: ByteSuffixPipe.transform(data.info.minFreeHeap)},
      { label: '• Max Alloc Block', value: ByteSuffixPipe.transform(data.info.maxAllocHeap), class: 'pb-6' },
      { label: 'Firmware Version', value: data.info.version },
    ];

    if (data.info.useCustomWWW === 1) {
      rows.push({ label: 'AxeOS Version', value: data.info.axeOSVersion });
    }

    rows.push({ label: 'ESP-IDF Version', value: data.info.idfVersion });

    return rows;
  }

  pick(rows: TableRow[], label: string): string {
    return rows.find(r => r.label === label)?.value ?? '';
  }

  restart(): void {
    if (!confirm('Are you sure you want to restart the device?')) return;
    this.systemService.restart().subscribe({
      next: () => this.toastr.success('Restart command sent.'),
      error: () => this.toastr.error('Restart failed')
    });
  }

  // Same rule as the firmware: largest gothic size not above the chosen one that fits the 128 px width
  drawLcd(): void {
    const canvas = this.lcdCanvas?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const draw = () => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const text = this.lcdText || '4RiS Mine';
      let idx = 0;
      this.lcdFontSizes.forEach((s: number, i: number) => { if (s <= this.lcdFontSize) idx = i; });
      for (; idx > 0; idx--) {
        ctx.font = `700 ${this.lcdFontSizes[idx]}px UnifrakturCook`;
        if (ctx.measureText(text).width <= canvas.width - 2) break;
      }
      ctx.font = `700 ${this.lcdFontSizes[idx]}px UnifrakturCook`;
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
    };
    draw();
    // The web font may finish loading after the component is gone: redraw only if the canvas is still alive
    document.fonts?.load('700 24px UnifrakturCook').then(() => { if (!this.destroyed && canvas.isConnected) draw(); }).catch(() => undefined);
  }

  saveLcd(show: boolean): void {
    this.systemService.updateSystem('', { lcdText: this.lcdText, lcdFontSize: this.lcdFontSize }).subscribe({
      next: () => {
        this.toastr.success('LCD text saved');
        if (show) this.identifyDevice();
      },
      error: (err: HttpErrorResponse) => this.toastr.error(`Could not save the LCD text. ${getHttpErrorMessage(err)}`)
    });
  }

  saveLcdScroll(test: boolean): void {
    this.systemService.updateSystem('', { lcdScrollText: this.lcdScrollText, lcdScrollEnabled: this.lcdScrollEnabled }).subscribe({
      next: () => {
        this.toastr.success('Scrolling text saved');
        if (test) {
          this.systemService.identifyScroll().subscribe({
            error: (err: HttpErrorResponse) => this.toastr.error(`Could not start the scroll. ${getHttpErrorMessage(err)}`)
          });
        }
      },
      error: (err: HttpErrorResponse) => this.toastr.error(`Could not save the scrolling text. ${getHttpErrorMessage(err)}`)
    });
  }

  identifyDevice(): void {
    this.systemService.identify()
      .pipe(this.loadingService.lockUIUntilComplete())
      .subscribe({
        next: (result) => {
          this.toastr.success((result as GenericResponse).message);
        },
        error: (err: HttpErrorResponse) => {
          this.toastr.error(`Could not identify device. ${getHttpErrorMessage(err)}`);
        }
      });
  }
}
