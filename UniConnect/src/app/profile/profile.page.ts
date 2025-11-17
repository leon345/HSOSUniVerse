import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonList, IonItem, IonLabel, IonInput,
  IonButton, IonNote, IonButtons, IonBackButton, IonBadge, IonTextarea
} from '@ionic/angular/standalone';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { FirebaseFirestore } from '@capacitor-firebase/firestore';
import { AuthService } from '../services/auth.service';

type Profile = {
  displayName?: string;
  bio?: string;

  avatarUrl?: string | null;
  avatarSource?: 'github' | 'external' | null;
  githubPhotoUrl?: string | null;

  spotifyUrl?: string | null;
  linkUrl?: string | null;
  sideQuestTitle?: string | null;
  favoriteWord?: string | null;
  recommendations?: string | null;

  updatedAt?: string;
};

@Component({
  selector: 'app-profile',
  standalone: true,
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  imports: [
    CommonModule, ReactiveFormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonList, IonItem, IonLabel, IonInput,
    IonButton, IonNote, IonButtons, IonBackButton, IonBadge, IonTextarea
  ],
})
export class ProfilePage implements OnInit {
  private auth = inject(AuthService);
  private fb = inject(FormBuilder);
  private router = inject(Router);

  saving = false;
  error: string | null = null;
  info: string | null = null;

  /** aktuell geladenes Profil (für githubPhotoUrl/Fallbacks) */
  me: (Profile & { id: string }) | null = null;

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

  async ngOnInit() {
    try {
      const user = this.auth.getCurrentUser();
      if (!user) {
        this.error = 'Nicht eingeloggt.';
        return;
      }

      const ref = `profiles/${user.uid}`;
      const { snapshot } = await FirebaseFirestore.getDocument({ reference: ref });
      const data = snapshot?.data as Profile | undefined;

      if (data) {
        this.me = { id: user.uid, ...data };
        this.form.patchValue({
          displayName: data.displayName ?? '',
          bio: data.bio ?? '',
          avatarUrl: data.avatarSource === 'external' ? (data.avatarUrl ?? '') : '',

          spotifyUrl: data.spotifyUrl ?? '',
          linkUrl: data.linkUrl ?? '',
          sideQuestTitle: data.sideQuestTitle ?? '',
          favoriteWord: data.favoriteWord ?? '',
          recommendations: data.recommendations ?? '',
        });
      } else {
        this.info = 'Lege dein Profil an.';
      }
    } catch {
      this.info = 'Lege dein Profil an.';
    }
  }

  async save() {
    this.error = null;
    this.info = null;

    const user = this.auth.getCurrentUser();
    if (!user) {
      this.error = 'Nicht eingeloggt.';
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error = 'Bitte prüfe deine Eingaben.';
      return;
    }

    this.saving = true;
    try {
      const ref = `profiles/${user.uid}`;
      const v = this.form.getRawValue();

      const patch: Partial<Profile> = {
        displayName: v.displayName ?? '',
        bio: v.bio ?? '',
        spotifyUrl: v.spotifyUrl ?? '',
        linkUrl: v.linkUrl ?? '',
        sideQuestTitle: v.sideQuestTitle ?? '',
        favoriteWord: v.favoriteWord ?? '',
        recommendations: v.recommendations ?? '',
        updatedAt: new Date().toISOString(),
      };

      // Avatar-Logik:
      // - Wenn eine http(s)-URL eingegeben wurde -> externe URL übernehmen + avatarSource='external'
      // - Wenn leer -> zurück auf GitHub (falls vorhanden), sonst avatarSource=null und avatarUrl=null
      const external = (v.avatarUrl ?? '').trim();
      if (external) {
        if (!/^https?:\/\/.{5,}/i.test(external)) {
          throw new Error('Bitte eine gültige http(s)-URL für das Profilbild angeben.');
        }
        patch.avatarUrl = external;
        patch.avatarSource = 'external';
      } else {
        const gh = this.me?.githubPhotoUrl ?? null;
        patch.avatarUrl = gh;
        patch.avatarSource = gh ? 'github' : null;
      }

      await FirebaseFirestore.setDocument({
        reference: ref,
        data: patch,
        merge: true,
      });

      this.router.navigate(['/tabs/me']);
    } catch (e: any) {
      console.error('Profile save failed:', e?.code, e?.message);
      this.error = e?.message || 'Konnte nicht speichern.';
    } finally {
      this.saving = false;
    }
  }
}
