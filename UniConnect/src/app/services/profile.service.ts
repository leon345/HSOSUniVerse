import {Injectable} from '@angular/core';
import {FirebaseFirestore} from '@capacitor-firebase/firestore';
import {Observable, combineLatest, map, of} from 'rxjs';
import {User as AuthUser} from '@capacitor-firebase/authentication';

export interface Profile {
  displayName: string;
  onboarded?: boolean | null;
  email?: string | null;

  bio?: string | null;
  spotifyUrl?: string | null;
  linkUrl?: string | null;
  sideQuestTitle?: string | null;
  favoriteWord?: string | null;
  recommendations?: string | null;

  avatarUrl?: string | null;
  avatarSource?: 'github' | 'external' | null;
  githubPhotoUrl?: string | null;

  updatedAt?: string; // ISO-Zeitstempel letzte Änderung
}

export type ProfileDoc = Profile & { id: string };

@Injectable({providedIn: 'root'})
export class ProfileService {

  /** Mehrere Profile (bis 10 IDs pro Batch, wegen Firestore 'in'-Limit) */
  watchMany(uids: string[]): Observable<ProfileDoc[]> {
    const ids = Array.from(new Set(uids)).filter(Boolean);
    if (!ids.length) return of([]);

    const batches: string[][] = [];
    while (ids.length) batches.push(ids.splice(0, 10));

    const streams = batches.map(batch => new Observable<ProfileDoc[]>(observer => {
      let callbackId: string | undefined;

      FirebaseFirestore.addCollectionSnapshotListener(
        {
          reference: 'profiles',
          compositeFilter: {
            type: 'and',
            queryConstraints: [
              {type: 'where', fieldPath: '__name__', opStr: 'in', value: batch},
            ],
          },
        },
        (event, error) => {
          if (error) {
            observer.error(error);
            return;
          }
          const docs = (event?.snapshots ?? []).map((snap: any) => ({
            id: snap.id,
            ...snap.data
          })) as ProfileDoc[];
          observer.next(docs);
        }
      ).then((id: string) => {
        callbackId = id;
      })
        .catch(err => observer.error(err));

      return () => {
        if (callbackId) void FirebaseFirestore.removeSnapshotListener({callbackId});
      };
    }));

    return combineLatest(streams).pipe(map(parts => parts.flat()));
  }

  /** Einzelnes Profil live */
  profile$(uid: string): Observable<ProfileDoc | null> {
    return new Observable(observer => {
      let callbackId: string | undefined;

      FirebaseFirestore.addDocumentSnapshotListener(
        {reference: `profiles/${uid}`},
        (event, error) => {
          if (error) {
            observer.error(error);
            return;
          }

          const snap = event?.snapshot;
          const data = snap?.data;
          if (!data) {
            observer.next(null);
            return;
          }

          observer.next({id: uid, ...data} as ProfileDoc);
        }
      ).then((id: string) => {
        callbackId = id;
      })
        .catch(err => observer.error(err));

      return () => {
        if (callbackId) void FirebaseFirestore.removeSnapshotListener({callbackId});
      };
    });
  }

  async profileExists(uid: string): Promise<boolean> {
    try {
      const {snapshot} = await FirebaseFirestore.getDocument({reference: `profiles/${uid}`});
      return !!snapshot?.data;
    } catch (error) {
      console.error(error);
      return false;
    }
  }

  async get(uid: string): Promise<ProfileDoc | null> {
    try {
      const {snapshot} = await FirebaseFirestore.getDocument({reference: `profiles/${uid}`});
      const data = snapshot?.data as Profile | undefined;
      return data ? ({id: uid, ...data}) : null;
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  async upsert(uid: string, p: Partial<Profile>) {
    await FirebaseFirestore.setDocument({
      reference: `profiles/${uid}`,
      data: {...p, updatedAt: new Date().toISOString()},
      merge: true
    });
  }

  /**
   * Aus dem Auth-User Profil anlegen/aktualisieren.
   * Standard: GitHub-Avatar (photoUrl) als Avatar, **außer** der User hat bereits eine externe URL gewählt.
   * - Schreibt immer githubPhotoUrl (für spätere Rückkehr).
   * - Nur wenn avatarSource != 'external', wird avatarUrl auf GitHub gesetzt.
   */
  async upsertFromAuth(u: AuthUser) {
    if (!u?.uid) return;

    const uid = u.uid;
    const existing = await this.get(uid);
    const githubPhotoUrl = u.photoUrl ?? null;

    if (!existing) {
      await this.upsert(uid, {
        displayName: u.displayName ?? 'Ich',
        email: u.email ?? null,
        githubPhotoUrl,
        avatarUrl: githubPhotoUrl,
        avatarSource: githubPhotoUrl ? 'github' : null,
        onboarded: false,
      });
      return;
    }

    /** Bestehendes Profil: githubPhotoUrl aktualisieren,
     avatarUrl nur überschreiben, wenn nicht external gewählt.*/
    const patch: Partial<Profile> = {
      displayName: existing.displayName ?? u.displayName ?? 'Ich',
      email: existing.email ?? u.email ?? null,
      githubPhotoUrl
    };

    if (existing.avatarSource !== 'external') {
      patch.avatarUrl = githubPhotoUrl;
      patch.avatarSource = githubPhotoUrl ? 'github' : null;
    }

    await this.upsert(uid, patch);
  }

  /** Für Map/Status: Profilbild für eine gegebene UID holen. */
  async getProfilePictureByStatusId(statusId: string): Promise<string | null> {
    try {
      const {snapshot} = await FirebaseFirestore.getDocument({
        reference: `profiles/${statusId}`
      });

      const data = snapshot?.data as Profile | undefined;
      if (!data) return null;

      if (data.avatarSource === 'external' && data.avatarUrl) return data.avatarUrl;
      return data.githubPhotoUrl || data.avatarUrl || null;
    } catch (error) {
      console.error('Fehler beim Laden des Profilbildes:', error);
      return null;
    }
  }
}
