import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { LoadingController, ToastController, AlertController } from '@ionic/angular';
import { AuthService } from '../../services/auth.service';
import { DeviceService } from '../../services/device.service';
import { LoginRequest } from '../../interfaces/auth.interfaces';

@Component({
    selector: 'app-login',
    templateUrl: './login.page.html',
    styleUrls: ['./login.page.scss'],
    standalone: false
})
export class LoginPage implements OnInit {
    credentials: LoginRequest = {
        username: '',
        password: ''
    };

    showPassword = false;
    isLoading = false;

    constructor(
        private authService: AuthService,
        private deviceService: DeviceService,
        private router: Router,
        private loadingCtrl: LoadingController,
        private toastCtrl: ToastController,
        private alertCtrl: AlertController
    ) { }

    ngOnInit() { }

    /**
     * Toggle hiển thị mật khẩu
     */
    togglePasswordVisibility() {
        this.showPassword = !this.showPassword;
    }

    /**
     * Xử lý đăng nhập
     */
    async onLogin() {
        if (!this.validateForm()) {
            return;
        }

        this.isLoading = true;
        const loading = await this.loadingCtrl.create({
            message: 'Đang đăng nhập...',
            spinner: 'crescent'
        });
        await loading.present();

        this.authService.login(this.credentials).subscribe({
            next: async (response) => {
                // Đăng nhập thành công, tiến hành đăng ký thiết bị
                // Lấy userId từ response - có thể từ user object hoặc trực tiếp từ response
                const userId = response.user?.id || response.userId || this.credentials.username;
                await this.registerDeviceAfterLogin(loading, userId);
            },
            error: async (error) => {
                await loading.dismiss();
                this.isLoading = false;

                await this.showAlert('Lỗi đăng nhập', error.message);
            }
        });
    }

    /**
     * Đăng ký thiết bị sau khi đăng nhập thành công
     * - Lấy FCM Token từ Firebase SDK
     * - Thu thập Device Info và clientId
     * - Gọi API POST /api/v1/devices/register
     */
    private async registerDeviceAfterLogin(loading: HTMLIonLoadingElement, userId: string) {
        // Kiểm tra có phải native platform không
        if (!this.deviceService.isNativePlatform()) {
            // Nếu đang chạy trên web, bỏ qua đăng ký thiết bị
            console.log('[LoginPage] Running on web, skipping device registration');
            await loading.dismiss();
            this.isLoading = false;
            await this.showToast('Đăng nhập thành công!', 'success');
            this.router.navigate(['/sim-config'], { replaceUrl: true });
            return;
        }

        // Cập nhật loading message
        loading.message = 'Đang đăng ký thiết bị...';

        try {
            // Gọi DeviceService để thực hiện toàn bộ luồng đăng ký
            // Bao gồm: request permission → get FCM token → get device info → call API
            const registrationResult = await this.deviceService.registerDevice(userId);

            await loading.dismiss();
            this.isLoading = false;

            console.log('[LoginPage] Device registration successful:', registrationResult);
            await this.showToast('Đăng nhập và đăng ký thiết bị thành công!', 'success');
            this.router.navigate(['/sim-config'], { replaceUrl: true });

        } catch (error: any) {
            await loading.dismiss();
            this.isLoading = false;

            console.error('[LoginPage] Device registration failed:', error);

            // Vẫn cho phép đăng nhập nhưng cảnh báo về lỗi đăng ký thiết bị
            await this.showAlert(
                'Cảnh báo',
                `Đăng nhập thành công nhưng không thể đăng ký thiết bị: ${error.message}. Một số tính năng có thể không hoạt động.`
            );
            this.router.navigate(['/sim-config'], { replaceUrl: true });
        }
    }

    /**
     * Validate form trước khi submit
     */
    private validateForm(): boolean {
        if (!this.credentials.username.trim()) {
            this.showToast('Vui lòng nhập tên đăng nhập', 'warning');
            return false;
        }

        if (!this.credentials.password) {
            this.showToast('Vui lòng nhập mật khẩu', 'warning');
            return false;
        }

        if (this.credentials.password.length < 6) {
            this.showToast('Mật khẩu phải có ít nhất 6 ký tự', 'warning');
            return false;
        }

        return true;
    }

    /**
     * Chuyển sang trang đăng ký
     */
    goToRegister() {
        this.router.navigate(['/register']);
    }

    /**
     * Hiển thị toast message
     */
    private async showToast(message: string, color: string = 'primary') {
        const toast = await this.toastCtrl.create({
            message,
            duration: 2500,
            color,
            position: 'top'
        });
        await toast.present();
    }

    /**
     * Hiển thị alert dialog
     */
    private async showAlert(header: string, message: string) {
        const alert = await this.alertCtrl.create({
            header,
            message,
            buttons: ['OK']
        });
        await alert.present();
    }
}

