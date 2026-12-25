import { Component } from '@angular/core';
import { LayoutService } from './layout/service/app.layout.service';
import { I18nService } from './i18n/i18n.service';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.scss'],
    standalone: false
})
export class AppComponent {
  constructor(public layoutService: LayoutService, i18n: I18nService) {
    i18n.start();
  }
}
