import {Component, inject} from '@angular/core';
import {CommonModule, NgIf, AsyncPipe} from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonItem, IonAvatar, IonLabel, IonButton,
  IonFooter, IonButtons, IonIcon, IonList, IonNote
} from '@ionic/angular/standalone';
import {Router, RouterLink} from '@angular/router';
import {Observable, of, switchMap} from 'rxjs';

import {AuthService} from '../services/auth.service';
import {ProfileService, Profile} from '../services/profile.service';

@Component({
  selector: 'app-me',
  templateUrl: './me.page.html',
  styleUrls: ['./me.page.scss'],
  standalone: true,
  imports: [
    CommonModule, NgIf, AsyncPipe, RouterLink,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonItem, IonAvatar, IonLabel, IonButton,
    IonFooter, IonButtons, IonIcon, IonList, IonNote
  ],
})
export class MePage {
  private auth = inject(AuthService);
  private profiles = inject(ProfileService);
  private router = inject(Router);

  user$ = this.auth.user$;
  profile$: Observable<Profile | null> = this.auth.uid$.pipe(
    switchMap(uid => uid ? this.profiles.profile$(uid) : of(null))
  );

  async logout() {
    await this.auth.signout();
    this.router.navigateByUrl('/login', {replaceUrl: true});
  }

}
