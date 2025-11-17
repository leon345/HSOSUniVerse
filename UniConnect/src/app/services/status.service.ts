import {Injectable, inject} from '@angular/core';
import {FirebaseFirestore} from '@capacitor-firebase/firestore';
import {Geolocation} from '@capacitor/geolocation';
import {Observable, combineLatest, map, from, defer, switchMap, catchError} from 'rxjs';
import {AuthService} from "./auth.service";
import {FriendService} from "./friend.service";

export type StatusWithDistance = (StatusDoc & { id: string; distanceMeters?: number });

export interface StatusDoc {
  text: string;
  mood: string;
  coords?: { lat: number; lng: number };
  isLive?: boolean;
  updatedAt?: unknown;
}

@Injectable({providedIn: 'root'})
export class StatusService {

  private auth = inject(AuthService);
  private friendService = inject(FriendService);


  /** Standort + Status sofort teilen (einmaliges Update) */
  async share(text: string, mood: string) {
    const u = this.auth.getCurrentUser();
    if (!u) throw new Error('Nicht eingeloggt');

    const pos = await Geolocation.getCurrentPosition();
    await FirebaseFirestore.setDocument({
      reference: `statuses/${u.uid}`,
      data: {
        text,
        mood,
        coords: {lat: pos.coords.latitude, lng: pos.coords.longitude},
        isLive: true,
        updatedAt: new Date().toISOString(),
      },
      merge: true
    });
  }

  /** Live-Sharing beenden */
  async stopShare() {
    const u = this.auth.getCurrentUser();
    if (!u) throw new Error('Nicht eingeloggt');

    await FirebaseFirestore.setDocument({
      reference: `statuses/${u.uid}`,
      data: {isLive: false},
      merge: true
    });
  }

  async setStatus(text: string, mood: string, coords: { lat: number; lng: number }) {
    const u = this.auth.getCurrentUser();
    const isLive : boolean = true;
    if (!u) throw new Error('Nicht eingeloggt');
    await FirebaseFirestore.setDocument({
      reference: `statuses/${u.uid}`,
      data: {text, mood, coords, isLive, updatedAt: new Date().toISOString()},
      merge: true
    });
  }


