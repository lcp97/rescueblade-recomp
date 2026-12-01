/**
 * Combines the progress of several downloads (bitmaps, HD bitmaps, sounds) into one bar.
 * Each part has a weight that roughly matches its share of the bytes, so the bar moves
 * at an even pace instead of jumping when a part with many small files finishes.
 */
export class LoadProgress {
  private readonly parts = new Map<string, { weight: number; fraction: number }>();

  /** Adds a part that has not started yet; re-adding a part resets it. */
  public add(name: string, weight: number): void {
    this.parts.set(name, { weight, fraction: 0 });
  }

  public update(name: string, done: number, total: number): void {
    const part = this.parts.get(name);
    if (!part) return;
    part.fraction = total > 0 ? Math.min(1, done / total) : 1;
  }

  /** Overall progress from 0 to 1. */
  public get fraction(): number {
    let weight = 0;
    let done = 0;
    for (const p of this.parts.values()) {
      weight += p.weight;
      done += p.weight * p.fraction;
    }
    return weight > 0 ? done / weight : 0;
  }
}

/** The bar drawn over the stage while a game loads. */
export class LoadingBar {
  private readonly el: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly label: HTMLElement;
  private shown = -1;

  constructor(host: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'loading-overlay';
    this.el.hidden = true;
    this.el.setAttribute('role', 'progressbar');
    this.el.setAttribute('aria-valuemin', '0');
    this.el.setAttribute('aria-valuemax', '100');
    this.el.innerHTML = `
      <div class="loading-box">
        <div class="loading-label">Caricamento...</div>
        <div class="loading-track"><div class="loading-fill"></div></div>
      </div>`;
    this.fill = this.el.querySelector('.loading-fill')!;
    this.label = this.el.querySelector('.loading-label')!;
    host.appendChild(this.el);
  }

  public show(text: string): void {
    this.shown = -1;
    this.label.dataset.text = text;
    this.set(0);
    this.el.hidden = false;
  }

  public set(fraction: number): void {
    const pct = Math.floor(Math.max(0, Math.min(1, fraction)) * 100);
    if (pct === this.shown) return;
    this.shown = pct;
    this.fill.style.width = `${pct}%`;
    this.label.textContent = `${this.label.dataset.text ?? 'Caricamento'} ${pct}%`;
    this.el.setAttribute('aria-valuenow', String(pct));
  }

  public hide(): void {
    this.el.hidden = true;
  }
}
