import {Component, OnInit, inject, CUSTOM_ELEMENTS_SCHEMA, ViewChild, ElementRef, OnDestroy} from '@angular/core';
import {CommonModule, NgFor, NgIf} from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButton,
  IonSearchbar, IonLabel, IonChip, IonIcon
} from '@ionic/angular/standalone';
import * as QRCode from 'qrcode';
import {BehaviorSubject, Subject, firstValueFrom, takeUntil} from 'rxjs';

import {BrowserMultiFormatReader, IScannerControls} from '@zxing/browser';

import {AuthService} from '../services/auth.service';
import {FriendService} from '../services/friend.service';
import {ProfileService, Profile} from '../services/profile.service';
import {register} from 'swiper/element/bundle';
import {ToastService} from "../services/toast.service";
import {Barcode, BarcodeScanner} from "@capacitor-mlkit/barcode-scanning";
import { AlertController } from '@ionic/angular';

register();

type Mode = 'book' | 'showQR' | 'scan';

@Component({
  selector: 'app-tab3',
  templateUrl: './tab3.page.html',
  styleUrls: ['./tab3.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [
    CommonModule, NgFor, NgIf,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButton,
    IonSearchbar, IonLabel, IonChip, IonIcon
  ],
})
export class Tab3Page implements OnInit, OnDestroy {
  private auth = inject(AuthService);
  private friends = inject(FriendService);
  private profiles = inject(ProfileService);
  private toast = inject(ToastService);
  private alertCtrl = inject(AlertController);

  isSupported = false;

  mode: Mode = 'book';
  qrDataUrl = '';
  scanInfo: string | null = null;

  // Suche nach Namen
  search$ = new BehaviorSubject<string>('');
  pagesAll: Array<Profile & { id: string }> = [];
  pagesData: Array<Profile & { id: string }> = [];

  @ViewChild('webVideo') webVideoRef?: ElementRef<HTMLVideoElement>;
  private codeReader?: BrowserMultiFormatReader;
  private webControls?: IScannerControls;
  private startAbort?: AbortController;
  isStarting = false;

  private destroy$ = new Subject<void>();

  async ngOnInit() {
    const me = await firstValueFrom(this.auth.user$);
    if (me?.uid) this.qrDataUrl = await QRCode.toDataURL(me.uid, {width: 240, margin: 1});

    this.friends.friends$
      .pipe(takeUntil(this.destroy$))
      .subscribe((uids: string[]) => {
        this.profiles.watchMany(uids)
          .pipe(takeUntil(this.destroy$))
          .subscribe((profs) => {
        this.pagesAll = profs ?? [];
        this.applyNameFilter(this.search$.value);
      });
    });

    this.search$.pipe(takeUntil(this.destroy$)).
    subscribe(q => this.applyNameFilter(q));

    BarcodeScanner.isSupported().then((result) => {
      this.isSupported = result.supported;
    });
  }

  ngOnDestroy() {
    try { this.destroy$.next(); this.destroy$.complete(); } catch {}
    this.stopScan();
  }

  onSearch(ev: CustomEvent) {
    const v = (ev as any)?.detail?.value ?? '';
    this.search$.next(String(v));
  }

  showMyQr() {
    this.mode = 'showQR';
  }

  scan() {
    if (this.isSupported) {
      this.scanApp()
    } else {
      this.scanBrowser();
    }
  }

  // Qr Code Scanner IOS/Android mit Barcode Detection API
  // Start Code abgeändert übernommen von [1] R. Genz, „How to build an Ionic Barcode Scanner with Capacitor“, Ionic Blog. Zugegriffen: 31. August 2025. [Online]. Verfügbar unter: https://ionic.io/blog/how-to-build-an-ionic-barcode-scanner-with-capacitor
  async scanApp(): Promise<void> {
    const granted = await this.requestPermissions();
    if (!granted) {
      this.presentAlert();
      return;
    }
    const {barcodes} = await BarcodeScanner.scan();
    for (const barcode of barcodes) {
      const text = String(barcode.displayValue).trim();
      if (text) {
        await this.onScan(text);
      }
    }
  }

  async requestPermissions(): Promise<boolean> {
    const {camera} = await BarcodeScanner.requestPermissions();
    return camera === 'granted' || camera === 'limited';
  }

// Ende Code abgeändert  übernommen von [1] R. Genz, „How to build an Ionic Barcode Scanner with Capacitor“, Ionic Blog. Zugegriffen: 31. August 2025. [Online]. Verfügbar unter: https://ionic.io/blog/how-to-build-an-ionic-barcode-scanner-with-capacitor
  async presentAlert(): Promise<void> {
    this.toast.showToast("Die App braucht Zugriff auf die Kamera, um einen QR-Code zu scannen", "danger");
  }