  /** Alle live-Statuses (deine Datei hat das schon – hier nur der Vollständigkeit halber) */
  watchLiveStatuses(): Observable<Array<StatusDoc & { id: string }>> {
    return new Observable(observer => {
      let callbackId: string;

      const setupListener = () => {
        FirebaseFirestore.addCollectionSnapshotListener(
          {
            reference: 'statuses',
            compositeFilter: {
              type: 'and',
              queryConstraints: [
                {
                  type: 'where',
                  fieldPath: 'isLive',
                  opStr: '==',
                  value: true,
                },
              ],
            },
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

            //Data to Arry
            const docs = event.snapshots.map((snapshot: any) => ({
              id: snapshot.id,
              ...snapshot.data
            })) as Array<StatusDoc & { id: string }>;

            observer.next(docs);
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

  //Alle Staus abrufen
  watchAllStatuses(): Observable<Array<StatusDoc & { id: string }>> {
    return new Observable(observer => {
      let callbackId: string;

      const setupListener = () => {
        FirebaseFirestore.addCollectionSnapshotListener(
          {
            reference: 'statuses',
            // Kein Filter - alle Dokumente werden geholt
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

            // Data to Array
            const docs = event.snapshots.map((snapshot: any) => ({
              id: snapshot.id,
              ...snapshot.data
            })) as Array<StatusDoc & { id: string }>;

            observer.next(docs);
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

  watchFriendsStatuses(): Observable<Array<{
    id: string;
    text?: string;
    mood?: string;
    coords?: { lat: number; lng: number };
    isLive?: boolean
  }>> {
    return combineLatest([
      this.watchAllStatuses(),
      this.friendService.friends$
    ]).pipe(
      map(([allStatuses, friendUids]) => {
        const myUid = this.auth.getCurrentUser()?.uid;
        return allStatuses.filter(status => {
          return friendUids.includes(status.id) || status.id === myUid;
        });
      })
    );
  }

  watchFriendsLiveStatuses(): Observable<Array<{
    id: string;
    text?: string;
    mood?: string;
    coords?: { lat: number; lng: number };
    isLive?: boolean
  }>> {
    return this.watchFriendsStatuses().pipe(
      map(statuses => statuses.filter(status => status.isLive === true))
    );
  }

  watchStatusesByUids(uids: string[]): Observable<Array<{
    id: string;
    text?: string;
    mood?: string;
    coords?: { lat: number; lng: number };
    isLive?: boolean
  }>> {
    if (!uids || uids.length === 0) {
      return new Observable(observer => {
        observer.next([]);
        observer.complete();
      });
    }

    return new Observable(observer => {
      let callbackId: string;

      const setupListener = () => {
        FirebaseFirestore.addCollectionSnapshotListener({
            reference: 'statuses',
            compositeFilter: {
              type: 'and',
              queryConstraints: [
                {
                  type: 'where',
                  fieldPath: '__name__',
                  opStr: 'in',
                  value: uids.slice(0, 10)
                }
              ]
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

            const docs = event.snapshots.map((snapshot: any) => ({
              id: snapshot.id,
              ...snapshot.data
            }));
            observer.next(docs);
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

  watchFriendsStatusesSortedByDistance(): Observable<StatusWithDistance[]> {
    const posOnce$ = defer(() =>
      from(Geolocation.getCurrentPosition({enableHighAccuracy: true}))
    ).pipe(
      map(p => ({lat: p.coords.latitude, lng: p.coords.longitude}))
    );

    return posOnce$.pipe(
      switchMap(myPos =>
        (this.watchFriendsLiveStatuses() as unknown as Observable<Array<StatusDoc & { id: string }>>).pipe(
          map(statuses => {
            if (!Array.isArray(statuses) || statuses.length === 0) return [];
            const withCoords = statuses.filter(s => s?.coords && isFinite(s.coords.lat) && isFinite(s.coords.lng));
            const withoutCoords = statuses.filter(s => !s?.coords || !isFinite(s.coords?.lat as number) || !isFinite(s.coords?.lng as number));

            const enriched = withCoords.map(s => ({
              ...s,
              distanceMeters: this.distance(myPos, s.coords!)
            }));

            enriched.sort((a, b) => (a.distanceMeters ?? Number.POSITIVE_INFINITY) - (b.distanceMeters ?? Number.POSITIVE_INFINITY));
            return [...enriched, ...withoutCoords];
          })
        )
      ),

      catchError(() => this.watchFriendsStatuses() as unknown as Observable<StatusWithDistance[]>)
    );
  }


  //Quelle: [1] „Entfernungsberechnung“. Zugegriffen: 31. August 2025. [Online]. Verfügbar unter: https://www.kompf.de/gps/distcalc.html
  distance(cord1: { lat: number; lng: number }, cord2: { lat: number; lng: number }): number {
    if (!isFinite(cord2?.lat) || !isFinite(cord1?.lng) || !isFinite(cord1?.lat) || !isFinite(cord2?.lng)) return NaN;
    const toRad = (deg: number) => deg * Math.PI / 180;
    const lat1Rad = toRad(cord1.lat);
    const lat2Rad = toRad(cord2.lat);
    const dLatRad = toRad(cord2.lat - cord1.lat);
    const dLngRad = toRad(cord2.lng - cord1.lng);

    const sinDLat = Math.sin(dLatRad / 2);
    const sinDLng = Math.sin(dLngRad / 2);

    let a = sinDLat * sinDLat + Math.cos(lat1Rad) * Math.cos(lat2Rad) * sinDLng * sinDLng;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const R = 6371008.8; // Erdradius in Metern
    return R * c; // Distanz in Metern
  }
}
