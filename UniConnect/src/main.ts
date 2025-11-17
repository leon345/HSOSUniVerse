import {bootstrapApplication} from '@angular/platform-browser';
import {RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules} from '@angular/router';
import {IonicRouteStrategy, provideIonicAngular} from '@ionic/angular/standalone';
import {initializeApp} from 'firebase/app';
import {environment} from './environments/environment';

import {routes} from './app/app.routes';
import {AppComponent} from './app/app.component';

import {addIcons} from 'ionicons';
import {person, home, map, book, happy, logOutOutline} from 'ionicons/icons';
import { trashOutline} from 'ionicons/icons';

addIcons({
  person,
  home,
  map,
  book,
  happy,
  trashOutline,
  'log-out-outline': logOutOutline,
});

initializeApp(environment.firebase);
bootstrapApplication(AppComponent, {
  providers: [
    {provide: RouteReuseStrategy, useClass: IonicRouteStrategy},
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
  ],
}).catch(err => console.error(err));
