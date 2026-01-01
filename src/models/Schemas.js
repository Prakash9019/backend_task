const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// [cite: 14-17] Operator
const OperatorSchema = new Schema({
  tenant_id: { type: String, required: true },
  role: { type: String, enum: ['OPERATOR', 'MANAGER', 'ADMIN'], default: 'OPERATOR' },
  status: { type: String, enum: ['AVAILABLE', 'OFFLINE'], default: 'OFFLINE' },
  last_status_change_at: { type: Date, default: Date.now }
});

// [cite: 7-13] Inbox
const InboxSchema = new Schema({
  tenant_id: { type: String, required: true },
  phone_number: { type: String, required: true }, // unique per tenant handled in logic
  display_name: { type: String },
}, { timestamps: true });

// [cite: 18-21] Subscription (Many-to-Many link)
const OperatorInboxSubscriptionSchema = new Schema({
  operator_id: { type: Schema.Types.ObjectId, ref: 'Operator', required: true },
  inbox_id: { type: Schema.Types.ObjectId, ref: 'Inbox', required: true }
});

// [cite: 22-36] Conversation
const ConversationSchema = new Schema({
  tenant_id: { type: String, required: true },
  inbox_id: { type: Schema.Types.ObjectId, ref: 'Inbox', required: true },
  external_conversation_id: { type: String, required: true },
  customer_phone_number: { type: String, required: true },
  
  state: { type: String, enum: ['QUEUED', 'ALLOCATED', 'RESOLVED'], default: 'QUEUED' },
  assigned_operator_id: { type: Schema.Types.ObjectId, ref: 'Operator', default: null },
  
  // Priority Metadata
  last_message_at: { type: Date, default: Date.now },
  message_count: { type: Number, default: 0 },
  priority_score: { type: Number, default: 0 }, // Calculated field
  
  resolved_at: { type: Date }
}, { timestamps: true });

// Index for efficient allocation sorting [cite: 70]
ConversationSchema.index({ state: 1, priority_score: -1, last_message_at: 1 });

// [cite: 55-60] Grace Period Assignment
const GracePeriodAssignmentSchema = new Schema({
  conversation_id: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
  operator_id: { type: Schema.Types.ObjectId, ref: 'Operator', required: true },
  expires_at: { type: Date, required: true },
  reason: { type: String, enum: ['OFFLINE', 'MANUAL'], default: 'OFFLINE' }
});

module.exports = {
  Operator: mongoose.model('Operator', OperatorSchema),
  Inbox: mongoose.model('Inbox', InboxSchema),
  Subscription: mongoose.model('OperatorInboxSubscription', OperatorInboxSubscriptionSchema),
  Conversation: mongoose.model('Conversation', ConversationSchema),
  GracePeriod: mongoose.model('GracePeriodAssignment', GracePeriodAssignmentSchema)
};