import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * AuthGuard - Bảo vệ routes yêu cầu đăng nhập
 *
 * Nếu người dùng chưa đăng nhập, redirect về trang login
 */
@Injectable({
    providedIn: 'root'
})
export class AuthGuard implements CanActivate {

    constructor(
        private authService: AuthService,
        private router: Router
    ) { }

    async canActivate(): Promise<boolean | UrlTree> {
        const isAuthenticated = await this.authService.isAuthenticated();

        if (isAuthenticated) {
            return true;
        }

        console.log('[AuthGuard] User not authenticated, redirecting to login');
        return this.router.createUrlTree(['/login']);
    }
}
