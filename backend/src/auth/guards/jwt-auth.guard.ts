import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    void context;
    // Unimplemented RED stub: allows requests without verifying JWT
    return true;
  }
}
