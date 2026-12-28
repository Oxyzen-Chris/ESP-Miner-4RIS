import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { EN_GB, TRANSLATIONS } from './translations';

export type Lang = 'fr' | 'en' | 'es' | 'pt' | 'us';

export const LANGUAGES: { code: Lang; short: string; name: string }[] = [
  { code: 'fr', short: 'FR', name: 'Français' },
  { code: 'en', short: 'EN', name: 'English (UK)' },
  { code: 'us', short: 'US', name: 'English (US)' },
  { code: 'es', short: 'ES', name: 'Español' },
  { code: 'pt', short: 'PT', name: 'Português' },
];

const STORAGE_KEY = 'axeos.lang';
const LOCALES: Record<Lang, string> = { fr: 'fr-FR', en: 'en-GB', us: 'en-US', es: 'es-ES', pt: 'pt-PT' };
const COLUMN: Record<string, number> = { fr: 0, es: 1, pt: 2 };
const UNITS: Record<string, Record<string, [string, string]>> = {
  fr: { year: ['an', 'ans'], month: ['mois', 'mois'], week: ['semaine', 'semaines'], day: ['jour', 'jours'], hour: ['heure', 'heures'], minute: ['minute', 'minutes'], second: ['seconde', 'secondes'] },
  es: { year: ['año', 'años'], month: ['mes', 'meses'], week: ['semana', 'semanas'], day: ['día', 'días'], hour: ['hora', 'horas'], minute: ['minuto', 'minutos'], second: ['segundo', 'segundos'] },
  pt: { year: ['ano', 'anos'], month: ['mês', 'meses'], week: ['semana', 'semanas'], day: ['dia', 'dias'], hour: ['hora', 'horas'], minute: ['minuto', 'minutos'], second: ['segundo', 'segundos'] },
};
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'CANVAS', 'SVG', 'OPTION_VALUE']);
const ATTRS = ['placeholder', 'title', 'aria-label'];

interface PatternEntry { re: RegExp; out: string[] }

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly subject = new BehaviorSubject<Lang>(this.read());
  public readonly lang$ = this.subject.asObservable();
  public readonly languages = LANGUAGES;

  private textState = new WeakMap<Node, { orig: string; out: string }>();
  private attrState = new WeakMap<Element, Record<string, { orig: string; out: string }>>();
  private patterns: Record<string, PatternEntry[]> = {};
  private observer: MutationObserver | null = null;

  get lang(): Lang {
    return this.subject.value;
  }

  /** BCP 47 locale of the selected language, for Intl number/date formatting. */
  get locale(): string {
    return LOCALES[this.lang];
  }

  start() {
    document.documentElement.lang = this.lang === 'us' ? 'en-US' : this.lang === 'en' ? 'en-GB' : this.lang;
    this.observer = new MutationObserver(muts => this.onMutations(muts));
    this.observer.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS,
    });
    this.walk(document.body);
  }

  set(lang: Lang) {
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* storage unavailable */ }
    this.subject.next(lang);
    document.documentElement.lang = lang === 'us' ? 'en-US' : lang === 'en' ? 'en-GB' : lang;
    this.walk(document.body);
  }

  /** Translate a string from the source language (American English). */
  t(src: string): string {
    const lang = this.lang;
    if (lang === 'us' || !src) return src;
    const key = src.trim();
    if (!key) return src;
    const lead = src.slice(0, src.indexOf(key));
    const trail = src.slice(lead.length + key.length);
    const out = this.lookup(lang, key);
    return out === null ? src : lead + out + trail;
  }

  private lookup(lang: Lang, key: string): string | null {
    if (lang === 'en') return EN_GB[key] ?? null;
    const col = COLUMN[lang];
    const hit = TRANSLATIONS[key];
    if (hit) return hit[col];
    for (const p of this.getPatterns(lang)) {
      const m = p.re.exec(key);
      if (m) {
        let i = 0;
        return p.out[0].replace(/\{\}/g, () => this.t(m[++i] ?? ''));
      }
    }
    return this.translateDurations(lang, key);
  }

  private translateDurations(lang: Lang, key: string): string | null {
    const units = UNITS[lang];
    if (!units || !/\d+ (year|month|week|day|hour|minute|second)s?\b/.test(key)) return null;
    return key.replace(/(\d+) (year|month|week|day|hour|minute|second)(s?)\b/g, (_m, n, u) => {
      const pair = units[u];
      return `${n} ${Number(n) === 1 ? pair[0] : pair[1]}`;
    });
  }

  private getPatterns(lang: Lang): PatternEntry[] {
    if (this.patterns[lang]) return this.patterns[lang];
    const col = COLUMN[lang];
    const list: PatternEntry[] = [];
    for (const [k, v] of Object.entries(TRANSLATIONS)) {
      if (!k.includes('{}')) continue;
      const re = new RegExp('^' + k.split('{}').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$');
      list.push({ re, out: [v[col]] });
    }
    return (this.patterns[lang] = list);
  }

  // --- DOM -----------------------------------------------------------------
  private skip(el: Element | null): boolean {
    for (let e = el; e; e = e.parentElement) {
      if (SKIP_TAGS.has(e.tagName.toUpperCase()) || e.hasAttribute('data-no-i18n')) return true;
    }
    return false;
  }

  private translateText(node: Node) {
    const current = node.nodeValue ?? '';
    const st = this.textState.get(node);
    if (st && st.out === current) {
      const out = this.t(st.orig);
      if (out !== current) { st.out = out; node.nodeValue = out; }
      return;
    }
    if (!/[A-Za-z]{2}/.test(current) && !/\d+ (hour|minute|second|day)/.test(current)) return;
    const out = this.t(current);
    this.textState.set(node, { orig: current, out });
    if (out !== current) node.nodeValue = out;
  }

  private translateAttrs(el: Element) {
    for (const a of ATTRS) {
      const cur = el.getAttribute(a);
      if (cur === null) continue;
      const states = this.attrState.get(el) ?? {};
      const st = states[a];
      const orig = st && st.out === cur ? st.orig : cur;
      const out = this.t(orig);
      states[a] = { orig, out };
      this.attrState.set(el, states);
      if (out !== cur) el.setAttribute(a, out);
    }
  }

  private walk(root: Node) {
    const doc = document;
    if (root.nodeType === Node.TEXT_NODE) {
      if (!this.skip(root.parentElement)) this.translateText(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    const rootEl = root as Element;
    if (this.skip(rootEl)) return;
    const tw = doc.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n: Node | null = tw.currentNode;
    this.translateAttrs(rootEl);
    while ((n = tw.nextNode())) {
      if (n.nodeType === Node.TEXT_NODE) {
        if (!this.skip(n.parentElement)) this.translateText(n);
      } else {
        this.translateAttrs(n as Element);
      }
    }
  }

  private onMutations(muts: MutationRecord[]) {
    for (const m of muts) {
      if (m.type === 'childList') {
        m.addedNodes.forEach(n => this.walk(n));
      } else if (m.type === 'characterData') {
        if (!this.skip(m.target.parentElement)) this.translateText(m.target);
      } else if (m.type === 'attributes') {
        this.translateAttrs(m.target as Element);
      }
    }
  }

  private read(): Lang {
    try {
      const v = localStorage.getItem(STORAGE_KEY) as Lang | null;
      if (v && LANGUAGES.some(l => l.code === v)) return v;
    } catch { /* ignore */ }
    return 'fr';
  }
}
