import { Injectable, Logger } from '@nestjs/common';
import { NftEventGateway } from '../websocket/nft-event.gateway';

export type NotificationType =
  | 'NFT_PURCHASED'
  | 'NFT_SOLD'
  | 'NFT_MINTED'
  | 'NFT_LISTED'
  | 'NFT_LISTING_CANCELLED'
  | 'ROYALTY_RECEIVED';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly eventGateway: NftEventGateway) {}

  async send(
    userId: string,
    type: NotificationType,
    data: Record<string, any>,
  ): Promise<void> {
    // 1. Real-time WebSocket push
    this.eventGateway.sendToUser(userId, type, data);

    // 2. Push notification (FCM / APNs) — integrate with Firebase here
    await this.sendPushNotification(userId, type, data);

    // 3. Email (integrate with SendGrid / SES)
    await this.sendEmail(userId, type, data);
  }

  private async sendPushNotification(
    userId: string,
    type: NotificationType,
    data: Record<string, any>,
  ): Promise<void> {
    // TODO: integrate with Firebase Admin SDK
    // const message = this.buildPushMessage(type, data);
    // await firebaseAdmin.messaging().send({ token: userFcmToken, notification: message });
    this.logger.debug(`[Push] ${type} → user ${userId}`, data);
  }

  private async sendEmail(
    userId: string,
    type: NotificationType,
    data: Record<string, any>,
  ): Promise<void> {
    // TODO: integrate with SendGrid / AWS SES
    // const template = this.getEmailTemplate(type);
    // await sendgrid.send({ to: userEmail, subject: template.subject, html: template.body(data) });
    this.logger.debug(`[Email] ${type} → user ${userId}`, data);
  }
}
