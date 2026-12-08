import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import * as crypto from 'node:crypto';

@Injectable()
export class ZyCrakAuthService {
  constructor(private readonly jwtService: JwtService) {}

  async hashPasswordArgon2id(plainPassword: string): Promise<string> {
    return argon2.hash(plainPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 2,
    });
  }

  async verifyPasswordArgon2id(storedHash: string, plainPassword: string): Promise<boolean> {
    return argon2.verify(storedHash, plainPassword);
  }

  async issueToken(userId: string, username: string, role: string): Promise<string> {
    const jti = crypto.randomUUID();
    return this.jwtService.signAsync({ sub: userId, username, role, jti });
  }

  async validateHeader(authHeader?: string) {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token JWT de ZY GAMES CRAK requerido.');
    }
    return this.jwtService.verifyAsync(authHeader.slice(7));
  }
}
