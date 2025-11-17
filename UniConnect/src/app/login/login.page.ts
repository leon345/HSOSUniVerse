import {Component, inject, OnInit, signal} from '@angular/core';
import {IonicModule} from '@ionic/angular';
import {CommonModule} from '@angular/common';
import {Router, RouterLink} from '@angular/router';
import {AuthService} from '../services/auth.service';
import {ProfileService} from '../services/profile.service';
import {firstValueFrom, take} from 'rxjs';

@Component({
  standalone: true,
  selector: 'app-login',
  imports: [IonicModule, CommonModule, RouterLink],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage implements OnInit {
  private auth = inject(AuthService);
  private profiles = inject(ProfileService);
  private router = inject(Router);
  loading = signal(false);
  error = signal<string | null>(null);

  ngOnInit() {
    firstValueFrom(this.auth.user$.pipe(take(1))).then(u => {
      if (u?.uid) this.routeAfterLogin(u.uid);
    });
  }

  async loginWithGithub() {
    this.error.set(null);
    this.loading.set(true);
    try {
      await this.auth.signinWithGithub();
      const u = await firstValueFrom(this.auth.user$);
      if (u?.uid) await this.routeAfterLogin(u.uid);
    } catch (e: any) {
      this.error.set(e?.message ?? 'Anmeldung fehlgeschlagen.');
    } finally {
      this.loading.set(false);
    }
  }

  private async routeAfterLogin(uid: string) {
    try {
      const exists = await this.profiles.profileExists(uid);
      if (!exists) {
        await this.router.navigateByUrl('/first-start', {replaceUrl: true});
        return;
      }
      const p = await firstValueFrom(this.profiles.profile$(uid));
      const complete = p?.onboarded === true;
      await this.router.navigateByUrl(complete ? '/tabs' : '/first-start', {replaceUrl: true});
    } catch {

      await this.router.navigateByUrl('/first-start', {replaceUrl: true});
    }
  }
}
