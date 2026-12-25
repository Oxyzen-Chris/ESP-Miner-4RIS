import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type DashboardKind = 'classic' | 'enhanced';

const STORAGE_KEY = 'axeos.defaultDashboard';

@Injectable({ providedIn: 'root' })
export class DashboardPrefService {
  private readonly subject = new BehaviorSubject<DashboardKind>(this.read());
  public readonly default$ = this.subject.asObservable();

  get value(): DashboardKind {
    return this.subject.value;
  }

  set(kind: DashboardKind) {
    try {
      localStorage.setItem(STORAGE_KEY, kind);
    } catch { /* storage unavailable */ }
    this.subject.next(kind);
  }

  routeFor(kind: DashboardKind = this.value): string {
    return kind === 'enhanced' ? '/enhanced' : '/dashboard';
  }

  private read(): DashboardKind {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'enhanced' ? 'enhanced' : 'classic';
    } catch {
      return 'classic';
    }
  }
}
