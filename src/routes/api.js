const express = require('express');
const router = express.Router();
const { Conversation, Operator, GracePeriod } = require('../models/Schemas');
const { allocateNext, calculatePriority } = require('../services/AllocationService');

// === ALLOCATION ENDPOINTS ===

// [cite: 101] POST allocate - Returns next conversation
router.post('/allocate', async (req, res) => {
  try {
    const { operatorId, tenantId } = req.body;
    const conversation = await allocateNext(operatorId, tenantId);
    
    if (!conversation) {
      return res.status(404).json({ message: "No conversations available" });
    }
    res.json(conversation);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// [cite: 103] POST resolve - Resolve a conversation
router.post('/resolve', async (req, res) => {
  try {
    const { conversationId, operatorId } = req.body;
    
    // [cite: 77] Move to RESOLVED
    const conv = await Conversation.findOneAndUpdate(
      { _id: conversationId, assigned_operator_id: operatorId },
      { 
        state: 'RESOLVED', 
        resolved_at: new Date() 
      },
      { new: true }
    );
    
    if (!conv) return res.status(400).json({ message: "Update failed" });
    res.json(conv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// === OPERATOR ENDPOINTS ===

// [cite: 90] Update Status (Handle Grace Period Logic)
router.post('/operator/status', async (req, res) => {
  try {
    const { operatorId, status } = req.body; // AVAILABLE or OFFLINE
    
    const operator = await Operator.findByIdAndUpdate(
      operatorId,
      { status, last_status_change_at: new Date() },
      { new: true }
    );

    if (status === 'OFFLINE') {
      // [cite: 80-81] Start grace window
      const activeConvs = await Conversation.find({ 
        assigned_operator_id: operatorId, 
        state: 'ALLOCATED' 
      });

      const graceEntries = activeConvs.map(c => ({
        conversation_id: c._id,
        operator_id: operatorId,
        expires_at: new Date(Date.now() + 1000 * 60 * 15), // 15 min grace
        reason: 'OFFLINE'
      }));

      if (graceEntries.length) await GracePeriod.insertMany(graceEntries);
      
    } else {
      // [cite: 83] Remove grace items if back online
      await GracePeriod.deleteMany({ operator_id: operatorId });
    }

    res.json(operator);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// [cite: 96] List Conversations (Pagination & Sorting)
router.get('/conversations', async (req, res) => {
  try {
    const { inboxId, state, page = 1, limit = 20 } = req.query;
    
    const query = { inboxId };
    if (state) query.state = state;

    const conversations = await Conversation.find(query)
      .sort({ priority_score: -1, last_message_at: 1 }) // [cite: 97]
      .limit(limit * 1)
      .skip((page - 1) * limit);
      
    res.json(conversations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;