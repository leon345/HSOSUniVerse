import {Injectable, inject} from '@angular/core';
import {FirebaseFirestore} from '@capacitor-firebase/firestore';
import {AuthService} from './auth.service';
import {combineLatest, map, Observable, of, switchMap} from 'rxjs';
import {ProfileService} from "./profile.service";

export type JoinRequestStatus = 'none' | 'pending' | 'accepted' | 'declined';

export interface JoinRequest {
  uid: string;
  requestedAt: string;
  status: Exclude<JoinRequestStatus, 'none'>;
}

export interface Participant {
  uid: string;
  joinedAt: string;
}

@Injectable({providedIn: 'root'})
export class StatusJoinService {
  private auth = inject(AuthService);
  private profiles = inject(ProfileService);

  /** Join-Request für einen Status senden */
  async requestJoin(statusId: string) {
    const currentUser = this.auth.getCurrentUser();
    if (!currentUser?.uid) throw new Error('Nicht eingeloggt');

    await FirebaseFirestore.setDocument({
      reference: `statusJoinRequests/${statusId}/requests/${currentUser.uid}`,
      data: {
        requestedAt: new Date().toISOString(),
        status: 'pending'
      },
      merge: true
    });
  }

  /** Join-Request zurückziehen */
  async cancelJoinRequest(statusId: string) {
    const currentUser = this.auth.getCurrentUser();
    if (!currentUser?.uid) throw new Error('Nicht eingeloggt');

    await FirebaseFirestore.deleteDocument({
      reference: `statusJoinRequests/${statusId}/requests/${currentUser.uid}`
    });
  }

  /** Join-Request annehmen*/
  async acceptJoinRequest(statusId: string, requesterUid: string) {
    const currentUser = this.auth.getCurrentUser();
    if (!currentUser?.uid) throw new Error('Nicht eingeloggt');

    await FirebaseFirestore.setDocument({
      reference: `statusJoinRequests/${statusId}/requests/${requesterUid}`,
      data: {
        status: 'accepted'
      },
      merge: true
    });

    await FirebaseFirestore.setDocument({
      reference: `statusJoinRequests/${statusId}/participants/${requesterUid}`,
      data: {
        joinedAt: new Date().toISOString()
      },
      merge: true
    });
  }

  /** Join-Request ablehnen (nur Status-Owner) */
  async declineJoinRequest(statusId: string, requesterUid: string) {
    await FirebaseFirestore.setDocument({
      reference: `statusJoinRequests/${statusId}/requests/${requesterUid}`,
      data: {
        status: 'declined'
      },
      merge: true
    });
  }

  /** Status verlassen */
  async leaveStatus(statusId: string) {
    const currentUser = this.auth.getCurrentUser();
    if (!currentUser?.uid) throw new Error('Nicht eingeloggt');

    await FirebaseFirestore.deleteDocument({
      reference: `statusJoinRequests/${statusId}/participants/${currentUser.uid}`
    });
  }

  /** Alle pending Join-Requests für einen Status beobachten */
  watchJoinRequests(statusId: string): Observable<JoinRequest[]> {
    return new Observable(observer => {
      let callbackId: string;

      const setupListener = () => {
        FirebaseFirestore.addCollectionSnapshotListener({
            reference: `statusJoinRequests/${statusId}/requests`,
            compositeFilter: {
              type: 'and',
              queryConstraints: [{
                type: 'where',
                fieldPath: 'status',
                opStr: '==',
                value: 'pending'
              }]
            }
          },
          (event, error) => {
            if (error) {
              observer.error(error);
              return;
            }

            if (!event || !event.snapshots) {
              observer.next([]);
              return;
            }

            const requests = event.snapshots.map((snapshot: any) => ({
              uid: snapshot.id,
              ...snapshot.data
            })) as JoinRequest[];

            observer.next(requests);
          }
        ).then((id: string) => {
          callbackId = id;
        }).catch((error) => {
          observer.error(error);
        });
      };

      setupListener();

      return () => {
        if (callbackId) {
          void FirebaseFirestore.removeSnapshotListener({callbackId});
        }
      };
    });
  }

  /** Participants für einen Status beobachten */
  watchParticipants(statusId: string): Observable<Participant[]> {
    return new Observable(observer => {
      let callbackId: string;

      const setupListener = () => {
        FirebaseFirestore.addCollectionSnapshotListener({
            reference: `statusJoinRequests/${statusId}/participants`
          },
          (event, error) => {
            if (error) {
              observer.error(error);
              return;
            }

            if (!event || !event.snapshots) {
              observer.next([]);
              return;
            }

            const participants = event.snapshots.map((snapshot: any) => ({
              uid: snapshot.id,
              ...snapshot.data
            })) as Participant[];

            observer.next(participants);
          }
        ).then((id: string) => {
          callbackId = id;
        }).catch((error) => {
          observer.error(error);
        });
      };

      setupListener();

      return () => {
        if (callbackId) {
          void FirebaseFirestore.removeSnapshotListener({callbackId});
        }
      };
    });
  }

