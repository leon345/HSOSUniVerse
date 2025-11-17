import {Component, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem, IonLabel,
  IonInput, IonTextarea, IonButton, IonFooter, IonNote
} from '@ionic/angular/standalone';
import {Router} from '@angular/router';
import {AuthService} from '../services/auth.service';
import {Profile, ProfileService} from '../services/profile.service';
import {firstValueFrom} from 'rxjs';

@Component({
  standalone: true,
  selector: 'app-first-start',
  imports: [
    CommonModule, ReactiveFormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem, IonLabel,
    IonInput, IonTextarea, IonButton, IonFooter, IonNote
  ],
  templateUrl: './first-start.page.html',
  styleUrls: ['./first-start.page.scss'],
})
export class FirstStartPage {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private auth = inject(AuthService);
  private profiles = inject(ProfileService);

  form = this.fb.group({
    displayName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(40)]],
    bio: ['', [Validators.maxLength(200)]],
    avatarUrl: ['', [Validators.maxLength(300), Validators.pattern(/^https?:\/\//)]],
    spotifyUrl: ['', [Validators.maxLength(200), Validators.pattern(/^https?:\/\/open\.spotify\.com\/.*/)]],
    linkUrl: ['', [Validators.maxLength(300), Validators.pattern(/^https?:\/\//)]],
    sideQuestTitle: ['', [Validators.maxLength(120)]],
    favoriteWord: ['', [Validators.maxLength(40)]],
    recommendations: ['', [Validators.maxLength(300)]],
  });

  saving = false;

  async save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    try {
      const u = await firstValueFrom(this.auth.user$);
      if (!u) return;

      const v = this.form.getRawValue(); // Werte aus dem Form

      const payload: Partial<Profile> = {
        displayName: (v.displayName ?? '').trim(),
        bio: v.bio ?? null,
        avatarUrl: v.avatarUrl ?? null,
        email: u.email ?? null,
        spotifyUrl: v.spotifyUrl || null,
        linkUrl: v.linkUrl || null,
        sideQuestTitle: v.sideQuestTitle || null,
        favoriteWord: v.favoriteWord || null,
        recommendations: v.recommendations || null,
        onboarded: true,
        updatedAt: new Date().toISOString(),
      };

      // kleine Laufzeit-Absicherung
      if (!payload.displayName) {
        this.form.controls.displayName.markAsTouched();
        this.saving = false;
        return;
      }

      await this.profiles.upsert(u.uid, payload);
      await this.router.navigateByUrl('/tabs/tab1', {replaceUrl: true});
    } finally {
      this.saving = false;
    }
  }
}
