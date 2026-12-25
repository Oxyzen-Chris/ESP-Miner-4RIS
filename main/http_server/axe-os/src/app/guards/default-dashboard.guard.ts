import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { DashboardPrefService } from '../services/dashboard-pref.service';

export const DefaultDashboardGuard: CanActivateFn = () => {
  const prefs = inject(DashboardPrefService);
  return inject(Router).parseUrl(prefs.routeFor());
};