  //QR Code Scanner für Browser mit ZXing-C++ WebAssembly
  async scanBrowser() {
    if (this.isStarting) return;
    this.isStarting = true;
    this.toast.showToast("Kamera wird geöffnet", "success");
    this.mode = 'scan';

    try {
      requestAnimationFrame(() => this.startWebScan());
    } catch (error) {
      await this.toast.showError(error);
    } finally {
      setTimeout(() => (this.isStarting = false), 200);
    }
  }

  async closeScanner() {
    await this.stopScan();
    this.mode = 'book';
  }

  private applyNameFilter(termRaw: string) {
    const term = (termRaw || '').toLowerCase().trim();
    let arr = [...this.pagesAll];
    if (term) arr = arr.filter(p => (p.displayName ?? '').toLowerCase().includes(term));
    arr.sort((a, b) => (a.displayName ?? '').localeCompare(b.displayName ?? ''));
    this.pagesData = arr;
  }

  private async waitForVideoRef(timeoutMs = 10000): Promise<HTMLVideoElement> {
    const t0 = Date.now();
    for (; ;) {
      const v = this.webVideoRef?.nativeElement as HTMLVideoElement | undefined;
      if (v && v.isConnected) return v;
      if (Date.now() - t0 > timeoutMs) throw new Error('Video-Element nicht bereit.');
      await new Promise(r => setTimeout(r, 40));
    }
  }

  private stopVideoTracks(v?: HTMLVideoElement) {
    try {
      const ms: MediaStream | null = (v?.srcObject as any) ?? null;
      ms?.getTracks()?.forEach(tr => tr.stop());
    } catch {
    }
    if (v) {
      try {
        v.srcObject = null as any;
      } catch {
      }
      try {
        v.pause();
      } catch {
      }
    }
  }

  private async startWebScan() {
    this.startAbort?.abort();
    this.startAbort = new AbortController();
    const ctrl = this.startAbort;

    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const video = await this.waitForVideoRef();
    this.stopVideoTracks(video);

    if (!this.codeReader) {
      this.codeReader = new BrowserMultiFormatReader();
      (this.codeReader as any).timeBetweenDecodingAttempts = 150;
    }

    try {
      this.webControls?.stop();
    } catch {
    }
    this.webControls = await this.codeReader.decodeFromConstraints(
      {audio: false, video: {facingMode: 'environment', width: {ideal: 1280}, height: {ideal: 720}}},
      video,
      (res, err, controls) => {
        if (ctrl.signal.aborted) {
          try {
            controls?.stop();
          } catch {
          }
          return;
        }
        if (res) {
          const text = res.getText?.() ?? (res as any).text ?? '';
          if (text) {
            void this.onScan(text);
          }
        }
        if (err && (err.name !== 'NotFoundException' && err.name !== 'NotFoundException2' && err.name !== 'ChecksumException' && err.name !== 'FormatException')) {
          this.toast.showToast("Scan Fehler", "danger");
          console.error(err);
        }
      }
    );
  }

  private async stopScan() {
    try {
      this.startAbort?.abort();
    } catch {
    }
    this.startAbort = undefined;

    try {
      this.webControls?.stop();
    } catch {
    }
    this.webControls = undefined;

    this.codeReader = undefined;
    this.stopVideoTracks(this.webVideoRef?.nativeElement);
  }

  async onScan(text: string) {
    try {
      const targetUid = (text || '').trim();
      if (!/^[A-Za-z0-9:_-]{6,}$/.test(targetUid)) {
        this.toast.showToast("Ungültiger Code", "warning");
        return;
      }
      await this.friends.addFriend(targetUid);
      await this.closeScanner();
      this.toast.showToast("Freund hinzugefügt", "success");
    } catch (e: any) {
      this.toast.showToast("Freund konnte nicht hinzugefügt werden", "warning");
    }
  }

  async onRemoveFriend(uid: string) {
    console.log('onRemoveFriend clicked', uid); // DEBUG
    try {
      await this.friends.removeFriend(uid);
      this.toast.showToast("Freund entfernt", "success");
      this.pagesData = this.pagesData.filter(p => p.id !== uid);
      this.pagesAll = this.pagesAll.filter(p => p.id !== uid);
    } catch (e: any) {
      await this.toast.showError(e);
    }
  }

  async confirmRemoveFriend(uid: string) {
    const alert = await this.alertCtrl.create({
      header: 'Freundschaft löschen?',
      message: 'Willst du diese Freundschaft wirklich löschen?',
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        {
          text: 'Löschen',
          role: 'destructive',
          handler: async () => {
            await this.onRemoveFriend(uid);
          }
        }
      ]
    });
    await alert.present();
  }


}








