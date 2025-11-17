import {inject, Injectable} from '@angular/core';
import {ToastController} from '@ionic/angular/standalone';

export type ToastColor =
  'primary'
  | 'secondary'
  | 'tertiary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'light'
  | 'medium'
  | 'dark';

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  private toastController: ToastController = inject(ToastController);
  private duration = 3000;
  private position = undefined;
  private fallback = "An error has occurred"

  constructor() {
  }

  async showToast(message: string, color: ToastColor = 'success') {
    const toast = await this.toastController.create({
      message: message,
      duration: this.duration,
      position: this.position,
      color: color,
    });

    await toast.present();
    return toast;
  }

  private extractErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message
      : typeof error === 'string' ? error
        : error?.toString() || this.fallback;
  }

  async showError(error: unknown) {
    return this.showToast(this.extractErrorMessage(error), 'danger');
  }

}
