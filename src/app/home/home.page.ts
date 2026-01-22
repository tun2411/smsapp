import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { LoadingController, AlertController } from '@ionic/angular';
import { DeviceService } from '../services/device.service';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {

  constructor(
    private deviceService: DeviceService,
    private authService: AuthService,
    private router: Router,
    private loadingCtrl: LoadingController,
    private alertCtrl: AlertController
  ) { }

  /**
   * Xử lý đăng xuất
   */
  async onLogout() {
    const alert = await this.alertCtrl.create({
      header: 'Xác nhận đăng xuất',
      message: 'Bạn có chắc chắn muốn đăng xuất?',
      buttons: [
        {
          text: 'Hủy',
          role: 'cancel'
        },
        {
          text: 'Đăng xuất',
          role: 'confirm',
          handler: () => {
            this.performLogout();
          }
        }
      ]
    });

    await alert.present();
  }

  /**
   * Thực hiện logout
   */
  private async performLogout() {
    const loading = await this.loadingCtrl.create({
      message: 'Đang đăng xuất...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Gọi API logout
      await this.deviceService.logout();

      // Xóa auth token
      await this.authService.logout();

      await loading.dismiss();

      console.log('[HomePage] Logout successful, navigating to login');

      // Chuyển về trang login
      this.router.navigate(['/login'], { replaceUrl: true });

    } catch (error: any) {
      await loading.dismiss();

      console.error('[HomePage] Logout error:', error);

      // Hiển thị lỗi nhưng vẫn chuyển về login
      const errorAlert = await this.alertCtrl.create({
        header: 'Thông báo',
        message: `Đăng xuất với lỗi: ${error.message}. Dữ liệu local đã được xóa.`,
        buttons: ['OK']
      });
      await errorAlert.present();

      // Vẫn chuyển về login
      this.router.navigate(['/login'], { replaceUrl: true });
    }
  }
}
