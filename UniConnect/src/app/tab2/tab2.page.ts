import {Component, AfterViewInit, OnDestroy, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {Router} from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonLabel, IonItem
} from '@ionic/angular/standalone';
import {FormsModule} from '@angular/forms';

import * as L from 'leaflet';

import {Subscription, of, switchMap, map, forkJoin, from} from 'rxjs';

import {StatusService} from '../services/status.service';
import {ProfileService} from '../services/profile.service';
import {AuthService} from '../services/auth.service';

import {ModalController} from '@ionic/angular/standalone';
import {LocationModalComponent} from '../modals/location-modal.component';
import {Geolocation} from '@capacitor/geolocation';
import {toast} from '../shared/toast';

type LiveEntry = { id: string; text?: string; mood?: string; coords?: { lat: number; lng: number } };
type EnrichedEntry = LiveEntry & { displayName?: string; avatarUrl?: string };

@Component({
  selector: 'app-tab2',
  templateUrl: './tab2.page.html',
  styleUrls: ['./tab2.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonLabel, IonItem
  ],
})
export class Tab2Page implements AfterViewInit, OnDestroy {
  private status = inject(StatusService);
  private profiles = inject(ProfileService);
  private auth = inject(AuthService);
  private modalController = inject(ModalController);
  private router = inject(Router);

  map!: L.Map;
  sub?: Subscription;
  markers = new Map<string, L.Marker>();


  private baseLayers!: { [k: string]: L.TileLayer };
  currentBaseKey: 'OSM' | 'OSM Hot' = 'OSM';
  meMarker?: L.Marker;

  hasActiveStatus = false;
  private lastStatusText = '';
  private lastMood = 'Offen für Austausch';

