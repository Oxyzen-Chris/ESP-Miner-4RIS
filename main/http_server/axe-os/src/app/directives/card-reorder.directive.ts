import { AfterViewInit, Directive, ElementRef, HostListener, NgZone, OnDestroy } from '@angular/core';

const STORAGE_KEY = 'axeos.enhanced.layout.v1';
const NO_DRAG = 'input, select, textarea, button, a, option, .hexblock, [contenteditable]';

// Lets the user move every ".card" with the left mouse button inside its own container
// (drag, drop). The layout uses the CSS "order" property so Angular's DOM stays untouched,
// and it is saved per browser in localStorage.
@Directive({ selector: '[appCardReorder]', exportAs: 'appCardReorder', standalone: false })
export class CardReorderDirective implements AfterViewInit, OnDestroy {
  private observer?: MutationObserver;
  private dragged: HTMLElement | null = null;
  private raf = 0;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngAfterViewInit() {
    this.zone.runOutsideAngular(() => {
      this.observer = new MutationObserver(() => this.scheduleApply());
      this.observer.observe(this.host.nativeElement, { childList: true, subtree: true });
    });
    this.scheduleApply();
  }

  ngOnDestroy() {
    this.observer?.disconnect();
    cancelAnimationFrame(this.raf);
  }

  public reset() {
    localStorage.removeItem(STORAGE_KEY);
    this.containers().forEach(c => Array.from(c.children).forEach(ch => ((ch as HTMLElement).style.order = '')));
  }

  private containers(): HTMLElement[] {
    const set = new Set<HTMLElement>();
    this.host.nativeElement.querySelectorAll<HTMLElement>('.card').forEach(c => {
      if (c.parentElement && !c.parentElement.closest('.card')) set.add(c.parentElement);
    });
    return Array.from(set);
  }

  private containerKey(c: HTMLElement): string {
    const all = [this.host.nativeElement, ...Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('*'))];
    return String(all.filter(e => e.querySelector(':scope > .card')).indexOf(c));
  }

  private load(): Record<string, number[]> {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}; } catch { return {}; }
  }

  private scheduleApply() {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.apply());
  }

  private apply() {
    const saved = this.load();
    for (const c of this.containers()) {
      const seq = saved[this.containerKey(c)];
      const kids = Array.from(c.children) as HTMLElement[];
      if (!seq || seq.length !== kids.length) continue;
      seq.forEach((childIdx, pos) => { if (kids[childIdx]) kids[childIdx].style.order = String(pos); });
    }
  }

  private cardOf(target: EventTarget | null): HTMLElement | null {
    const el = target instanceof Element ? target.closest<HTMLElement>('.card') : null;
    if (!el) return null;
    let card = el;
    while (card.parentElement?.closest('.card')) card = card.parentElement.closest<HTMLElement>('.card')!;
    return card;
  }

  @HostListener('mousedown', ['$event'])
  onDown(e: MouseEvent) {
    if (e.button !== 0) return;
    const card = this.cardOf(e.target);
    if (!card) return;
    const blocked = (e.target as Element).closest(NO_DRAG);
    card.draggable = !blocked;
    card.style.cursor = blocked ? '' : 'grab';
  }

  @HostListener('dragstart', ['$event'])
  onDragStart(e: DragEvent) {
    const card = this.cardOf(e.target);
    if (!card || !card.draggable) return;
    this.dragged = card;
    e.dataTransfer?.setData('text/plain', 'card');
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    card.classList.add('card-dragging');
  }

  @HostListener('dragover', ['$event'])
  onDragOver(e: DragEvent) {
    const target = this.cardOf(e.target);
    if (!this.dragged || !target || target === this.dragged || target.parentElement !== this.dragged.parentElement) return;
    e.preventDefault();
    this.clearMarks();
    target.classList.add('card-drop-target');
  }

  @HostListener('drop', ['$event'])
  onDrop(e: DragEvent) {
    const target = this.cardOf(e.target);
    const dragged = this.dragged;
    if (!dragged || !target || target === dragged || target.parentElement !== dragged.parentElement) return;
    e.preventDefault();
    const parent = dragged.parentElement!;
    const kids = Array.from(parent.children) as HTMLElement[];
    const pos = (el: HTMLElement) => (el.style.order !== '' ? Number(el.style.order) : kids.indexOf(el));
    const byOrder = [...kids].sort((a, b) => pos(a) - pos(b) || kids.indexOf(a) - kids.indexOf(b));
    const from = byOrder.indexOf(dragged);
    const to = byOrder.indexOf(target);
    byOrder.splice(from, 1);
    byOrder.splice(to, 0, dragged);
    byOrder.forEach((el, i) => (el.style.order = String(i)));
    const saved = this.load();
    saved[this.containerKey(parent)] = byOrder.map(el => kids.indexOf(el));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }

  @HostListener('dragend')
  @HostListener('mouseup')
  onEnd() {
    this.dragged?.classList.remove('card-dragging');
    this.host.nativeElement.querySelectorAll<HTMLElement>('.card[draggable="true"]').forEach(c => { c.draggable = false; c.style.cursor = ''; });
    this.dragged = null;
    this.clearMarks();
  }

  private clearMarks() {
    this.host.nativeElement.querySelectorAll('.card-drop-target').forEach(c => c.classList.remove('card-drop-target'));
  }
}