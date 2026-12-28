import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, shareReplay, tap } from 'rxjs/operators';


import { GITHUB_RELEASES_API } from './github-config';

export interface GithubAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

export interface GithubRelease {
  id: number;
  tag_name: string;
  name: string;
  prerelease: boolean;
  body: string;
  html_url: string;
  published_at: string;
  assets: GithubAsset[];
}

const CACHE_KEY = 'axeos.github.releases.v1';
const CACHE_TTL_MS = 30 * 60 * 1000;

@Injectable({
  providedIn: 'root'
})
export class GithubUpdateService {
  private releases$: Observable<GithubRelease[]> | null = null;

  constructor(
    private httpClient: HttpClient
  ) { }

  // Cached for 30 min (memory + localStorage): the anonymous GitHub API allows 60 requests/hour.
  // On 403/429 (rate limit) or network errors, the last cached list is served when available.
  public getReleases(): Observable<GithubRelease[]> {
    const cached = this.readCache();
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) return of(cached.releases);
    if (!this.releases$) {
      this.releases$ = this.httpClient.get<GithubRelease[]>(`${GITHUB_RELEASES_API}?per_page=100`).pipe(
        map((releases: GithubRelease[]) => releases.filter((release: GithubRelease) => !release.prerelease)),
        tap(releases => this.writeCache(releases)),
        catchError(err => {
          this.releases$ = null;
          if (cached) return of(cached.releases);
          const limited = err?.status === 403 || err?.status === 429;
          return throwError(() => (limited ? new Error('GitHub API rate limit reached, try again later') : err));
        }),
        tap({ complete: () => { this.releases$ = null; } }),
        shareReplay(1)
      );
    }
    return this.releases$;
  }

  private readCache(): { at: number; releases: GithubRelease[] } | null {
    try {
      const v = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      return v && Array.isArray(v.releases) ? v : null;
    } catch {
      return null;
    }
  }

  private writeCache(releases: GithubRelease[]) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), releases }));
    } catch { /* quota or private mode */ }
  }
}