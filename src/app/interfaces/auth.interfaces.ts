export interface LoginRequest {
    username: string;
    password: string;
}

export interface LoginResponse {
    accessToken: string;
    tokenType: string;
    expiresIn: number;
    userId?: string;
    user?: User;
}

export interface RegisterRequest {
    username: string;
    email: string;
    password: string;
    fullName: string;
}

export interface RegisterResponse {
    message: string;
    success: boolean;
    user?: User;
}

export interface User {
    id: string;
    username: string;
    email: string;
    fullName: string;
    createdAt?: string;
}
