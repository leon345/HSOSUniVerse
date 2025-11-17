import {Routes} from '@angular/router';
import {authGuard} from './services/auth.guard';
import {profileCompleteGuard} from './services/profile-complete.guard';

export const routes: Routes = [

  {path: 'login', loadComponent: () => import('./login/login.page').then(m => m.LoginPage)},


  {
    path: 'first-start', canActivate: [authGuard],
    loadComponent: () => import('./first-start/first-start.page').then(m => m.FirstStartPage)
  },


  {
    path: 'status/:id', canActivate: [authGuard],
    loadComponent: () => import('./status/status-detail.page').then(m => m.StatusDetailPage)
  },


  {
    path: 'tabs',
    canActivate: [authGuard, profileCompleteGuard],
    loadComponent: () => import('./tabs/tabs.page').then(m => m.TabsPage),
    children: [
      {path: 'tab1', loadComponent: () => import('./tab1/tab1.page').then(m => m.Tab1Page)},
      {path: 'tab2', loadComponent: () => import('./tab2/tab2.page').then(m => m.Tab2Page)},
      {path: 'tab3', loadComponent: () => import('./tab3/tab3.page').then(m => m.Tab3Page)},
      {path: 'tab4', loadComponent: () => import('./tab4/tab4.page').then(m => m.Tab4Page)},
      {path: 'me', loadComponent: () => import('./me/me.page').then(m => m.MePage)},
      {path: 'profile', loadComponent: () => import('./profile/profile.page').then(m => m.ProfilePage)},
      {path: '', pathMatch: 'full', redirectTo: 'tab1'},
    ]
  },


  {path: 'profile', redirectTo: '/tabs/profile', pathMatch: 'full'},

  // Rechtliches
  {path: 'privacy', loadComponent: () => import('./legal/privacy.page').then(m => m.PrivacyPage)},
  {path: 'terms', loadComponent: () => import('./legal/terms.page').then(m => m.TermsPage)},


  {path: 'auth', redirectTo: '/login', pathMatch: 'full'},
  {path: 'auth/login', redirectTo: '/login', pathMatch: 'full'},


  {path: '', pathMatch: 'full', redirectTo: 'tabs'},
  {path: '**', redirectTo: 'tabs'},
];
