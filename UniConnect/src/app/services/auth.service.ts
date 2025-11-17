import {Injectable} from '@angular/core';
import {
  FirebaseAuthentication,
  SignInResult,
  User,
} from '@capacitor-firebase/authentication';

import type {PluginListenerHandle} from '@capacitor/core';

import {BehaviorSubject, Observable, map} from 'rxjs';
import {ProfileService} from './profile.service';

@Injectable({providedIn: 'root'})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  user$: Observable<User | null> = this.currentUserSubject.asObservable();
  uid$ = this.user$.pipe(map(u => u?.uid ?? null));

  // Listener-Handle korrekt typisieren
  private authListener?: PluginListenerHandle;

  constructor(private profilesSvc: ProfileService) {
    this.initAuthListener();
  }

  private async initAuthListener() {
    // initialer User
    try {
      const result = await FirebaseAuthentication.getCurrentUser();
      this.currentUserSubject.next(result.user ?? null);
      if (result.user?.uid) {
        await this.profilesSvc.upsertFromAuth(result.user);
      }
    } catch {
      this.currentUserSubject.next(null);
    }


    this.authListener = await FirebaseAuthentication.addListener(
      'authStateChange',
      async (event) => {
        this.currentUserSubject.next(event.user ?? null);
        if (event.user?.uid) {
          try {
            await this.profilesSvc.upsertFromAuth(event.user);
          } catch (e) {
            console.error('[AuthService] upsertFromAuth failed', e);
          }
        }
      }
    );
  }

  async signinWithGithub(): Promise<SignInResult> {
    const result = await FirebaseAuthentication.signInWithGithub();
    if (!result.user) {
      const check = await FirebaseAuthentication.getCurrentUser();
      this.currentUserSubject.next(check.user ?? null);
      if (check.user?.uid) await this.profilesSvc.upsertFromAuth(check.user);
      return {user: check.user ?? null} as SignInResult;
    }
    this.currentUserSubject.next(result.user ?? null);
    if (result.user?.uid) await this.profilesSvc.upsertFromAuth(result.user);
    return result;
  }

  async signout(): Promise<void> {
    await FirebaseAuthentication.signOut();
    this.currentUserSubject.next(null);
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }
}
