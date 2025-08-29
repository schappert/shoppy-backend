import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { User } from '../../generated/prisma';
import { TokenPayload } from './token-payload.interface';
import { Response } from 'express';
import ms, { StringValue } from 'ms';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  login(user: User, response: Response) {
    const expires = new Date();

    const jwtExpiration = this.configService.getOrThrow<string>('JWT_EXPIRATION');
    const expirationMs = ms(jwtExpiration as StringValue);

    if (typeof expirationMs !== 'number') {
      throw new Error('JWT_EXPIRATION is not a valid time format');
    }

    expires.setMilliseconds(expires.getMilliseconds() + expirationMs);

    const tokenPayload: TokenPayload = {
      userId: user.id,
    };

    const token = this.jwtService.sign(tokenPayload);

    response.cookie('Authentication', token, {
      secure: true,
      httpOnly: true,
      expires,
    });

    return { tokenPayload };
  }

  async verify(email: string, password: string) {
    try {
      const user = await this.usersService.getUser({ email });
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        throw new UnauthorizedException('User not found');
      }

      return user;
    } catch (err) {
      throw new UnauthorizedException('Credentials are not valid.');
    }
  }
}
