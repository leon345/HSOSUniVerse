import {Component, inject, Inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonItem, IonLabel, IonList
} from '@ionic/angular/standalone';
import {AuthService} from '../services/auth.service';
import {StatusDoc, StatusService, StatusWithDistance} from '../services/status.service';
import {Router} from "@angular/router";
import {ProfileService} from "../services/profile.service";
import {map, Observable, of, switchMap} from "rxjs";


export type StatusWithDisplayName = StatusWithDistance & { displayName?: string };

@Component({
  selector: 'app-tab4',
  templateUrl: './tab4.page.html',
  styleUrls: ['./tab4.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonItem, IonLabel, IonList
  ],
})
export class Tab4Page {
  private auth = inject(AuthService);
  private statusService = inject(StatusService);
  private router = inject(Router);
  private profileService = inject(ProfileService);

  constructor() {
  }


  statusesWithNames$: Observable<StatusWithDisplayName[]> =
    this.statusService.watchFriendsStatusesSortedByDistance().pipe(
      switchMap(statuses => {
        if (!statuses?.length) return of([]);

        // UIDs extrahieren
        const uids = [...new Set(statuses.map(s => s.id))];

        // Profile laden und mit Status kombinieren
        return this.profileService.watchMany(uids).pipe(
          map(profiles => {
            const profileMap = new Map(profiles.map(p => [p.id, p]));

            return statuses.map(status => ({
              ...status,
              displayName: profileMap.get(status.id)?.displayName || 'Unbekannt'
            }));
          })
        );
      })
    );

  onStatusClick(statusId: string) {
    this.router.navigate(['/status', statusId]);
  }


  trackById = (_: number, s: { id: string }) => s.id;
}
