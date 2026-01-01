require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const apiRoutes = require('./src/routes/api.js');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());

// Database Connection
mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/inbox_allocation_db')
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.error(err));

// Routes
app.use('/api', apiRoutes);

// [cite: 126] Background Worker Simulation (Grace Period Expiry)
// In a real system, this would be a separate microservice or cron job.
setInterval(async () => {
  const { GracePeriod, Conversation } = require('./src/models/Schemas');
  
  const now = new Date();
  
  // Find expired grace periods
  const expired = await GracePeriod.find({ expires_at: { $lte: now } });
  
  for (const entry of expired) {
    // [cite: 82] Return items to QUEUED
    await Conversation.findByIdAndUpdate(entry.conversation_id, {
      state: 'QUEUED',
      assigned_operator_id: null
    });
    
    // Cleanup
    await GracePeriod.findByIdAndDelete(entry._id);
    console.log(`Grace period expired for Conversation ${entry.conversation_id}`);
  }
}, 60000); // Check every minute

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});