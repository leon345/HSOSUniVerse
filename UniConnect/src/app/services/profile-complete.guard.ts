import {inject} from '@angular/core';
import {Router, UrlTree} from '@angular/router';
import {AuthService} from './auth.service';
import {ProfileService} from './profile.service';
import {of, from} from 'rxjs';
import {switchMap, map, catchError, take} from 'rxjs';

export const profileCompleteGuard = () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const profiles = inject(ProfileService);

  return auth.user$.pipe(
    switchMap(u => {
      if (!u) return of(router.createUrlTree(['/login']));
      // strenger: existiert ein Profil UND hat es displayName?
      return from(profiles.profileExists(u.uid)).pipe(
        switchMap(exists => {
          if (!exists) return of(router.createUrlTree(['/first-start']));
          // Wenn es existiert, zur Sicherheit noch die Inhalte checken:
          return profiles.profile$(u.uid).pipe(
            take(1),
            map(p => (p?.onboarded === true
                ? (true as true | UrlTree)
                : router.createUrlTree(['/first-start'])
            )),
            catchError(() => of(router.createUrlTree(['/first-start'])))
          );
        }),
        catchError(() => of(router.createUrlTree(['/first-start'])))
      );
    }),
    take(1)
  );
};
