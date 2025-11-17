import {Component, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {
  IonHeader, IonTitle, IonContent, IonCard, IonCardHeader, IonCardTitle,
  IonCardSubtitle, IonCardContent, IonToolbar, IonRippleEffect, IonButtons
} from '@ionic/angular/standalone';
import {Router} from '@angular/router';
import {AuthService} from '../services/auth.service';
import {StatusService} from "../services/status.service";
import {ProfileService} from '../services/profile.service';
import {combineLatest, of, switchMap, map} from 'rxjs';

@Component({
  standalone: true,
  selector: 'app-tab1',
  imports: [
    CommonModule, IonHeader, IonTitle, IonContent,
    IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle,
    IonCardContent, IonToolbar, IonRippleEffect, IonButtons
  ],
  templateUrl: './tab1.page.html',
  styleUrls: ['./tab1.page.scss'],
})
export class Tab1Page {
  auth = inject(AuthService);
  private router = inject(Router);
  private statusService = inject(StatusService);
  private profiles = inject(ProfileService);

  user$ = this.auth.user$;
  profile$ = this.auth.uid$.pipe(
    switchMap(uid => uid ? this.profiles.profile$(uid) : of(null))
  );

  greetName$ = combineLatest([this.user$, this.profile$]).pipe(
    map(([u, p]) => (p?.displayName?.trim()) || u?.displayName || 'du')
  );

  // süße Emojis hehe :)
  greetEmoji$ = this.greetName$.pipe(
    map(() => {
      const h = new Date().getHours();
      if (h < 11) return '𓂃 ོ☼𓂃';
      if (h < 18) return '⋆☀︎.𖤓️';
      return '‧₊˚ ⏾. ⋅';
    })
  );

  goTab2() {
    this.router.navigateByUrl('/tabs/tab2');
  }

  goProfileEdit() {
    this.router.navigateByUrl('/tabs/me');
  }
}
