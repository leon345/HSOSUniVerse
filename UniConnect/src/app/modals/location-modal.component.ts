import {Component, Input, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonButtons,
  IonItem, IonLabel, IonInput, ModalController, IonSelect, IonSelectOption
} from '@ionic/angular/standalone';
import * as L from 'leaflet';


@Component({
  selector: 'app-location-modal',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Standort markieren</ion-title>
        <ion-buttons slot="end">
          <ion-button color="light" (click)="dismiss()">
            Abbrechen
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="friendbook-card paper" style="margin-bottom:12px;">
        <ion-item>
          <ion-label position="stacked">Status</ion-label>
          <ion-input [(ngModel)]="statusText" placeholder="Was machst du gerade?"></ion-input>
        </ion-item>

        <ion-item>
          <ion-label>Mood</ion-label>
          <ion-select interface="popover" [(ngModel)]="mood">
            <ion-select-option value="Offen für Austausch">Offen für Austausch</ion-select-option>
            <ion-select-option value="Lernen">Lernen</ion-select-option>
            <ion-select-option value="Mensa">Mensa</ion-select-option>
            <ion-select-option value="Sport">Sport</ion-select-option>
            <ion-select-option value="Kino">Kino</ion-select-option>
            <ion-select-option value="Pause">Pause</ion-select-option>
            <ion-select-option value="Abenteuer">Abenteuer</ion-select-option>
            <ion-select-option value="Trinken">Trinken</ion-select-option>
          </ion-select>
        </ion-item>
      </div>
      <div id="modal-map" style="height: 150px; border-radius: 8px; margin-top: 16px;"></div>

      <ion-button
        expand="block"
        (click)="saveMarker()"
        [disabled]="!statusText.trim()"
        class="ion-margin-top">
        Marker speichern
      </ion-button>
    </ion-content>
  `,
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonButtons,
    IonItem, IonLabel, IonInput, IonSelect, IonSelectOption
  ]
})
export class LocationModalComponent {

  private modalController = inject(ModalController);
  map!: L.Map;

  @Input() lat!: number;
  @Input() lng!: number;
  @Input() url!: string;

  statusText = '';
  mood = 'Offen für Austausch';


  ngAfterViewInit() {

    this.map = L.map('modal-map', {zoomControl: false, dragging: false, scrollWheelZoom: false})
      .setView([this.lat, this.lng], 16);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors',
    }).addTo(this.map);
    setTimeout(() => {
      this.map.invalidateSize();
    }, 100)

    const customIcon = L.icon({
      iconUrl: this.url,          // URL Ihres Bildes
      iconSize: [40, 40],         // Größe des Bildes (px)
      iconAnchor: [20, 40],       // Punkt des Icons, der die Koordinate markiert (unten Mitte)
      popupAnchor: [0, -40]       // Position des Popups relativ zum Icon
    });
    L.marker([this.lat, this.lng], {icon: customIcon}).addTo(this.map);
  }

  ngOnDestroy() {
    this.map?.remove();
  }

  get coordinates(): string {
    return `${this.lat?.toFixed(6)}, ${this.lng?.toFixed(6)}`;
  }

  dismiss() {
    this.modalController.dismiss();
  }

  saveMarker() {
    if (this.statusText.trim()) {
      this.modalController.dismiss({

        lat: this.lat,
        lng: this.lng,
        statusText: this.statusText.trim(),
        mood: this.mood.trim()
      }, 'save');
    }
  }
}
