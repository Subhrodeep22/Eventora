import { Body, Controller, Post } from '@nestjs/common';
import { AuthService, RegisteredUser } from './auth.service';
import { RegisterDto } from './dto/register.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() registerDto: RegisterDto): Promise<RegisteredUser> {
    return this.authService.register(registerDto);
  }
}
