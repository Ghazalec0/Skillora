import { createWorker } from './sync.worker.js';
import { User } from '../models/index.model.js';
import { emailQueue } from '../queue/index.queue.js';
import logger from '../utils/logger.util.js';

const escapeHtml = (value = '') =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const processNotificationJob = async (job) => {
  const { name, data } = job;
  logger.info(`[Notification Worker] Processing job: ${name} (ID: ${job.id})`);

  try {
    switch (name) {
      case 'dispute-opened-notification': {
        const { recipientId, disputeId, openerName, reason } = data;
        const recipient = await User.findById(recipientId).select('_id email name');
        if (!recipient || !recipient.email) return;

        await emailQueue.add('send-email', {
          to: recipient.email,
          subject: `A dispute has been opened regarding your order`,
          template: 'dispute-opened',
          context: { recipientName: recipient.name, openerName, reason, disputeId },
        });
        break;
      }

      case 'dispute-message-notification': {
        const { recipientId, disputeId, senderName, messageSnippet } = data;
        const recipient = await User.findById(recipientId).select('_id email name');
        if (!recipient || !recipient.email) return;

        await emailQueue.add('send-email', {
          to: recipient.email,
          subject: `New message in dispute from ${senderName}`,
          template: 'dispute-message',
          context: { recipientName: recipient.name, senderName, messageSnippet, disputeId },
        });
        break;
      }

      case 'dispute-evidence-notification': {
        const { recipientId, disputeId, submitterName } = data;
        const recipient = await User.findById(recipientId).select('_id email name');
        if (!recipient || !recipient.email) return;

        await emailQueue.add('send-email', {
          to: recipient.email,
          subject: `New evidence submitted in dispute by ${submitterName}`,
          template: 'dispute-evidence',
          context: { recipientName: recipient.name, submitterName, disputeId },
        });
        break;
      }

      case 'dispute-resolved-notification': {
        const { openedById, respondentId, disputeId, resolutionStatus } = data;
        const openedBy = await User.findById(openedById).select('_id email name');
        const respondent = await User.findById(respondentId).select('_id email name');

        const emailPromises = [];

        if (openedBy && openedBy.email) {
          emailPromises.push(
            emailQueue.add('send-email', {
              to: openedBy.email,
              subject: `Dispute Resolved #${disputeId}`,
              template: 'dispute-resolved',
              context: { recipientName: openedBy.name, resolutionStatus, disputeId },
            })
          );
        }

        if (respondent && respondent.email) {
          emailPromises.push(
            emailQueue.add('send-email', {
              to: respondent.email,
              subject: `Dispute Resolved #${disputeId}`,
              template: 'dispute-resolved',
              context: { recipientName: respondent.name, resolutionStatus, disputeId },
            })
          );
        }

        await Promise.all(emailPromises);
        break;
      }

      case 'chat-message-notification': {
        const { recipientId, chatId, senderName, messageSnippet } = data;
        const recipient = await User.findById(recipientId).select('_id email name');
        if (!recipient || !recipient.email) return;

        await emailQueue.add('send-email', {
          to: recipient.email,
          subject: `New message from ${senderName} on Skillora`,
          template: 'chat-message',
          context: { recipientName: recipient.name, senderName, messageSnippet, chatId },
        });
        break;
      }

      case 'send-badge-awarded-notification': {
        const { providerId, badgeName } = data;
        const user = await User.findById(providerId);
        if (!user || !user.email) return;

        await emailQueue.add('send-email', {
          to: user.email,
          subject: `Congratulations! You earned the ${badgeName} badge on Skillora`,
          template: 'badge-awarded',
          context: { name: user.name, badgeName },
        });
        break;
      }

      case 'send-job-match-alerts': {
        const { jobId, jobTitle, skillsRequired, clientId } = data;
        const matchingProviders = await User.find({
          role: 'provider',
          skills: { $in: skillsRequired },
          _id: { $ne: clientId },
          isActive: true,
        }).select('_id email name');

        if (matchingProviders && matchingProviders.length > 0) {
          const emailPromises = matchingProviders.map(async (provider) => {
            if (provider.email) {
              await emailQueue.add('send-email', {
                to: provider.email,
                subject: `New Job Match: ${jobTitle}`,
                template: 'job-match-alert',
                context: { providerName: provider.name, jobTitle, jobId },
              });
            }
          });
          await Promise.all(emailPromises);
        }
        break;
      }

      case 'send-proposal-notification': {
        const { clientId, providerName, jobTitle, jobId, bidAmount } = data;
        const client = await User.findById(clientId).select('_id email name');
        if (!client || !client.email) return;

        await emailQueue.add('send-email', {
          to: client.email,
          subject: `New Proposal Received for "${jobTitle}"`,
          template: 'proposal-received',
          context: { clientName: client.name, providerName, jobTitle, bidAmount },
        });
        break;
      }

      case 'send-order-created-notification': {
        const { providerId, clientName, orderId, title } = data;
        const provider = await User.findById(providerId).select('_id email name');
        if (!provider || !provider.email) return;

        await emailQueue.add('send-email', {
          to: provider.email,
          subject: `New Order Received: "${title}"`,
          template: 'order-created',
          context: { providerName: provider.name, clientName, title, orderId },
        });
        break;
      }

      case 'payment-success-notification': {
        const { clientId, providerId, orderId, amount } = data;
        const client = await User.findById(clientId).select('_id email name');
        const provider = await User.findById(providerId).select('_id email name');

        const emailPromises = [];

        if (client && client.email) {
          emailPromises.push(
            emailQueue.add('send-email', {
              to: client.email,
              subject: `Payment Successful - Order #${orderId}`,
              template: 'payment-success-client',
              context: { clientName: client.name, amount, orderId },
            })
          );
        }

        if (provider && provider.email) {
          emailPromises.push(
            emailQueue.add('send-email', {
              to: provider.email,
              subject: `Funds Secured in Escrow for Order #${orderId}`,
              template: 'payment-success-provider',
              context: { providerName: provider.name, amount, orderId },
            })
          );
        }

        await Promise.all(emailPromises);
        break;
      }

      case 'send-review-notification': {
        const { revieweeId, reviewerName, rating, orderId } = data;
        const provider = await User.findById(revieweeId).select('_id email name');
        if (!provider || !provider.email) return;

        await emailQueue.add('send-email', {
          to: provider.email,
          subject: `You received a ${rating}-star review on Skillora!`,
          template: 'new-review',
          context: { providerName: provider.name, reviewerName, rating, orderId },
        });
        break;
      }

      case 'send-order-delivered-notification': {
        const { clientId, orderId, title } = data;
        const client = await User.findById(clientId).select('_id email name');
        if (!client || !client.email) return;

        await emailQueue.add('send-email', {
          to: client.email,
          subject: `Order Delivered: "${title}"`,
          template: 'order-delivered',
          context: { clientName: client.name, title, orderId },
        });
        break;
      }

      case 'order-approved-notification': {
        const { providerId, orderId, totalPrice } = data;
        const provider = await User.findById(providerId).select('_id email name');
        if (!provider || !provider.email) return;

        await emailQueue.add('send-email', {
          to: provider.email,
          subject: `Order Completed & Funds Released!`,
          template: 'order-approved',
          context: { providerName: provider.name, totalPrice, orderId },
        });
        break;
      }

      case 'send-order-cancelled-notification': {
        const { recipientId, cancelledByName, orderId, title, reason } = data;
        const recipient = await User.findById(recipientId).select('_id email name');
        if (!recipient || !recipient.email) return;

        await emailQueue.add('send-email', {
          to: recipient.email,
          subject: `Order Cancelled: "${title}"`,
          template: 'order-cancelled',
          context: { recipientName: recipient.name, cancelledByName, title, orderId, reason: reason || 'No reason provided' },
        });
        break;
      }

      case 'ticket-reply-notification': {
        const { recipientId, ticketId, subject, messageSnippet } = data;
        const recipient = await User.findById(recipientId).select('_id email name');
        if (!recipient || !recipient.email) return;

        await emailQueue.add('send-email', {
          to: recipient.email,
          subject: `Support replied to your ticket: ${subject}`,
          title: `New reply on ticket "${escapeHtml(subject)}"`,
          body: `Hi ${escapeHtml(recipient.name)}, our support team replied: ${escapeHtml(messageSnippet)} (Ticket #${ticketId})`,
        });
        break;
      }

      case 'ticket-status-notification': {
        const { recipientId, ticketId, subject, status } = data;
        const recipient = await User.findById(recipientId).select('_id email name');
        if (!recipient || !recipient.email) return;

        await emailQueue.add('send-email', {
          to: recipient.email,
          subject: `Your ticket status changed: ${subject}`,
          title: `Ticket "${escapeHtml(subject)}" is now ${escapeHtml(status.replace('_', ' '))}`,
          body: `Hi ${escapeHtml(recipient.name)}, the status of your ticket #${ticketId} was updated.`,
        });
        break;
      }

      case 'talent-application-decision-notification': {
        const { recipientId, approved, reason } = data;
        const recipient = await User.findById(recipientId).select('_id email name');
        if (!recipient || !recipient.email) return;

        await emailQueue.add('send-email', {
          to: recipient.email,
          subject: approved ? 'Your Skillora talent request was approved' : 'Your Skillora talent request was declined',
          title: approved ? 'Welcome aboard, your profile is approved' : 'Your talent request was declined',
          body: `Hi ${escapeHtml(recipient.name)}, ${approved ? 'you can now publish services and send proposals.' : 'your request was not approved this time.'}${reason ? ` Note from the team: ${escapeHtml(reason)}` : ''}`,
        });
        break;
      }

      case 'ticket-resolved-notification': {
        const { recipientId, ticketId, subject, approved, refundAmount, note } = data;
        const recipient = await User.findById(recipientId).select('_id email name');
        if (!recipient || !recipient.email) return;

        const result = approved
          ? `Your cancellation request was approved. A refund of ${refundAmount} EGP was added to your wallet.`
          : 'Your cancellation request was declined. The order continues as normal.';

        await emailQueue.add('send-email', {
          to: recipient.email,
          subject: `Cancellation request ${approved ? 'approved' : 'declined'}: ${subject}`,
          title: `Cancellation request ${approved ? 'approved' : 'declined'}`,
          body: `Hi ${escapeHtml(recipient.name)}, ${escapeHtml(result)}${note ? ` Note from support: ${escapeHtml(note)}` : ''} (Ticket #${ticketId})`,
        });
        break;
      }

      default:
        logger.warn(`[Notification Worker Warning] Unknown job name received: ${name}`);
        break;
    }

    return { success: true, jobId: job.id };
  } catch (error) {
    logger.error(`[Notification Worker Error] Failed to process job ${name}: ${error.message}`);
    throw error;
  }
};

export const notificationWorker = createWorker(
  'notification-queue',
  processNotificationJob,
  { concurrency: 3 }
);