import express from 'express';
import { authenticate, authorize, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import * as schema from '../validation/web.schema.js';
import * as market from '../controllers/web/web.market.controller.js';
import * as account from '../controllers/web/web.account.controller.js';
import * as admin from '../controllers/web/web.admin.controller.js';
import * as discovery from '../controllers/web/web.discovery.controller.js';
import * as advisor from '../controllers/web/web.advisor.controller.js';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

// The AI costs money per message: 20 messages a minute per person is plenty for a real conversation
const advisorLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?._id ? `advisor:${req.user._id}` : ipKeyGenerator(req.ip || '')),
  message: { success: false, message: 'errAdvisorRate' },
});

// The API of the Skillora website. Everything the pages need is here: the data is shaped for the screens,
// the business rules (escrow, deposits, disputes, approvals, bans) live in the controllers.
// http://localhost:5000/api/v1/web
const router = express.Router();

// Public pages work for visitors too; when a token is sent it is checked, so admins and owners see more
const optionalAuth = (req, res, next) => (req.headers.authorization ? authenticate(req, res, next) : next());

const id = validate(objectIdSchema, 'params');

// ---------------- public (token optional) ----------------
router.get('/config', discovery.publicConfig);
router.get('/categories', admin.listCategories);
router.get('/advisor/status', advisor.advisorStatus);
router.get('/services', optionalAuth, market.listServices);
router.get('/services/:id', optionalAuth, id, market.getService);
router.post('/services/:id/view', id, market.viewService);
router.get('/jobs', optionalAuth, market.listJobs);
router.get('/jobs/:id', optionalAuth, id, market.getJob);
router.get('/feed', optionalAuth, discovery.feed);
router.get('/reels', optionalAuth, discovery.reels);
router.get('/users/:email/profile', optionalAuth, account.profileOf);
router.post('/match', optionalAuth, validate(schema.matchBodySchema), discovery.match);

// ---------------- signed in ----------------
router.use(authenticate);

router.get('/me', account.me);
router.patch('/users/me', validate(schema.profileBodySchema), account.saveProfile);
router.post('/translate', validate(schema.translateBodySchema), discovery.translate);
router.post('/advisor/chat', advisorLimiter, validate(schema.advisorBodySchema), advisor.advisorChat);
router.get('/advisor/chats', advisor.advisorChats);
router.get('/advisor/chats/:id', id, advisor.advisorChatGet);
router.delete('/advisor/chats/:id', id, advisor.advisorChatDelete);

// services (talent)
router.post('/services', authorize('provider'), validate(schema.serviceBodySchema), market.createService);
router.patch('/services/:id', id, validate(schema.serviceBodySchema), market.updateService);
router.delete('/services/:id', id, market.deleteService);

// orders sent from a service post
router.get('/orders', market.listOrders);
router.get('/orders/:id', id, market.getOrder);
router.post('/orders', authorize('client'), withLock((req) => `web-order:${req.user._id}`, 2000), validate(schema.orderBodySchema), market.createOrder);
router.patch('/orders/:id/:action', validate(schema.orderActionSchema), withLock((req) => `web-order-action:${req.params.id}`, 1500), market.orderAction);
router.post('/orders/:id/revise', id, validate(schema.textBodySchema), market.reviseOrder);

// payments (orders and jobs)
router.post('/payments/checkout', withLock((req) => `web-pay:${req.user._id}`, 3000), validate(schema.payBodySchema), market.checkout);
router.post('/payments/confirm', withLock((req) => `web-pay-confirm:${req.user._id}`, 5000), validate(schema.confirmPaymentSchema), market.confirmPayment);

// chat of an order / a job
router.get('/threads/:key/messages', market.getThread);
router.post('/threads/:key/messages', validate(schema.textBodySchema), market.sendThreadMessage);

// jobs (client) and proposals (talent)
router.post('/jobs', authorize('client'), validate(schema.jobBodySchema), market.createJob);
router.patch('/jobs/:id', id, validate(schema.jobBodySchema), market.updateJob);
router.delete('/jobs/:id', id, market.deleteJob);
router.post('/jobs/:id/proposals', id, withLock((req) => `web-proposal:${req.user._id}:${req.params.id}`, 2000), validate(schema.proposalBodySchema), market.sendProposal);
router.get('/proposals/mine', authorize('provider'), market.myProposals);
router.patch('/proposals/:id/withdraw', id, market.withdrawProposal);
router.post('/proposals/:id/accept', id, withLock((req) => `web-accept:${req.params.id}`, 3000), market.acceptProposal);
router.post('/jobs/:id/deliver', id, market.deliverJob);
router.post('/jobs/:id/revise', id, validate(schema.textBodySchema), market.reviseJob);
router.post('/jobs/:id/confirm', id, withLock((req) => `web-confirm:${req.params.id}`, 3000), market.confirmJob);
router.post('/jobs/:id/dispute', id, validate(schema.reasonBodySchema), market.disputeJob);
router.post('/admin/jobs/:id/resolve', authorize('admin'), id, withLock((req) => `web-resolve:${req.params.id}`, 3000), validate(schema.decisionBodySchema), market.resolveJobDispute);

// ratings
router.post('/reviews', validate(schema.rateBodySchema), market.rate);

// talent earnings
router.get('/earnings', authorize('provider'), discovery.earnings);
router.get('/transactions', discovery.transactions);

// tickets: support and conference
router.get('/tickets', account.listTickets);
router.get('/tickets/:id', id, account.getTicket);
router.post('/tickets', validate(schema.ticketBodySchema), account.createTicket);
router.post('/tickets/:id/messages', id, validate(schema.textBodySchema), account.replyTicket);
router.patch('/admin/tickets/:id/status', authorize('admin'), id, validate(schema.ticketStatusSchema), account.setTicketStatus);

// talent applications
router.get('/talent-applications/mine', authorize('provider'), account.myApplication);
router.post('/talent-applications', authorize('provider'), withLock((req) => `web-application:${req.user._id}`, 3000), validate(schema.applicationBodySchema), account.submitApplication);
router.get('/admin/talent-applications', authorize('admin'), account.listApplications);
router.patch('/admin/talent-applications/:id', authorize('admin'), id, validate(schema.applicationReviewSchema), account.reviewApplication);

// admin
router.get('/admin/talents', authorize('admin'), admin.adminTalents);
router.post('/admin/categories', authorize('admin'), validate(schema.categoryBodySchema), admin.createCategory);
router.delete('/admin/categories/:key', authorize('admin'), admin.deleteCategory);
router.get('/admin/orders', authorize('admin'), admin.allOrders);
router.post('/admin/orders/:id/resolve', authorize('admin'), id, withLock((req) => `web-resolve-order:${req.params.id}`, 3000), validate(schema.decisionBodySchema), market.resolveOrderDispute);
router.get('/admin/stats', authorize('admin'), admin.stats);
router.post('/admin/users/:email/ban', authorize('admin'), validate(schema.banBodySchema), admin.banUser);
router.delete('/admin/users/:email/ban', authorize('admin'), admin.unbanUser);
router.get('/admin/users', authorize('admin'), admin.adminUsers);
router.patch('/admin/users/:email/role', authorize('admin'), validate(schema.roleBodySchema), admin.setUserRole);
router.post('/admin/users/:email/email', authorize('admin'), validate(schema.emailBodySchema), admin.emailUser);
router.delete('/admin/users/:email', authorize('admin'), admin.deleteUser);

export default router;

