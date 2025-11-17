import {Injectable, inject} from '@angular/core';

import {AuthService} from './auth.service';
import {Observable, map, switchMap, of, firstValueFrom, BehaviorSubject} from 'rxjs';
import {FirebaseFirestore} from '@capacitor-firebase/firestore';

@Injectable({providedIn: 'root'})
export class FriendService {
  private friendsSubject = new BehaviorSubject<string[]>([]);
  private auth = inject(AuthService);
  private currentCallbackId: string | null = null;

  friends$: Observable<string[]> = this.auth.user$.pipe(
    switchMap(user => {
      if (user?.uid) {
        this.startListeningToFriends(user.uid);
        return this.friendsSubject.asObservable();
      } else {
        this.stopListening();
        this.friendsSubject.next([]);
        return of([]);
      }
    })
  );

  async addFriend(theirUid: string) {
    const currentUser = this.auth.getCurrentUser();
    if (!currentUser?.uid) throw new Error('Nicht eingeloggt');
    if (theirUid === currentUser.uid) throw new Error('Du kannst dich nicht selbst hinzufügen.');

    const payload = { since: new Date().toISOString() };

    try {
      await Promise.all([
        //eigene
        FirebaseFirestore.setDocument({
          reference: `friendships/${currentUser.uid}/accepted/${theirUid}`,
          data: payload,
          merge: true
        }),
        //Freunde
        FirebaseFirestore.setDocument({
          reference: `friendships/${theirUid}/accepted/${currentUser.uid}`,
          data: payload,
          merge: true
        })
      ]);
      const cur = this.friendsSubject.value;
      if (Array.isArray(cur) && !cur.includes(theirUid)) {
        this.friendsSubject.next([...cur, theirUid]);
      }
    } catch (error) {
      console.error('Fehler beim Hinzufügen des Freundes:', error);
      throw error;
    }
  }

  async removeFriend(theirUid: string) {
    const currentUser = this.auth.getCurrentUser();
    if (!currentUser?.uid) throw new Error('Nicht eingeloggt');
    if (theirUid === currentUser.uid) throw new Error('Du kannst dich nicht selbst entfernen.');

    try {
      // Beide Seiten entfernen
      await Promise.all([
        FirebaseFirestore.deleteDocument({
          reference: `friendships/${currentUser.uid}/accepted/${theirUid}`
        }),
        FirebaseFirestore.deleteDocument({
          reference: `friendships/${theirUid}/accepted/${currentUser.uid}`
        })
      ]);
      const current = this.friendsSubject.value;
      if (Array.isArray(current)) {
        this.friendsSubject.next(current.filter(id => id !== theirUid));
      }
    } catch (error) {
      console.error('Fehler beim Entfernen des Freundes:', error);
      throw error;
    }
  }


  private async startListeningToFriends(uid: string) {
    try {
      if (this.currentCallbackId) {
        await this.stopListening();
      }
      this.currentCallbackId = await FirebaseFirestore.addCollectionSnapshotListener({
          reference: `friendships/${uid}/accepted`
        },
        (event, error) => {
          if (error) {
            console.error('Fehler beim Lauschen auf Friends:', error);
            this.friendsSubject.next([]);
          } else if (event?.snapshots) {
            const friends = event.snapshots.map((snapshot: any) => snapshot.id);
            this.friendsSubject.next(friends);
          }
        }
      );
    } catch (error) {
      console.error('Fehler beim Lauschen auf Friends:', error);
      this.friendsSubject.next([]);
    }
  }

// Im ngOnDestroy
  async stopListening() {
    try {
      if (this.currentCallbackId) {
        await FirebaseFirestore.removeSnapshotListener({
          callbackId: this.currentCallbackId
        });
        this.currentCallbackId = null;
      }
    } catch (error) {
      console.error('Fehler beim Stoppen der Listener:', error);
    }
  }


}