  ngAfterViewInit() {
    (L.Icon.Default as any).imagePath = 'assets/leaflet/';
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'assets/leaflet/marker-icon-2x.png',
      iconUrl: 'assets/leaflet/marker-icon.png',
      shadowUrl: 'assets/leaflet/marker-shadow.png',
    });

    this.baseLayers = {
      'OSM': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19}),
      'OSM Hot': L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', {maxZoom: 20}),
    };
    this.map = L.map('map', {zoomControl: true, keyboard: false, layers: [this.baseLayers['OSM']]})
      .setView([48.208, 16.373], 14);

    L.control.layers(this.baseLayers, {}, {position: 'topleft'}).addTo(this.map);

    setTimeout(() => this.map.invalidateSize(), 120);

    this.map.on('click', (event: L.LeafletMouseEvent) => this.onMapClick(event));

    this.sub = this.status.watchFriendsLiveStatuses().pipe(
      switchMap(statuses => {
        if (!statuses.length) return of([]);
        const enriched = statuses.map((s: LiveEntry) =>
          from(this.profiles.get(s.id)).pipe(
            switchMap(profile => {
              const name = profile?.displayName || profile?.email || 'Unbekannt';
              return from(this.profiles.getProfilePictureByStatusId(s.id)).pipe(
                map(avatarUrl => ({
                  ...s,
                  displayName: name,
                  avatarUrl: avatarUrl || 'assets/avatar-placeholder.png'
                } as EnrichedEntry))
              );
            })
          )
        );
        return forkJoin(enriched);
      })
    ).subscribe({
      next: (statusesWithProfile: EnrichedEntry[]) => this.displayStatusMarkers(statusesWithProfile),
      error: (error) => {
        console.error('Fehler beim Laden der Status:', error);
        toast('Fehler beim Laden der Status', 'danger');
      }
    });

    this.centerOnMe();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    this.map?.remove();
    this.markers.clear();
  }

  switchBase(key: 'OSM' | 'OSM Hot') {
    if (this.currentBaseKey === key) return;
    Object.values(this.baseLayers).forEach(l => this.map.removeLayer(l));
    this.baseLayers[key].addTo(this.map);
    this.currentBaseKey = key;
  }


  private displayStatusMarkers(statuses: Array<EnrichedEntry>) {
    const seen = new Set<string>();

    statuses.forEach(status => {
      if (!status.coords?.lat || !status.coords?.lng) return;

      seen.add(status.id);
      const latlng: L.LatLngExpression = [status.coords.lat, status.coords.lng];
      const icon = this.avatarIcon(status.id, status.avatarUrl, status.displayName);

      const name = status.displayName || 'Unbekannt';
      const popupHtml = `
        <div>
          <strong>${name}</strong><br>
          <span>${status.text || 'Kein Text'}</span><br>
          <em>Mood: ${status.mood || '–'}</em><br>
          <small>Klicken für Details</small>
        </div>
      `;

      let marker = this.markers.get(status.id);
      if (!marker) {
        marker = L.marker(latlng, {icon, keyboard: false})
          .addTo(this.map)
          .bindPopup(popupHtml)
          .on('click', () => this.onMarkerClick(status.id));
        this.markers.set(status.id, marker);
      } else {
        marker.setLatLng(latlng);
        marker.setIcon(icon);
        marker.setPopupContent(popupHtml);
        marker.off('click');
        marker.on('click', () => this.onMarkerClick(status.id));
      }
    });

    [...this.markers.keys()].forEach(statusId => {
      if (!seen.has(statusId)) {
        const marker = this.markers.get(statusId)!;
        this.map.removeLayer(marker);
        this.markers.delete(statusId);
      }
    });
  }

  private avatarIcon(statusId: string, url?: string | null, alt?: string): L.DivIcon {
    const img = url || 'assets/avatar-placeholder.png';
    const safeAlt = alt ?? 'Profil';
    const isMe = statusId === this.auth.getCurrentUser()?.uid || statusId === 'me';
    const borderColor = isMe ? '#0b57d0' : 'white';

    const html = `
      <div class="profile-pin" data-status-id="${statusId}">
        <div class="img">
          <img src="${img}" alt="${safeAlt}"
               style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover;
                      border: 2px solid ${borderColor}; box-shadow: 0 2px 4px rgba(0,0,0,0.3);" />
        </div>
        <div class="tail"></div>
      </div>
    `;
    return L.divIcon({
      html,
      className: 'leaflet-div-icon profile-marker clickable-marker',
      iconSize: [40, 50],
      iconAnchor: [20, 50],
      popupAnchor: [0, -52],
    });
  }

  private onMarkerClick(statusId: string) {
    this.router.navigate(['/status', statusId]);
  }

  async centerOnMe(): Promise<void> {
    try {
      const {coords} = await Geolocation.getCurrentPosition({enableHighAccuracy: true, timeout: 8000});
      const {latitude, longitude} = coords;

      const meUid = this.auth.getCurrentUser()?.uid ?? 'me';
      const meAvatar = await this.getAvatarFor(meUid);
      const icon = this.avatarIcon(meUid, meAvatar, 'Ich');

      if (!this.meMarker) {
        this.meMarker = L.marker([latitude, longitude], {icon, keyboard: false}).addTo(this.map);
      } else {
        this.meMarker.setLatLng([latitude, longitude]);
        this.meMarker.setIcon(icon);
      }
      this.map.setView([latitude, longitude], Math.max(this.map.getZoom(), 16));
    } catch (e) {
      console.warn('Geolocation denied/unavailable', e);
      await toast('Standort nicht verfügbar', 'warning');
    }
  }

  /** Kartenklick → Modal → setStatus; Buttons aktivieren */
  async onMapClick(event: L.LeafletMouseEvent) {
    (document.activeElement as HTMLElement | null)?.blur();

    const {lat, lng} = event.latlng;
    const currentUid = this.auth.getCurrentUser()?.uid;
    const url = await this.getAvatarFor(currentUid);

    const modal = await this.modalController.create({
      component: LocationModalComponent,
      componentProps: {lat, lng, url}
    });
    await modal.present();

    const result = await modal.onDidDismiss();
    if (result.role === 'save' && result.data) {
      const {statusText, mood} = result.data;
      try {
        await this.status.setStatus(statusText ?? '', mood ?? '', {lat, lng});
        this.lastStatusText = statusText ?? '';
        this.lastMood = mood ?? 'Offen für Austausch';
        this.hasActiveStatus = true;

        // eigenen Marker sofort auf neue Position
        const meUid = currentUid ?? 'me';
        const icon = this.avatarIcon(meUid, url, 'Ich');
        if (!this.meMarker) {
          this.meMarker = L.marker([lat, lng], {icon, keyboard: false}).addTo(this.map);
        } else {
          this.meMarker.setLatLng([lat, lng]);
          this.meMarker.setIcon(icon);
        }
      } catch (error) {
        console.error('Fehler beim Speichern des Status:', error);
        await toast('Fehler beim Speichern', 'danger');
      }
    }
  }

  async updateMyLocation() {
    if (!this.hasActiveStatus) return;
    try {
      const {coords} = await Geolocation.getCurrentPosition({enableHighAccuracy: true, timeout: 8000});
      const {latitude, longitude} = coords;

      await this.status.setStatus(this.lastStatusText, this.lastMood, {lat: latitude, lng: longitude});
      await toast('Standort aktualisiert', 'success');

      if (this.meMarker) {
        this.meMarker.setLatLng([latitude, longitude]);
      } else {
        const meUid = this.auth.getCurrentUser()?.uid ?? 'me';
        const meAvatar = await this.getAvatarFor(meUid);
        const icon = this.avatarIcon(meUid, meAvatar, 'Ich');
        this.meMarker = L.marker([latitude, longitude], {icon, keyboard: false}).addTo(this.map);
      }
    } catch (e) {
      console.error(e);
      await toast('Konnte Standort nicht aktualisieren', 'danger');
    }
  }

  async stop() {
    try {
      await this.status.stopShare();
      this.hasActiveStatus = false;
      if (this.meMarker) {
        this.map.removeLayer(this.meMarker);
        this.meMarker = undefined;
      }
      await toast('Live-Status gestoppt', 'success');
    } catch (e) {
      console.error(e);
      await toast('Konnte Live-Status nicht stoppen', 'danger');
    }
  }

  private async getAvatarFor(uid: string | undefined | null): Promise<string> {
    if (!uid) return 'assets/avatar-placeholder.png';
    const url = await this.profiles.getProfilePictureByStatusId(uid);
    return url || 'assets/avatar-placeholder.png';
  }
}
