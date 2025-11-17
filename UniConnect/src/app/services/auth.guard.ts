import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {AuthService} from './auth.service';
import {firstValueFrom} from 'rxjs';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // Einmaligen Snapshot holen
  const uid = await firstValueFrom(auth.uid$);
  if (uid) return true;

  router.navigate(['/login']);
  return false;
};
