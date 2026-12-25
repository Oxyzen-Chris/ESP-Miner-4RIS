import { Component, OnInit } from '@angular/core';
import { GithubRelease, GithubUpdateService } from 'src/app/services/github-update.service';
import { GITHUB_REPO_URL } from 'src/app/services/github-config';

@Component({
  selector: 'app-changelog',
  templateUrl: './changelog.component.html',
  styleUrls: ['./changelog.component.scss'],
  standalone: false
})
export class ChangelogComponent implements OnInit {
  public releases: GithubRelease[] = [];
  public loading = true;
  public error = '';
  public repoUrl = GITHUB_REPO_URL;
  public expanded = new Set<number>();

  constructor(private githubUpdateService: GithubUpdateService) {}

  ngOnInit(): void {
    this.githubUpdateService.getReleases().subscribe({
      next: (releases) => {
        this.releases = [...releases].sort((a, b) => b.published_at.localeCompare(a.published_at));
        if (this.releases.length) this.expanded.add(this.releases[0].id);
        this.loading = false;
      },
      error: () => {
        this.error = 'GitHub unreachable';
        this.loading = false;
      }
    });
  }

  toggle(r: GithubRelease): void {
    if (this.expanded.has(r.id)) this.expanded.delete(r.id); else this.expanded.add(r.id);
  }

  assetName(r: GithubRelease): string {
    return r.assets?.find(a => a.name === 'esp-miner.bin')?.name ?? r.assets?.[0]?.name ?? '-';
  }

  assetUrl(r: GithubRelease): string | undefined {
    return (r.assets?.find(a => a.name === 'esp-miner.bin') ?? r.assets?.[0])?.browser_download_url;
  }

  // Minimal markdown renderer for the release notes (escaped first, then formatted)
  markdown(md: string): string {
    const esc = (md ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inline = (t: string) => t
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/(^|[\s(])(https:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    const out: string[] = [];
    let inList = false;
    for (const raw of esc.split(/\r?\n/)) {
      const line = raw.trimEnd();
      const li = /^\s*[-*]\s+(.*)$/.exec(line);
      if (li) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push(`<li>${inline(li[1])}</li>`);
        continue;
      }
      if (inList) { out.push('</ul>'); inList = false; }
      const h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) {
        const lvl = Math.min(h[1].length + 1, 4);
        out.push(`<h${lvl}>${inline(h[2])}</h${lvl}>`);
      } else if (line.trim()) {
        out.push(`<p>${inline(line)}</p>`);
      }
    }
    if (inList) out.push('</ul>');
    return out.join('');
  }
}
