import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Preferences } from '@capacitor/preferences';
import { environment } from '../../environments/environment';
import {
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    RegisterResponse,
    User
} from '../interfaces/auth.interfaces';
import { Observable, from, throwError, BehaviorSubject } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';

/**
 * AuthService - Quản lý xác thực người dùng
 *
 * Chức năng:
 * - Đăng nhập / Đăng ký người dùng
 * - Quản lý JWT Token
 * - Kiểm tra trạng thái đăng nhập
 * - Đăng xuất
 */
@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private readonly API_URL = `${environment.apiUrl}/api/v1/auth`;
    private readonly TOKEN_KEY = 'auth_token';
    private readonly USER_KEY = 'auth_user';

    private currentUserSubject = new BehaviorSubject<User | null>(null);
    public currentUser$ = this.currentUserSubject.asObservable();

    constructor(private http: HttpClient) {
        this.loadStoredUser();
    }

    /**
     * Load user đã lưu từ storage khi khởi tạo service
     */
    private async loadStoredUser(): Promise<void> {
        try {
            const { value } = await Preferences.get({ key: this.USER_KEY });
            if (value) {
                const user = JSON.parse(value) as User;
                this.currentUserSubject.next(user);
            }
        } catch (error) {
            console.error('[AuthService] Error loading stored user:', error);
        }
    }

    /**
     * Đăng nhập người dùng
     * @param credentials - LoginRequest
     * @returns Observable<LoginResponse>
     */
    login(credentials: LoginRequest): Observable<LoginResponse> {
        console.log('[AuthService] Attempting login for:', credentials.username);

        return this.http.post<LoginResponse>(`${this.API_URL}/login`, credentials).pipe(
            tap(async (response) => {
                await this.saveToken(response.accessToken);
                if (response.user) {
                    await this.saveUser(response.user);
                    this.currentUserSubject.next(response.user);
                }
                console.log('[AuthService] Login successful');
            }),
            catchError(this.handleError)
        );
    }

    /**
     * Đăng ký người dùng mới
     * @param data - RegisterRequest
     * @returns Observable<RegisterResponse>
     */
    register(data: RegisterRequest): Observable<RegisterResponse> {
        console.log('[AuthService] Attempting registration for:', data.username);

        return this.http.post<RegisterResponse>(`${this.API_URL}/register`, data).pipe(
            tap((response) => {
                console.log('[AuthService] Registration successful:', response.message);
            }),
            catchError(this.handleError)
        );
    }

    /**
     * Đăng xuất người dùng
     */
    async logout(): Promise<void> {
        try {
            await Preferences.remove({ key: this.TOKEN_KEY });
            await Preferences.remove({ key: this.USER_KEY });
            this.currentUserSubject.next(null);
            console.log('[AuthService] Logout successful');
        } catch (error) {
            console.error('[AuthService] Error during logout:', error);
        }
    }

    /**
     * Kiểm tra người dùng đã đăng nhập chưa
     * @returns Promise<boolean>
     */
    async isAuthenticated(): Promise<boolean> {
        const token = await this.getToken();
        return !!token;
    }

    /**
     * Lấy JWT Token đã lưu
     * @returns Promise<string | null>
     */
    async getToken(): Promise<string | null> {
        try {
            const { value } = await Preferences.get({ key: this.TOKEN_KEY });
            return value;
        } catch (error) {
            console.error('[AuthService] Error getting token:', error);
            return null;
        }
    }

    /**
     * Lấy thông tin user hiện tại
     * @returns User | null
     */
    getCurrentUser(): User | null {
        return this.currentUserSubject.value;
    }

    /**
     * Lưu JWT Token
     * @param token - JWT Token
     */
    private async saveToken(token: string): Promise<void> {
        await Preferences.set({
            key: this.TOKEN_KEY,
            value: token
        });
    }

    /**
     * Lưu thông tin User
     * @param user - User object
     */
    private async saveUser(user: User | null | undefined): Promise<void> {
        if (!user) return;
        await Preferences.set({
            key: this.USER_KEY,
            value: JSON.stringify(user)
        });
    }

    /**
     * Xử lý lỗi HTTP
     */
    private handleError(error: HttpErrorResponse) {
        console.error('[AuthService] HTTP Error:', error);

        let errorMessage = 'Đã xảy ra lỗi. Vui lòng thử lại.';

        if (error.status === 0) {
            errorMessage = 'Không thể kết nối tới server. Kiểm tra kết nối mạng.';
        } else if (error.status === 400) {
            errorMessage = error.error?.message || 'Dữ liệu không hợp lệ.';
        } else if (error.status === 401) {
            errorMessage = 'Tên đăng nhập hoặc mật khẩu không đúng.';
        } else if (error.status === 409) {
            errorMessage = 'Tài khoản đã tồn tại.';
        } else if (error.status === 500) {
            errorMessage = 'Lỗi server. Vui lòng thử lại sau.';
        }

        return throwError(() => new Error(errorMessage));
    }
}