  /** Prüfen ob User bereits einen Join-Request gesendet hat */
  async hasJoinRequest(statusId: string): Promise<boolean> {
    const currentUser = this.auth.getCurrentUser();
    if (!currentUser?.uid) return false;

    try {
      const doc = await FirebaseFirestore.getDocument({
        reference: `statusJoinRequests/${statusId}/requests/${currentUser.uid}`
      });
      return !!doc.snapshot?.data;
    } catch {
      return false;
    }
  }

  /** Prüfen ob User bereits Participant ist */
  async isParticipant(statusId: string): Promise<boolean> {
    const currentUser = this.auth.getCurrentUser();
    if (!currentUser?.uid) return false;

    try {
      const doc = await FirebaseFirestore.getDocument({
        reference: `statusJoinRequests/${statusId}/participants/${currentUser.uid}`
      });
      return !!doc.snapshot?.data;
    } catch {
      return false;
    }
  }


  watchJoinStatus(statusId: string): Observable<JoinRequestStatus> {
    const currentUser = this.auth.getCurrentUser();
    if (!currentUser?.uid) {
      return of('none');
    }

    return combineLatest([
      this.watchJoinRequests(statusId),
      this.watchParticipants(statusId)
    ]).pipe(
      map(([requests, participants]) => {
        const ownRequest = requests.find(r => r.uid === currentUser.uid);
        const isParticipant = participants.some(p => p.uid === currentUser.uid);

        if (isParticipant) return 'accepted';
        if (ownRequest) return ownRequest.status;
        return 'none';
      })
    );
  }

  async loadStatusDetails(statusId: string): Promise<{
    status: any;
    avatarUrl: string | null;
    displayName: string;
  }> {
    try {
      const statusDoc = await FirebaseFirestore.getDocument({
        reference: `statuses/${statusId}`
      });
      const status = statusDoc.snapshot?.data ?? null;

      const [avatarUrl, profile] = await Promise.all([
        this.profiles.getProfilePictureByStatusId(statusId).catch(() => null),
        this.profiles.get(statusId).catch(() => null)
      ]);

      return {
        status,
        avatarUrl: avatarUrl || 'assets/avatar-placeholder.png',
        displayName: profile?.displayName || profile?.email || 'Unbekannt'
      };
    } catch (error) {
      console.error('Fehler beim Laden der Status-Details:', error);
      throw error;
    }
  }

  watchStatusDetails(statusId: string): Observable<{
    status: any;
    avatarUrl: string | null;
    displayName: string;
  }> {
    return new Observable(observer => {
      let callbackId: string;

      const setupListener = async () => {
        try {
          callbackId = await FirebaseFirestore.addDocumentSnapshotListener(
            {reference: `statuses/${statusId}`},
            async (event, error) => {
              if (error) {
                observer.error(error);
                return;
              }

              const status = event?.snapshot?.data ?? null;

              // Avatar & Profile parallel laden
              const [avatarUrl, profile] = await Promise.all([
                this.profiles.getProfilePictureByStatusId(statusId).catch(() => null),
                this.profiles.get(statusId).catch(() => null)
              ]);

              observer.next({
                status,
                avatarUrl: avatarUrl || 'assets/avatar-placeholder.png',
                displayName: profile?.displayName || profile?.email || 'Unbekannt'
              });
            }
          );
        } catch (error) {
          observer.error(error);
        }
      };
      setupListener().catch(error => observer.error(error));

      return () => {
        if (callbackId) {
          void FirebaseFirestore.removeSnapshotListener({callbackId});
        }
      };
    });
  }

  watchJoinRequestsWithProfiles(statusId: string): Observable<(JoinRequest & { displayName?: string })[]> {
    return this.watchJoinRequests(statusId).pipe(
      switchMap(requests => {
        if (!requests.length) return of([]);

        // Profile parallel laden für alle Requests
        const enrichedRequests = requests.map(request =>
          this.profiles.get(request.uid).then(profile => ({
            ...request,
            displayName: profile?.displayName || profile?.email || 'Unbekannt'
          })).catch(() => ({
            ...request,
            displayName: 'Unbekannt'
          }))
        );

        return Promise.all(enrichedRequests);
      })
    );
  }

  watchParticipantsWithProfiles(statusId: string): Observable<(Participant & { displayName?: string })[]> {
    return this.watchParticipants(statusId).pipe(
      switchMap(participants => {
        if (!participants.length) return of([]);


        const enrichedParticipants = participants.map(participant =>
          this.profiles.get(participant.uid).then(profile => ({
            ...participant,
            displayName: profile?.displayName || profile?.email || 'Unbekannt'
          })).catch(() => ({
            ...participant,
            displayName: 'Unbekannt'
          }))
        );

        return Promise.all(enrichedParticipants);
      })
    );
  }

}
