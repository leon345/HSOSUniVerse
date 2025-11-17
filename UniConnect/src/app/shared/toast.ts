import { toastController } from '@ionic/core';

export async function toast(
  message: string,
  color: 'success' | 'warning' | 'danger' | 'medium' = 'medium'
) {
  const t = await toastController.create({ message, duration: 1800, color });
  await t.present();
}
