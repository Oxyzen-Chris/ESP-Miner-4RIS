import { Component } from '@angular/core';

@Component({
  selector: 'app-greetings',
  templateUrl: './greetings.component.html',
  styleUrls: ['./greetings.component.scss'],
  standalone: false
})
export class GreetingsComponent {
  public readonly address = 'bc1q2afvy99m45ajmylq5vwrcuze0r5mz82j3fgfhx';
  public readonly uri = `bitcoin:${this.address}`;
  public copied = false;

  copy() {
    // navigator.clipboard needs HTTPS; the device is served over plain HTTP
    const ta = document.createElement('textarea');
    ta.value = this.address;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); this.copied = true; } catch { this.copied = false; }
    document.body.removeChild(ta);
    setTimeout(() => (this.copied = false), 2500);
  }
}
