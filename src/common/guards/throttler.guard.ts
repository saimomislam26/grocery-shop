import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    // Use authenticated user ID if available, otherwise fall back to IP
    return req.user?.id?.toString() ?? req.ip;
  }
}
