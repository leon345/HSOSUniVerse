import {Component, OnDestroy, OnInit, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton,
  IonContent, IonList, IonItem, IonLabel, IonButton,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent
} from '@ionic/angular/standalone';
import {ActivatedRoute, Router} from '@angular/router';
import {ProfileService} from '../services/profile.service';
import {AuthService} from '../services/auth.service';
import {StatusJoinService, JoinRequest, JoinRequestStatus} from '../services/status-join.service';
import {toast} from '../shared/toast';
import {Subscription} from 'rxjs';
import firebase from "firebase/compat";
import Auth = firebase.auth.Auth;

@Component({
  standalone: true,
  selector: 'app-status-detail',
  imports: [
    CommonModule,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton,
    IonContent, IonList, IonItem, IonLabel, IonButton,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button></ion-back-button>
        </ion-buttons>
        <ion-title>Status</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <div *ngIf="loaded">
        <!-- Status Information Card -->
        <ion-card>
          <ion-card-header>
            <ion-card-title>{{ displayName || 'Unbekannt' }}</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item>
                <ion-label>{{ status.text || 'Kein Text' }}</ion-label>
              </ion-item>
              <ion-item>
                <ion-label>Mood: {{ status.mood || '–' }}</ion-label>
              </ion-item>
              <ion-item>
                <ion-label>
                  Position<br>
                  Lat: {{ status.coords?.lat }} • Lng: {{ status.coords?.lng }}
                </ion-label>
              </ion-item>
              <ion-item>
                <ion-label>
                  Aktualisiert<br>
                  {{ status.updatedAt }}
                </ion-label>
              </ion-item>
            </ion-list>
          </ion-card-content>
        </ion-card>

        <ion-card *ngIf="!isOwner">
          <ion-card-header>
            <ion-card-title>Beitreten</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            <!-- Beitreten anfragen - wenn noch kein Status -->
            <ion-button
              *ngIf="joinStatus === 'none'"
              expand="block"
              color="primary"
              (click)="requestJoin()">
              Beitreten anfragen
            </ion-button>

            <!-- Anfrage zurückziehen - wenn pending -->
            <ion-button
              *ngIf="joinStatus === 'pending'"
              expand="block"
              color="medium"
              (click)="cancelJoinRequest()">
              Anfrage zurückziehen
            </ion-button>

            <!-- Status verlassen - wenn bereits Teilnehmer -->
            <ion-button
              *ngIf="joinStatus === 'accepted'"
              expand="block"
              color="danger"
              (click)="leaveStatus()">
              Status verlassen
            </ion-button>

            <!-- Meldung für abgelehnte Anfragen -->
            <p *ngIf="joinStatus === 'declined'" style="color: var(--ion-color-danger);">
              Ihre Anfrage wurde abgelehnt
            </p>
          </ion-card-content>
        </ion-card>

        <!-- Join-Requests Management für Owner -->
        <ion-card *ngIf="isOwner && joinRequests.length > 0">
          <ion-card-header>
            <ion-card-title>Beitritts-Anfragen</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item *ngFor="let request of joinRequests">
                <ion-label>
                  {{ request.displayName || 'Unbekannt' }}
                  <p>{{ request.requestedAt | date:'short' }}</p>
                </ion-label>
                <ion-button
                  slot="end"
                  color="success"
                  fill="clear"
                  (click)="acceptJoinRequest(request.uid)">
                  Annehmen
                </ion-button>
                <ion-button
                  slot="end"
                  color="danger"
                  fill="clear"
                  (click)="declineJoinRequest(request.uid)">
                  Ablehnen
                </ion-button>
              </ion-item>
            </ion-list>
          </ion-card-content>
        </ion-card>

        <!-- Participants Liste -->
        <ion-card *ngIf="participants.length > 0">
          <ion-card-header>
            <ion-card-title>Teilnehmer ({{ participants.length }})</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item *ngFor="let participant of participants">
                <ion-label>
                  {{ participant.displayName || 'Unbekannt' }}
                  <p>Beigetreten: {{ participant.joinedAt | date:'short' }}</p>
                </ion-label>
              </ion-item>
            </ion-list>
          </ion-card-content>
        </ion-card>
      </div>

      <!-- Loading State -->
      <div *ngIf="!loaded" style="text-align: center; padding: 2rem;">
        <ion-label>Lade…</ion-label>
      </div>
    </ion-content>
  `
})

export class StatusDetailPage implements OnInit, OnDestroy {
  private joinService = inject(StatusJoinService);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);
  statusId!: string;
  status: any = null;
  avatarUrl: string | null = null;
  displayName = '';
  loaded = false;
  isOwner = false;

  joinStatus: JoinRequestStatus = 'none';

  joinRequests: (JoinRequest & { displayName?: string })[] = [];
  participants: any[] = [];

  private callbackId?: string;
  private joinRequestsSub?: Subscription;
  private participantsSub?: Subscription;
  private joinStatusSub?: Subscription;

  async ngOnInit() {
    this.statusId = this.route.snapshot.paramMap.get('id')!;
    this.isOwner = this.statusId.trim() === this.auth.getCurrentUser()?.uid?.trim();
    try {
      const details = await this.joinService.loadStatusDetails(this.statusId);
      this.status = details.status;
      this.avatarUrl = details.avatarUrl;
      this.displayName = details.displayName;
      this.loaded = true;
    } catch (error) {
      console.error('Fehler beim Laden der Status-Details:', error);
      this.loaded = true;
    }

    this.joinStatusSub = this.joinService.watchJoinStatus(this.statusId).subscribe({
      next: (status) => {
        const previousStatus = this.joinStatus;
        this.joinStatus = status;

        // Toast für akzeptierte Requests
        if (status === 'accepted' && previousStatus === 'pending' && this.loaded) {
          toast('Ihr Beitritts-Antrag wurde angenommen!', 'success');
        }
      },
      error: (error) => console.error('Join-Status Fehler:', error)
    });

    if (this.isOwner) {
      this.joinRequestsSub = this.joinService.watchJoinRequestsWithProfiles(this.statusId).subscribe({
        next: (requests) => {
          this.joinRequests = requests;

          // Toast für neue Anfragen
          if (requests.length > 0 && this.loaded) {
            toast(`${requests.length} neue Beitritts-Anfrage(n)`, 'success');
          }
        },
        error: (error) => console.error('Join-Requests Fehler:', error)
      });

      this.participantsSub = this.joinService.watchParticipantsWithProfiles(this.statusId).subscribe({
        next: (participants) => {
          this.participants = participants;
        },
        error: (error) => console.error('Participants Fehler:', error)
      });
    }

  }

  async ngOnDestroy() {
    this.joinRequestsSub?.unsubscribe();
    this.participantsSub?.unsubscribe();
    this.joinStatusSub?.unsubscribe();
  }

  async requestJoin() {
    try {
      await this.joinService.requestJoin(this.statusId);
      await toast('Beitritts-Anfrage gesendet', 'success');
    } catch (error) {
      console.error('Join Request Fehler:', error);
      await toast('Fehler beim Senden der Anfrage', 'danger');
    }
  }

  async cancelJoinRequest() {
    try {
      await this.joinService.cancelJoinRequest(this.statusId);
      await toast('Anfrage zurückgezogen', 'success');
    } catch (error) {
      console.error('Cancel Request Fehler:', error);
      await toast('Fehler beim Zurückziehen', 'danger');
    }
  }

  async acceptJoinRequest(requesterUid: string) {
    try {
      await this.joinService.acceptJoinRequest(this.statusId, requesterUid);
      await toast('Anfrage angenommen', 'success');
    } catch (error) {
      console.error('Accept Request Fehler:', error);
      await toast('Fehler beim Annehmen', 'danger');
    }
  }

  async declineJoinRequest(requesterUid: string) {
    try {
      await this.joinService.declineJoinRequest(this.statusId, requesterUid);
      await toast('Anfrage abgelehnt', 'success');
    } catch (error) {
      console.error('Decline Request Fehler:', error);
      await toast('Fehler beim Ablehnen', 'danger');
    }
  }

  async leaveStatus() {
    try {
      await this.joinService.leaveStatus(this.statusId);
      await toast('Status verlassen', 'success');
    } catch (error) {
      console.error('Leave Status Fehler:', error);
      await toast('Fehler beim Verlassen', 'danger');
    }
  }
}
