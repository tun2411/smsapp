import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { LoadingController, ToastController, AlertController } from '@ionic/angular';
import { AuthService } from '../../services/auth.service';
import { RegisterRequest } from '../../interfaces/auth.interfaces';

@Component({
    selector: 'app-register',
    templateUrl: './register.page.html',
    styleUrls: ['./register.page.scss'],
    standalone: false
})
export class RegisterPage implements OnInit {
    registerData: RegisterRequest = {
        username: '',
        email: '',
        password: ''
    };

    confirmPassword = '';
    acceptedTerms = false;
    showPassword = false;
    showConfirmPassword = false;
    isLoading = false;

    constructor(
        private authService: AuthService,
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
     * Toggle hiển thị xác nhận mật khẩu
     */
    toggleConfirmPasswordVisibility() {
        this.showConfirmPassword = !this.showConfirmPassword;
    }

    /**
     * Xử lý đăng ký
     */
    async onRegister() {
        if (!this.validateForm()) {
            return;
        }

        this.isLoading = true;
        const loading = await this.loadingCtrl.create({
            message: 'Đang đăng ký...',
            spinner: 'crescent'
        });
        await loading.present();

        this.authService.register(this.registerData).subscribe({
            next: async (response) => {
                await loading.dismiss();
                this.isLoading = false;

                await this.showAlert(
                    'Đăng ký thành công!',
                    'Tài khoản của bạn đã được tạo. Vui lòng đăng nhập để tiếp tục.'
                );
                this.router.navigate(['/login'], { replaceUrl: true });
            },
            error: async (error) => {
                await loading.dismiss();
                this.isLoading = false;

                await this.showAlert('Lỗi đăng ký', error.message);
            }
        });
    }

    /**
     * Validate form trước khi submit
     */
    private validateForm(): boolean {
        if (!this.registerData.username.trim()) {
            this.showToast('Vui lòng nhập tên đăng nhập', 'warning');
            return false;
        }

        if (this.registerData.username.length < 3) {
            this.showToast('Tên đăng nhập phải có ít nhất 3 ký tự', 'warning');
            return false;
        }

        if (!this.registerData.email.trim()) {
            this.showToast('Vui lòng nhập email', 'warning');
            return false;
        }

        if (!this.isValidEmail(this.registerData.email)) {
            this.showToast('Email không hợp lệ', 'warning');
            return false;
        }

        if (!this.registerData.password) {
            this.showToast('Vui lòng nhập mật khẩu', 'warning');
            return false;
        }

        if (this.registerData.password.length < 6) {
            this.showToast('Mật khẩu phải có ít nhất 6 ký tự', 'warning');
            return false;
        }

        if (this.registerData.password !== this.confirmPassword) {
            this.showToast('Mật khẩu xác nhận không khớp', 'warning');
            return false;
        }

        if (!this.acceptedTerms) {
            this.showToast('Vui lòng đồng ý với điều khoản sử dụng', 'warning');
            return false;
        }

        return true;
    }

    /**
     * Kiểm tra email hợp lệ
     */
    private isValidEmail(email: string): boolean {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    /**
     * Chuyển về trang đăng nhập
     */
    goToLogin() {
        this.router.navigate(['/login']);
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
