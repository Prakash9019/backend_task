const { Conversation, Subscription } = require('../models/Schemas');

// [cite: 87] Priority = alpha * norm_msg_count + beta * norm_delay
const calculatePriority = (messageCount, lastMessageAt) => {
  const alpha = 0.5; 
  const beta = 0.5;
  const now = new Date();
  
  const delaySeconds = (now - new Date(lastMessageAt)) / 1000;
  
  // Simple normalization (clamping values for demo)
  const normCount = Math.min(messageCount / 50, 1);
  const normDelay = Math.min(delaySeconds / (3600 * 4), 1); // 4 hour max
  
  return (alpha * normCount) + (beta * normDelay);
};

// [cite: 101] Atomic Allocation
const allocateNext = async (operatorId, tenantId) => {
  // 1. Find operator's subscriptions [cite: 70]
  const subs = await Subscription.find({ operator_id: operatorId });
  const inboxIds = subs.map(s => s.inbox_id);

  if (inboxIds.length === 0) return null;

  // 2. Find and Lock (Atomic)
  // Sort by priority_score (desc) then last_message_at (asc) [cite: 70]
  const conversation = await Conversation.findOneAndUpdate(
    {
      tenant_id: tenantId,
      state: 'QUEUED',
      inbox_id: { $in: inboxIds }
    },
    {
      $set: {
        state: 'ALLOCATED',
        assigned_operator_id: operatorId,
        updated_at: new Date()
      }
    },
    {
      sort: { priority_score: -1, last_message_at: 1 },
      new: true
    }
  );

  return conversation;
};

module.exports = { calculatePriority, allocateNext };